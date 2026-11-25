import { describe, expect, it } from 'vitest';
import type { CommanderAdjudication, ReviewDecisionV2 } from '@agent-team/shared';
import {
  PROJECT_STATES_V2,
  TASK_INTERRUPTION_STATES_V2,
  TASK_STATES_V2,
  adjudicateBlockedV2,
  applyReviewResultV2,
  transitionProjectV2,
  transitionTaskV2,
  type ProjectV2,
  type TaskV2,
} from '../src/workflow/v2/state-machine.js';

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
    const blocked = makeTask({ state: 'commander_review', attempt: 3, retryBudget: 2 });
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
