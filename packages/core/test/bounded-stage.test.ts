import { BoundedStageEnvelopeSchema, type BoundedStageEnvelope } from '@agent-team/shared';
import { evaluateBoundedStageGate } from '@agent-team/core';
import { describe, expect, it } from 'vitest';

const HASH_A = `sha256:${'a'.repeat(64)}`;
const HASH_B = `sha256:${'b'.repeat(64)}`;
const STAGE_1_NEXT = 'stage-token-000001';
const STAGE_2_PREV = 'stage-token-000001';
const STAGE_2_NEXT = 'stage-token-000002';

function planStage(overrides: Partial<BoundedStageEnvelope> = {}): BoundedStageEnvelope {
  return {
    schemaVersion: 'agent-team-bounded-stage/v1',
    workflowId: 'workflow-1',
    projectId: 'project-1',
    stageId: 'beautification:plan-review:attempt-1',
    stageOrder: 1,
    stageKind: 'team_plan_review',
    taskScope: 'task',
    reviewScope: 'team',
    scope: {
      departmentId: 'beautification',
      teamIds: ['beautification.ui'],
    },
    producerAgentIds: ['beautification.ui'],
    reviewerAgentIds: ['review.beautification.ui.plan'],
    failureOwnerAgentId: 'beautification.ui',
    predecessorStageToken: null,
    nextStageToken: STAGE_1_NEXT,
    inputHashes: [HASH_A],
    planStampIds: ['PS-DEMO-1'],
    artifactStampIds: [],
    integrationStampIds: [],
    gateToken: '__GATE_PASS__',
    gateReceiptId: 'GR-DEMO-1',
    status: 'sealed',
    stageAttempt: 1,
    stageRetryBudget: 1,
    maxWallClockSeconds: 720,
    observedWallClockSeconds: 120,
    timedOut: false,
    platformRunRef: 'run-demo-1',
    agentOpsTraceId: null,
    ...overrides,
  };
}

function executionStage(overrides: Partial<BoundedStageEnvelope> = {}): BoundedStageEnvelope {
  return {
    ...planStage(),
    stageId: 'beautification:execute-artifact-review:attempt-1',
    stageOrder: 2,
    stageKind: 'team_execute_artifact_review',
    predecessorStageToken: STAGE_2_PREV,
    nextStageToken: STAGE_2_NEXT,
    planStampIds: ['PS-DEMO-1'],
    artifactStampIds: ['AS-DEMO-1'],
    gateReceiptId: 'GR-DEMO-2',
    platformRunRef: 'run-demo-2',
    inputHashes: [HASH_A, HASH_B],
    observedWallClockSeconds: 240,
    ...overrides,
  };
}

describe('bounded stage envelope and local gate', () => {
  it('seals a complete first plan stage', () => {
    const stage = planStage();
    expect(BoundedStageEnvelopeSchema.safeParse(stage).success).toBe(true);
    const gate = evaluateBoundedStageGate({ current: stage });
    expect(gate).toMatchObject({
      token: '__GATE_PASS__',
      accepted: true,
      nextAction: 'advance',
      terminalState: 'sealed',
    });
  });

  it('requires a matching sealed predecessor before executing stage two', () => {
    const predecessor = planStage();
    const current = executionStage();
    expect(evaluateBoundedStageGate({ current, predecessor }).token).toBe('__GATE_PASS__');

    const missing = evaluateBoundedStageGate({ current });
    expect(missing.token).toBe('__GATE_INVALID__');
    expect(missing.nextAction).toBe('fail_closed');

    const wrongToken = evaluateBoundedStageGate({
      current,
      predecessor: { ...predecessor, nextStageToken: 'stage-token-999999' },
    });
    expect(wrongToken.token).toBe('__GATE_INVALID__');
  });

  it('rejects producer/reviewer overlap', () => {
    const stage = planStage({ reviewerAgentIds: ['beautification.ui'] });
    const parsed = BoundedStageEnvelopeSchema.safeParse(stage);
    expect(parsed.success).toBe(false);
    const gate = evaluateBoundedStageGate({ current: stage });
    expect(gate.token).toBe('__GATE_INVALID__');
    expect(gate.nextAction).toBe('fail_closed');
  });

  it('rejects a failure owner outside the original producer set', () => {
    const stage = planStage({ failureOwnerAgentId: 'beautification.ux' });
    expect(BoundedStageEnvelopeSchema.safeParse(stage).success).toBe(false);
  });

  it('turns a review failure into return-to-owner action', () => {
    const stage = planStage({
      status: 'retry_required',
      gateToken: '__GATE_RETRY__',
      gateReceiptId: null,
      observedWallClockSeconds: null,
      platformRunRef: null,
      nextStageToken: null,
    });
    const gate = evaluateBoundedStageGate({ current: stage });
    expect(gate.token).toBe('__GATE_RETRY__');
    expect(gate.nextAction).toBe('return_to_owner');
    expect(gate.reasons.join(' ')).toContain('beautification.ui');
  });

  it('routes exhausted stage budget to Commander review', () => {
    const stage = planStage({
      status: 'blocked',
      gateToken: '__GATE_BLOCKED__',
      gateReceiptId: null,
      observedWallClockSeconds: null,
      platformRunRef: null,
      nextStageToken: null,
      stageAttempt: 3,
    });
    const gate = evaluateBoundedStageGate({ current: stage });
    expect(gate.token).toBe('__GATE_BLOCKED__');
    expect(gate.nextAction).toBe('commander_review');
  });

  it('never promotes a platform timeout into PASS or blocked', () => {
    const stage = planStage({
      status: 'failed_transport',
      gateToken: '__GATE_INVALID__',
      gateReceiptId: null,
      observedWallClockSeconds: 720,
      platformRunRef: 'run-timeout-1',
      timedOut: true,
      maxWallClockSeconds: 720,
    });
    const parsed = BoundedStageEnvelopeSchema.safeParse(stage);
    expect(parsed.success).toBe(true);
    const gate = evaluateBoundedStageGate({ current: stage });
    expect(gate.token).toBe('__GATE_INVALID__');
    expect(gate.terminalState).toBe('failed_transport');
    expect(gate.nextAction).toBe('fail_closed');
  });

  it('fails closed on invalid evidence without consuming retry budget', () => {
    const stage = planStage({
      status: 'failed_validation',
      gateToken: '__GATE_INVALID__',
      gateReceiptId: null,
      observedWallClockSeconds: null,
      platformRunRef: null,
      nextStageToken: null,
    });
    const gate = evaluateBoundedStageGate({ current: stage });
    expect(gate.token).toBe('__GATE_INVALID__');
    expect(gate.nextAction).toBe('fail_closed');
  });

  it('enforces the fixed stage order, kind and review scope mapping', () => {
    expect(
      BoundedStageEnvelopeSchema.safeParse(
        executionStage({ stageKind: 'team_plan_review' }),
      ).success,
    ).toBe(false);
    expect(
      BoundedStageEnvelopeSchema.safeParse(
        executionStage({ reviewScope: 'department_integration' }),
      ).success,
    ).toBe(false);
    expect(
      BoundedStageEnvelopeSchema.safeParse(
        executionStage({ artifactStampIds: ['AS-DEMO-1', 'AS-DEMO-1'] }),
      ).success,
    ).toBe(false);
    expect(BoundedStageEnvelopeSchema.safeParse(executionStage({ inputHashes: [] })).success).toBe(false);
    expect(BoundedStageEnvelopeSchema.safeParse(executionStage({ planStampIds: [] })).success).toBe(false);
  });
  it('requires stage-specific stamps and a sealed receipt', () => {
    expect(
      BoundedStageEnvelopeSchema.safeParse(executionStage({ artifactStampIds: [] })).success,
    ).toBe(false);
    expect(BoundedStageEnvelopeSchema.safeParse(planStage({ gateReceiptId: null })).success).toBe(
      false,
    );
  });

  it('bounds wall-clock budgets below the AgentArts stream limit', () => {
    expect(
      BoundedStageEnvelopeSchema.safeParse(planStage({ maxWallClockSeconds: 900 })).success,
    ).toBe(false);
    expect(
      BoundedStageEnvelopeSchema.safeParse(planStage({ maxWallClockSeconds: 720 })).success,
    ).toBe(true);
  });
});
