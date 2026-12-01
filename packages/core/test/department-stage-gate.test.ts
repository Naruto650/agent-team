import { departmentStageProof, evaluateDepartmentStageGate } from '@agent-team/core';
import type { BoundedStageEnvelope, BusinessDepartmentId } from '@agent-team/shared';
import { describe, expect, it } from 'vitest';
import { BoundedStageEnvelopeSchema } from '@agent-team/shared';

const DEPARTMENTS: BusinessDepartmentId[] = [
  'beautification',
  'development',
  'quality',
  'maintenance',
];

function departmentStage(departmentId: BusinessDepartmentId): BoundedStageEnvelope {
  return BoundedStageEnvelopeSchema.parse({
    schemaVersion: 'agent-team-bounded-stage/v1',
    workflowId: 'workflow-1',
    projectId: 'project-1',
    stageId: `${departmentId}:integration-review:attempt-1`,
    stageOrder: 3,
    stageKind: 'department_integration_review',
    taskScope: 'department_integration',
    reviewScope: 'department_integration',
    scope: { departmentId, teamIds: [`${departmentId}.team`] },
    producerAgentIds: [`integration.${departmentId}`],
    reviewerAgentIds: [`review.${departmentId}.integration`],
    failureOwnerAgentId: `integration.${departmentId}`,
    predecessorStageToken: 'stage-token-000002',
    nextStageToken: 'stage-token-000003',
    inputHashes: [`sha256:${'a'.repeat(64)}`],
    planStampIds: [],
    artifactStampIds: [],
    integrationStampIds: [`IS-${departmentId.toUpperCase()}-DEMO-1`],
    gateToken: '__GATE_PASS__',
    gateReceiptId: `GR-${departmentId}-1`,
    status: 'sealed',
    stageAttempt: 1,
    stageRetryBudget: 1,
    maxWallClockSeconds: 720,
    observedWallClockSeconds: 120,
    timedOut: false,
    platformRunRef: `run-${departmentId}-1`,
    agentOpsTraceId: null,
  });
}

function projectStage(): BoundedStageEnvelope {
  const stage = departmentStage('beautification');
  return {
    ...stage,
    predecessorStageToken: 'stage-token-000003',
    stageId: 'project:assembly:attempt-1',
    stageOrder: 4,
    stageKind: 'project_assembly_final_validation',
    taskScope: 'project_integration',
    reviewScope: 'project_integration',
    scope: { departmentId: null, teamIds: [] },
    producerAgentIds: ['integration.project'],
    reviewerAgentIds: ['review.project.integration'],
    failureOwnerAgentId: 'integration.project',
    nextStageToken: null,
    status: 'planned',
    gateToken: '__GATE_INVALID__',
    gateReceiptId: null,
    observedWallClockSeconds: null,
    platformRunRef: null,
  };
}

describe('department-stage project join gate', () => {
  it('accepts only sealed evidence for every active department in the same project', () => {
    const departmentStages = Object.fromEntries(
      DEPARTMENTS.map((departmentId) => [departmentId, departmentStage(departmentId)]),
    );
    expect(
      evaluateDepartmentStageGate({
        expectedDepartmentIds: DEPARTMENTS,
        current: projectStage(),
        departmentStages,
      }),
    ).toMatchObject({
      accepted: true,
      token: '__GATE_PASS__',
      nextAction: 'advance',
    });
  });

  it('fails closed when any required department evidence is missing', () => {
    const departmentStages = Object.fromEntries(
      DEPARTMENTS.map((departmentId) => [departmentId, departmentStage(departmentId)]),
    );
    delete departmentStages.quality;
    const result = evaluateDepartmentStageGate({
      expectedDepartmentIds: DEPARTMENTS,
      current: projectStage(),
      departmentStages,
    });
    expect(result).toMatchObject({
      accepted: false,
      token: '__GATE_INVALID__',
      nextAction: 'fail_closed',
      missingDepartmentIds: ['quality'],
    });
  });

  it('rejects stale evidence from another project even when every department is present', () => {
    const departmentStages = Object.fromEntries(
      DEPARTMENTS.map((departmentId) => [departmentId, departmentStage(departmentId)]),
    );
    departmentStages.development = BoundedStageEnvelopeSchema.parse({
      ...departmentStages.development,
      projectId: 'project-other',
    });
    const result = evaluateDepartmentStageGate({
      expectedDepartmentIds: DEPARTMENTS,
      current: projectStage(),
      departmentStages,
    });
    expect(result.accepted).toBe(false);
    expect(result.reasons.join(' ')).toContain('development');
  });

  it('validates the actual three-stage chain before issuing a department proof', () => {
    const plan = BoundedStageEnvelopeSchema.parse({
      ...departmentStage('quality'),
      stageId: 'quality:plan:1',
      stageOrder: 1,
      stageKind: 'team_plan_review',
      taskScope: 'task',
      reviewScope: 'team',
      predecessorStageToken: null,
      nextStageToken: 'stage-token-plan-quality',
      integrationStampIds: [],
      planStampIds: ['PS-TEST-1'],
    });
    const execution = BoundedStageEnvelopeSchema.parse({
      ...plan,
      stageId: 'quality:execute:1',
      stageOrder: 2,
      stageKind: 'team_execute_artifact_review',
      predecessorStageToken: 'stage-token-plan-quality',
      nextStageToken: 'stage-token-execute-quality',
      artifactStampIds: ['AS-TEST-1'],
    });
    const terminal = BoundedStageEnvelopeSchema.parse({
      ...departmentStage('quality'),
      predecessorStageToken: 'stage-token-execute-quality',
      nextStageToken: 'stage-token-project-join',
    });
    const bundle = {
      workflowId: 'workflow-1',
      projectId: 'project-1',
      stages: [plan, execution, terminal],
      terminal,
    };
    expect(departmentStageProof(bundle, 'quality')).toMatchObject({
      departmentId: 'quality',
      nextStageToken: 'stage-token-project-join',
      integrationStampId: 'IS-QUALITY-DEMO-1',
    });
    expect(() =>
      departmentStageProof(
        {
          ...bundle,
          stages: [plan, { ...execution, artifactStampIds: [] } as BoundedStageEnvelope, terminal],
        },
        'quality',
      ),
    ).toThrow('invalid department evidence chain');
  });
});
