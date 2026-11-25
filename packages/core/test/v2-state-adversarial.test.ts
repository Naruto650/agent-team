import { describe, expect, it } from 'vitest';
import type { CommanderAdjudication, ReviewDecisionV2 } from '@agent-team/shared';
import {
  adjudicateBlockedV2 as adjudicateBlockedRaw,
  applyReviewResultV2 as applyReviewResultRaw,
  transitionProjectV2 as transitionProjectRaw,
  transitionTaskV2 as transitionTaskRaw,
  type ProjectTransitionEvidence,
  type ProjectV2,
  type TaskTransitionEvidence,
  type TaskV2,
} from '../src/workflow/v2/state-machine.js';
import { sha256Hex } from '../src/governance/canonical-json.js';
import { TEST_STAMP_ISSUER } from './support/v2-fixtures.js';
function taskStateEvidence(
  task: TaskV2,
  extra: Partial<TaskTransitionEvidence> = {},
): TaskTransitionEvidence {
  return {
    authority: TEST_STAMP_ISSUER,
    stateToken: TEST_STAMP_ISSUER.createTaskStateToken({
      workflowId: task.workflowId,
      taskId: task.taskId,
      taskScope: task.scope,
      state: task.state,
      attempt: task.attempt,
      ...(task.integrationAttempt !== undefined
        ? { integrationAttempt: task.integrationAttempt }
        : {}),
      ...(task.exceptionState ? { exceptionState: task.exceptionState } : {}),
      ...(task.resumeState ? { resumeState: task.resumeState } : {}),
    }),
    ...extra,
  };
}

function projectStateEvidence(
  project: ProjectV2,
  extra: Partial<ProjectTransitionEvidence> = {},
): ProjectTransitionEvidence {
  return {
    authority: TEST_STAMP_ISSUER,
    stateToken: TEST_STAMP_ISSUER.createProjectStateToken({
      workflowId: project.workflowId,
      projectId: project.projectId,
      state: project.state,
      ...(project.exceptionState ? { exceptionState: project.exceptionState } : {}),
      ...(project.resumeState ? { resumeState: project.resumeState } : {}),
    }),
    ...extra,
  };
}

function transitionTaskV2(
  task: TaskV2,
  event: Parameters<typeof transitionTaskRaw>[1],
): ReturnType<typeof transitionTaskRaw> {
  return transitionTaskRaw(task, event, taskStateEvidence(task));
}

function transitionProjectV2(
  project: ProjectV2,
  event: Parameters<typeof transitionProjectRaw>[1],
): ReturnType<typeof transitionProjectRaw> {
  return transitionProjectRaw(project, event, projectStateEvidence(project));
}

function makeTask(overrides: Partial<TaskV2> = {}): TaskV2 {
  return {
    taskId: 'T-FE-001',
    workflowId: 'WF-001',
    scope: 'task',
    state: 'executing',
    attempt: 1,
    retryBudget: 2,
    integrationAttempt: 1,
    integrationRetryBudget: 2,
    ...overrides,
  };
}

function applyReviewResultV2(
  task: TaskV2,
  review: ReviewDecisionV2,
  retryBudget?: number,
  sourceTask?: TaskV2,
  invalidateStampId?: string,
): ReturnType<typeof applyReviewResultRaw> {
  const toState =
    review.result === 'PASS'
      ? review.stage === 'plan'
        ? review.taskScope === 'task'
          ? 'plan_approved'
          : 'integration_approved'
        : review.stage === 'artifact'
          ? 'artifact_approved'
          : 'integration_approved_stamped'
      : 'rework_required';
  const receipt = TEST_STAMP_ISSUER.createGateReceipt({
    workflowId: task.workflowId,
    taskId: task.taskId,
    taskScope: task.scope,
    transition: 'apply_review',
    fromState: task.state,
    toState,
    attempt: task.attempt,
    ...(task.scope === 'task' ? {} : { integrationAttempt: task.integrationAttempt as number }),
    reviewId: review.reviewId,
    reviewHash: `sha256:${sha256Hex(review)}`,
    reviewResult: review.result,
    actorAgentId: review.reviewerAgentId,
  });
  const evidence: TaskTransitionEvidence = taskStateEvidence(task, {
    gateReceipt: receipt,
    ...(sourceTask ? { integrationInputTasks: [sourceTask] } : {}),
    ...(invalidateStampId ? { invalidateStampId } : {}),
  });
  return applyReviewResultRaw(task, review, retryBudget, sourceTask, evidence);
}

function adjudicateBlockedV2(
  task: TaskV2,
  adjudicationInput: CommanderAdjudication,
  commanderAgentId: string,
): ReturnType<typeof adjudicateBlockedRaw> {
  const receipt = TEST_STAMP_ISSUER.createGateReceipt({
    workflowId: task.workflowId,
    taskId: task.taskId,
    taskScope: task.scope,
    transition: 'adjudicate',
    fromState: 'commander_review',
    toState: adjudicationInput.nextState,
    attempt: task.attempt,
    ...(task.scope === 'task'
      ? {}
      : { integrationAttempt: task.integrationAttempt ?? task.attempt }),
    adjudicationId: adjudicationInput.adjudicationId,
    adjudicationHash: `sha256:${sha256Hex(adjudicationInput)}`,
    decision: adjudicationInput.decision,
    actorAgentId: adjudicationInput.commanderAgentId,
  });
  return adjudicateBlockedRaw(
    task,
    adjudicationInput,
    commanderAgentId,
    taskStateEvidence(task, { gateReceipt: receipt }),
  );
}

function adjudication(overrides: Partial<CommanderAdjudication> = {}): CommanderAdjudication {
  return {
    adjudicationId: 'ADJ-001',
    workflowId: 'WF-001',
    taskId: 'T-FE-001',
    commanderAgentId: 'commander',
    blockedAfterAttempt: 3,
    decision: 'resume_execution',
    nextState: 'executing',
    reason: 'reviewed',
    conditions: ['continue safely'],
    evidence: ['commander evidence'],
    createdAt: '2026-11-25T11:00:00.000Z',
    ...overrides,
  };
}

function integrationFailure(overrides: Partial<ReviewDecisionV2> = {}): ReviewDecisionV2 {
  return {
    reviewId: 'R-INT-FAIL',
    workflowId: 'WF-001',
    taskId: 'T-INT-DEV',
    stage: 'integration',
    targetType: 'department_integration',
    targetId: 'INT-DEV-ART',
    reviewerAgentId: 'review.integration.development.artifact',
    producerAgentIds: ['integration.department.development'],
    taskScope: 'department_integration',
    reviewScope: 'department_integration',
    result: 'FAIL',
    criteria: [{ criterionId: 'merge', passed: false, evidence: 'diff evidence' }],
    criteriaHash: `sha256:${sha256Hex([{ criterionId: 'merge', passed: false, evidence: 'diff evidence' }])}`,
    reason: 'integration evidence is incomplete',
    reworkOwner: 'integration.department.development',
    reworkInstruction: 'redo merge',
    failureClass: 'merge_operation',
    sourceAgentId: 'integration.department.development',
    integrationAttempt: 1,
    attempt: 1,
    createdAt: '2026-11-25T11:00:00.000Z',
    ...overrides,
  };
}

describe('adversarial blocked adjudication', () => {
  it('accepts only commander_review and verifies workflow plus commander identity', () => {
    const blocked = makeTask({ state: 'blocked', attempt: 3, blockedReason: 'budget exhausted' });
    expect(adjudicateBlockedV2(blocked, adjudication(), 'commander').accepted).toBe(false);

    const review = makeTask({
      state: 'commander_review',
      attempt: 3,
      retryBudget: 2,
      blockedReason: 'budget exhausted',
    });
    expect(adjudicateBlockedV2(review, adjudication(), 'commander').accepted).toBe(true);
    expect(
      adjudicateBlockedV2(
        review,
        adjudication({ workflowId: 'WF-OTHER' }),
        'commander',
      ).accepted,
    ).toBe(false);
    expect(
      adjudicateBlockedV2(
        review,
        adjudication({ commanderAgentId: 'review.attacker' }),
        'commander',
      ).accepted,
    ).toBe(false);
    expect(
      adjudicateBlockedV2(review, adjudication(), 'other-commander').accepted,
    ).toBe(false);
  });

  it('uses integrationAttempt for integration blocked adjudication', () => {
    const integration = makeTask({
      taskId: 'T-INT-DEV',
      scope: 'department_integration',
      state: 'commander_review',
      attempt: 1,
      integrationAttempt: 4,
      integrationRetryBudget: 2,
    });
    const result = adjudicateBlockedV2(
      integration,
      adjudication({
        taskId: 'T-INT-DEV',
        blockedAfterAttempt: 4,
        decision: 'continue_integration',
        nextState: 'integrating',
      }),
      'commander',
    );
    expect(result.accepted).toBe(true);
    expect(result.task.integrationAttempt).toBe(4);
  });
});

describe('adversarial task interruption rules', () => {
  it('requires actor evidence for user requests and escalation', () => {
    const task = makeTask();
    expect(transitionTaskV2(task, { type: 'request_user' } as never).accepted).toBe(false);
    expect(transitionTaskV2(task, { type: 'escalate' } as never).accepted).toBe(false);
  });

  it('allows waiting_for_user only for the commander and escalation only for non-commanders', () => {
    const task = makeTask();
    expect(
      transitionTaskV2(task, {
        type: 'request_user',
        actorAgentId: 'development.frontend',
        actorLevel: 'team',
      }).accepted,
    ).toBe(false);
    expect(
      transitionTaskV2(task, {
        type: 'request_user',
        actorAgentId: 'commander',
        actorLevel: 'commander',
      }).accepted,
    ).toBe(true);
    expect(
      transitionTaskV2(task, {
        type: 'escalate',
        actorAgentId: 'commander',
        actorLevel: 'commander',
      }).accepted,
    ).toBe(false);
  });

  it.each(['completed', 'cancelled', 'blocked'] as const)(
    'does not allow %s tasks to enter interruption states',
    (state) => {
      const task = makeTask({ state });
      expect(
        transitionTaskV2(task, {
          type: 'request_user',
          actorAgentId: 'commander',
          actorLevel: 'commander',
        }).accepted,
      ).toBe(false);
      expect(
        transitionTaskV2(task, {
          type: 'transport_failure',
        }).accepted,
      ).toBe(false);
    },
  );

  it('marks changed when only exception or resume state changes', () => {
    const task = makeTask();
    const interrupted = transitionTaskV2(task, {
      type: 'request_user',
      actorAgentId: 'commander',
      actorLevel: 'commander',
    });
    expect(interrupted.task.state).toBe('executing');
    expect(interrupted.task.exceptionState).toBe('waiting_for_user');
    expect(interrupted.changed).toBe(true);
    expect(transitionTaskV2(interrupted.task, { type: 'resume' }).changed).toBe(true);
  });

  it('sets project attentionRequired when a task is blocked', () => {
    const project: ProjectV2 = {
      projectId: 'P-001',
      workflowId: 'WF-001',
      state: 'collecting_active_departments',
    };
    const result = transitionProjectV2(project, { type: 'task_blocked', taskId: 'T-FE-001' });
    expect(result.accepted).toBe(true);
    expect(result.project.attentionRequired).toBe('task_blocked');
    expect(result.changed).toBe(true);
  });

  it('tracks project exception/resume changes and rejects terminal interruptions', () => {
    const project: ProjectV2 = {
      projectId: 'P-001',
      workflowId: 'WF-001',
      state: 'collecting_active_departments',
    };
    const interrupted = transitionProjectV2(project, {
      type: 'request_user',
      actorAgentId: 'commander',
      actorLevel: 'commander',
    });
    expect(interrupted.changed).toBe(true);
    expect(interrupted.project.exceptionState).toBe('waiting_for_user');
    expect(transitionProjectV2(interrupted.project, { type: 'resume' }).changed).toBe(true);

    const done: ProjectV2 = { ...project, state: 'done' };
    expect(
      transitionProjectV2(done, {
        type: 'request_user',
        actorAgentId: 'commander',
        actorLevel: 'commander',
      }).accepted,
    ).toBe(false);
  });
});

describe('adversarial integration failure ownership', () => {
  it('routes merge_operation failures to the integrator and consumes integration budget', () => {
    const integrationTask = makeTask({
      taskId: 'T-INT-DEV',
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      integrationAttempt: 1,
      integrationRetryBudget: 2,
    });
    const result = applyReviewResultV2(integrationTask, integrationFailure(), 2);
    expect(result.task.state).toBe('integrating');
    expect(result.task.integrationAttempt).toBe(2);
    expect(result.reworkState).toBe('integration_rework_required');
  });

  it('requires prior integration stamp invalidation after integration rework', () => {
    const integrationTask = makeTask({
      taskId: 'T-INT-DEV',
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      integrationAttempt: 2,
      integrationRetryBudget: 3,
    });
    const failure = integrationFailure({ integrationAttempt: 2 });
    expect(applyReviewResultV2(integrationTask, failure, 2).accepted).toBe(false);
    const retried = applyReviewResultV2(
      integrationTask,
      failure,
      2,
      undefined,
      'IS-OLD-INTEGRATION',
    );
    expect(retried.accepted).toBe(true);
    expect(retried.task.state).toBe('integrating');
    expect(retried.invalidatedStampIds).toEqual(['IS-OLD-INTEGRATION']);
  });

  it('routes source_content failures to the source task and consumes the source budget', () => {
    const integrationTask = makeTask({
      taskId: 'T-INT-DEV',
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      integrationAttempt: 1,
      integrationRetryBudget: 2,
    });
    const sourceTask = makeTask({
      taskId: 'T-FE-001',
      agentId: 'development.frontend',
      state: 'completed',
      attempt: 1,
      retryBudget: 2,
    });
    const result = applyReviewResultV2(
      integrationTask,
      integrationFailure({
        failureClass: 'source_content',
        sourceAgentId: 'development.frontend',
        sourceTaskId: 'T-FE-001',
        reworkOwner: 'development.frontend',
      }),
      2,
      sourceTask,
    );

    expect(result.task.state).toBe('source_rework_required');
    expect(result.task.integrationAttempt).toBe(2);
    expect(result.sourceTask?.taskId).toBe('T-FE-001');
    expect(result.sourceTask?.attempt).toBe(2);
    expect(result.sourceTask?.state).toBe('artifact_rework_required');
  });
});

describe('adversarial source_contract ownership', () => {
  it('returns source_contract failures to the concrete source budget', () => {
    const integrationTask = makeTask({
      taskId: 'T-INT-DEV',
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      integrationAttempt: 1,
      integrationRetryBudget: 2,
    });
    const sourceTask = makeTask({
      taskId: 'T-BE-001',
      agentId: 'development.backend',
      state: 'completed',
      attempt: 1,
      retryBudget: 2,
    });
    const result = applyReviewResultV2(
      integrationTask,
      integrationFailure({
        failureClass: 'source_contract',
        sourceAgentId: 'development.backend',
        sourceTaskId: 'T-BE-001',
        reworkOwner: 'development.backend',
      }),
      2,
      sourceTask,
    );
    expect(result.task.state).toBe('source_rework_required');
    expect(result.task.integrationAttempt).toBe(2);
    expect(result.sourceTask?.attempt).toBe(2);
    expect(result.sourceTask?.state).toBe('plan_drafting');
  });
});
