import { describe, expect, it } from 'vitest';
import type {
  ArtifactStamp,
  CommanderAdjudication,
  IntegrationStamp,
  PlanStamp,
  ReviewDecisionV2,
  Stamp,
} from '@agent-team/shared';
import {
  PROJECT_STATES_V2,
  TASK_INTERRUPTION_STATES_V2,
  TASK_STATES_V2,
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
    state: 'plan_reviewing',
    attempt: 1,
    retryBudget: 2,
    integrationAttempt: 1,
    integrationRetryBudget: 2,
    ...overrides,
  };
}

function makeReview(
  stage: 'plan' | 'artifact' | 'integration',
  result: 'PASS' | 'FAIL',
  overrides: Partial<ReviewDecisionV2> = {},
): ReviewDecisionV2 {
  const targetType =
    stage === 'plan'
      ? ('plan' as const)
      : stage === 'artifact'
        ? ('artifact' as const)
        : ('department_integration' as const);
  return {
    reviewId: `R-${stage}-1`,
    workflowId: 'WF-001',
    taskId: 'T-FE-001',
    stage,
    targetType,
    targetId: stage === 'plan' ? 'PLAN-1' : stage === 'artifact' ? 'ART-1' : 'INT-1',
    reviewerAgentId: 'review.team.development.frontend.plan',
    producerAgentIds: ['development.frontend'],
    taskScope: stage === 'integration' ? 'department_integration' : 'task',
    reviewScope: stage === 'integration' ? 'department_integration' : 'team',
    result,
    criteria: [{ criterionId: 'quality', passed: result === 'PASS', evidence: 'review evidence' }],
    criteriaHash: `sha256:${sha256Hex([{ criterionId: 'quality', passed: result === 'PASS', evidence: 'review evidence' }])}`,
    reason: result === 'PASS' ? 'All criteria passed' : 'Rework required',
    ...(result === 'FAIL'
      ? {
          reworkOwner: 'development.frontend',
          reworkInstruction: 'Address the failed criterion',
        }
      : {}),
    attempt: 1,
    ...(stage === 'integration' ? { integrationAttempt: 1 } : {}),
    createdAt: '2026-11-25T10:00:00.000Z',
    ...overrides,
  };
}

function stampForReview(task: TaskV2, review: ReviewDecisionV2): Stamp {
  const common = {
    workflowId: task.workflowId,
    taskId: task.taskId,
    taskScope: task.scope,
    targetId: review.targetId,
    targetHash: `sha256:${sha256Hex('review target')}`,
    criteriaHash: review.criteriaHash,
    reviewId: review.reviewId,
    reviewerAgentId: review.reviewerAgentId,
    producerAgentIds: review.producerAgentIds,
    attempt:
      review.stage === 'integration'
        ? (task.integrationAttempt ?? task.attempt)
        : task.attempt,
    criteriaPassed: true,
    status: 'issued' as const,
    issuedAt: '2026-11-25T10:00:00.000Z',
    revokedAt: null,
    invalidatedReason: null,
  };
  if (review.stage === 'plan') {
    return TEST_STAMP_ISSUER.signStamp({
      ...common,
      stampId: `PS-${review.reviewId}`,
      stampType: 'PlanStamp',
      targetType: 'plan',
      planHash: common.targetHash,
      recordHash: null,
      decision: 'PASS',
      reviewScope: review.reviewScope,
    }) as PlanStamp;
  }
  if (review.stage === 'artifact') {
    return TEST_STAMP_ISSUER.signStamp({
      ...common,
      stampId: `AS-${review.reviewId}`,
      stampType: 'ArtifactStamp',
      targetType: 'artifact',
      taskScope: 'task',
      reviewScope: review.reviewScope as ArtifactStamp['reviewScope'],
      planHash: common.targetHash,
      recordHash: common.targetHash,
      planStampId: `PS-${review.reviewId}`,
      decision: 'PASS',
    }) as ArtifactStamp;
  }
  return TEST_STAMP_ISSUER.signStamp({
    ...common,
    stampId: `IS-${review.reviewId}`,
    stampType: 'IntegrationStamp',
    targetType: review.targetType as IntegrationStamp['targetType'],
    taskScope: task.scope as IntegrationStamp['taskScope'],
    reviewScope: review.reviewScope as IntegrationStamp['reviewScope'],
    planHash: common.targetHash,
    recordHash: common.targetHash,
    planStampId: `PS-${review.reviewId}`,
    inputStampIds: ['AS-integration-input'],
    sourceHashes: [`sha256:${sha256Hex('integration input')}`],
    decision: 'PASS',
  }) as IntegrationStamp;
}

function applyReviewResultV2(
  task: TaskV2,
  review: ReviewDecisionV2,
  retryBudget?: number,
  sourceTask?: TaskV2,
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
  const stamp = review.result === 'PASS' ? stampForReview(task, review) : undefined;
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
    ...(stamp ? { stampId: stamp.stampId } : {}),
    reviewResult: review.result,
    actorAgentId: review.reviewerAgentId,
  });
  const evidence: TaskTransitionEvidence = taskStateEvidence(task, {
    gateReceipt: receipt,
    ...(stamp ? { stamp } : {}),
    ...(sourceTask ? { integrationInputTasks: [sourceTask] } : {}),
  });
  return applyReviewResultRaw(task, review, retryBudget, sourceTask, evidence);
}

function adjudication(
  decision: CommanderAdjudication['decision'],
  nextState: CommanderAdjudication['nextState'],
): CommanderAdjudication {
  return {
    adjudicationId: `ADJ-${decision}`,
    workflowId: 'WF-001',
    taskId: 'T-FE-001',
    commanderAgentId: 'commander',
    blockedAfterAttempt: 3,
    decision,
    nextState,
    reason: 'Commander reviewed exhausted budget',
    conditions: decision === 'cancel' ? [] : ['Continue with documented conditions'],
    evidence: ['Blocked task review evidence'],
    createdAt: '2026-11-25T11:00:00.000Z',
  };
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

describe('V2 task review transitions', () => {
  it('routes plan FAIL through rework_required to plan drafting and increments the shared attempt', () => {
    const result = applyReviewResultV2(makeTask(), makeReview('plan', 'FAIL'), 2);

    expect(result.accepted).toBe(true);
    expect(result.task.state).toBe('plan_drafting');
    expect(result.reworkState).toBe('plan_rework_required');
    expect(result.failedState).toBe('plan_reviewing');
    expect(result.task.attempt).toBe(2);
    expect(result.reworkRequired).toBe(true);
    expect(result.blocked).toBe(false);
  });

  it('routes artifact FAIL back to executing and increments the same task attempt', () => {
    const result = applyReviewResultV2(
      makeTask({ state: 'artifact_reviewing', attempt: 1 }),
      makeReview('artifact', 'FAIL'),
      2,
    );

    expect(result.task.state).toBe('executing');
    expect(result.reworkState).toBe('artifact_rework_required');
    expect(result.failedState).toBe('artifact_reviewing');
    expect(result.task.attempt).toBe(2);
    expect(result.reworkRequired).toBe(true);
    expect(result.blocked).toBe(false);
  });

  it('allows PASS without consuming retry budget', () => {
    const planPass = applyReviewResultV2(makeTask(), makeReview('plan', 'PASS'), 2);
    expect(planPass.task.state).toBe('plan_approved');
    expect(planPass.task.attempt).toBe(1);

    const artifactPass = applyReviewResultV2(
      makeTask({ state: 'artifact_reviewing' }),
      makeReview('artifact', 'PASS'),
      2,
    );
    expect(artifactPass.task.state).toBe('artifact_approved');
    expect(artifactPass.task.attempt).toBe(1);
  });
});

describe('V2 retry budgets and blocked adjudication', () => {
  it('blocks when nextAttempt is greater than retryBudget', () => {
    const result = applyReviewResultV2(
      makeTask({ state: 'artifact_reviewing', attempt: 2, retryBudget: 2 }),
      makeReview('artifact', 'FAIL', { attempt: 2 }),
      2,
    );

    expect(result.task.state).toBe('blocked');
    expect(result.task.attempt).toBe(3);
    expect(result.blocked).toBe(true);
    expect(result.blockedReason).toMatch(/retry budget/i);
  });

  it('shares the task budget across plan and artifact rework', () => {
    const planFailure = applyReviewResultV2(makeTask(), makeReview('plan', 'FAIL'), 2);
    expect(planFailure.task.attempt).toBe(2);

    const artifactFailure = applyReviewResultV2(
      { ...planFailure.task, state: 'artifact_reviewing' },
      makeReview('artifact', 'FAIL', { attempt: 2 }),
      2,
    );
    expect(artifactFailure.task.state).toBe('blocked');
    expect(artifactFailure.task.attempt).toBe(3);
  });

  it('moves blocked tasks to commander_review without changing attempt or auto-passing', () => {
    const blocked = makeTask({
      state: 'blocked',
      attempt: 3,
      retryBudget: 2,
      blockedReason: 'retry budget exhausted',
    });
    const transition = transitionTaskV2(blocked, { type: 'commander_review' });

    expect(transition.task.state).toBe('commander_review');
    expect(transition.task.attempt).toBe(3);
    expect(transition.blocked).toBe(false);
    expect(transition.accepted).toBe(true);
  });

  it.each([
    ['return_to_plan', 'plan_drafting'],
    ['resume_execution', 'executing'],
    ['continue_integration', 'integrating'],
    ['cancel', 'cancelled'],
  ] as const)('maps commander adjudication %s to %s', (decision, nextState) => {
    const blocked = makeTask({
      state: 'commander_review',
      attempt: 3,
      retryBudget: 2,
      ...(decision === 'continue_integration'
        ? { scope: 'department_integration' as const, integrationAttempt: 3, integrationRetryBudget: 2 }
        : {}),
    });
    const result = adjudicateBlockedV2(blocked, adjudication(decision, nextState), 'commander');

    expect(result.accepted).toBe(true);
    expect(result.task.state).toBe(nextState);
    expect(result.task.blockedReason).toBeUndefined();
    expect(result.blocked).toBe(false);
  });
});

describe('V2 non-budget interruptions and project separation', () => {
  it.each([
    ['request_user', 'waiting_for_user'],
    ['escalate', 'escalated'],
    ['transport_failure', 'failed_transport'],
  ] as const)('keeps %s as %s without consuming retry budget or becoming blocked', (type, exceptionState) => {
    const task = makeTask({ state: 'executing', attempt: 1 });
    const event =
      type === 'request_user'
        ? ({ type, actorAgentId: 'commander', actorLevel: 'commander' } as const)
        : type === 'escalate'
          ? ({ type, actorAgentId: 'development.frontend', actorLevel: 'team' } as const)
          : ({ type } as const);
    const transition = transitionTaskV2(task, event);

    expect(transition.task.state).toBe('executing');
    expect(transition.task.exceptionState).toBe(exceptionState);
    expect(transition.task.attempt).toBe(1);
    expect(transition.task.state).not.toBe('blocked');
    expect(transition.blocked).toBe(false);
    expect(TASK_INTERRUPTION_STATES_V2).toContain(exceptionState);

    const resumed = transitionTaskV2(transition.task, { type: 'resume' });
    expect(resumed.task.state).toBe('executing');
    expect(resumed.task.exceptionState).toBeUndefined();
    expect(resumed.task.attempt).toBe(1);
  });

  it('never exposes blocked as a project state and keeps project phase separate from task state', () => {
    expect(PROJECT_STATES_V2).not.toContain('blocked');
    expect(TASK_STATES_V2).toContain('blocked');

    const project: ProjectV2 = {
      projectId: 'P-001',
      workflowId: 'WF-001',
      state: 'collecting_active_departments',
    };
    const task = makeTask({ state: 'blocked', attempt: 3 });
    expect(task.state).toBe('blocked');
    expect(project.state).toBe('collecting_active_departments');

    const interrupted = transitionProjectV2(project, {
      type: 'request_user',
      actorAgentId: 'commander',
      actorLevel: 'commander',
    });
    expect(interrupted.project.state).toBe('collecting_active_departments');
    expect(interrupted.project.exceptionState).toBe('waiting_for_user');
    expect(interrupted.project.state).not.toBe('blocked');
  });
});
