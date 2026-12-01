import type { BusinessDepartmentId, BoundedStageEnvelope } from '@agent-team/shared';
import { BoundedStageEnvelopeSchema } from '@agent-team/shared';
import { evaluateBoundedStageGate } from './bounded-stage.js';

export interface DepartmentProof {
  departmentId: BusinessDepartmentId;
  stageId: string;
  nextStageToken: string;
  gateReceiptId: string;
  integrationStampId: string;
}

export interface DepartmentStageBundle {
  workflowId: string;
  projectId: string;
  stages: readonly BoundedStageEnvelope[];
  terminal: BoundedStageEnvelope;
}

function chainIsValid(bundle: DepartmentStageBundle): boolean {
  const { terminal } = bundle;
  if (
    terminal.stageOrder !== 3 ||
    terminal.stageKind !== 'department_integration_review' ||
    terminal.status !== 'sealed' ||
    terminal.gateToken !== '__GATE_PASS__'
  ) {
    return false;
  }
  let current = terminal;
  while (current.stageOrder > 1) {
    const predecessor = bundle.stages.find(
      (stage) =>
        stage.stageId !== current.stageId &&
        stage.stageOrder === current.stageOrder - 1 &&
        stage.nextStageToken === current.predecessorStageToken &&
        stage.workflowId === current.workflowId &&
        stage.projectId === current.projectId &&
        stage.scope.departmentId === current.scope.departmentId,
    );
    if (!predecessor) return false;
    if (!evaluateBoundedStageGate({ current, predecessor }).accepted) return false;
    current = predecessor;
  }
  return evaluateBoundedStageGate({ current }).accepted;
}

export function departmentStageProof(
  bundle: DepartmentStageBundle,
  departmentId: BusinessDepartmentId,
): DepartmentProof {
  if (
    !chainIsValid(bundle) ||
    bundle.workflowId !== bundle.terminal.workflowId ||
    bundle.projectId !== bundle.terminal.projectId ||
    bundle.terminal.scope.departmentId !== departmentId
  ) {
    throw new Error(`invalid department evidence chain: ${departmentId}`);
  }
  return {
    departmentId,
    stageId: bundle.terminal.stageId,
    nextStageToken: bundle.terminal.nextStageToken!,
    gateReceiptId: bundle.terminal.gateReceiptId!,
    integrationStampId: bundle.terminal.integrationStampIds[0]!,
  };
}

export interface DepartmentStageGateInput {
  expectedDepartmentIds: readonly BusinessDepartmentId[];
  current: BoundedStageEnvelope;
  departmentStages: Readonly<Partial<Record<BusinessDepartmentId, BoundedStageEnvelope>>>;
}

export interface DepartmentStageGateResult {
  accepted: boolean;
  token: '__GATE_PASS__' | '__GATE_INVALID__';
  nextAction: 'advance' | 'fail_closed';
  reasons: string[];
  missingDepartmentIds: BusinessDepartmentId[];
}

export function evaluateDepartmentStageGate(
  input: DepartmentStageGateInput,
): DepartmentStageGateResult {
  const expected = [...input.expectedDepartmentIds];
  if (
    expected.length === 0 ||
    new Set(expected).size !== expected.length ||
    new Set(Object.keys(input.departmentStages)).size !== input.expectedDepartmentIds.length
  ) {
    return {
      accepted: false,
      token: '__GATE_INVALID__',
      nextAction: 'fail_closed',
      reasons: ['active department set must be non-empty, unique and exactly matched'],
      missingDepartmentIds: expected.filter((id) => !input.departmentStages[id]),
    };
  }

  const reasons: string[] = [];
  for (const departmentId of expected) {
    const stage = input.departmentStages[departmentId];
    if (!stage) {
      reasons.push(`missing department stage: ${departmentId}`);
      continue;
    }
    const parsed = BoundedStageEnvelopeSchema.safeParse(stage);
    if (!parsed.success) {
      reasons.push(`invalid department stage: ${departmentId}`);
      continue;
    }
    const gate = evaluateBoundedStageGate({
      current: stage,
      predecessor: {
        ...stage,
        stageId: `${stage.stageId}:validated-predecessor`,
        stageOrder: 2,
        stageKind: 'team_execute_artifact_review',
        taskScope: 'task',
        reviewScope: 'team',
        planStampIds: ['validated-plan-stamp'],
        artifactStampIds: ['validated-artifact-stamp'],
        integrationStampIds: [],
        nextStageToken: stage.predecessorStageToken,
      },
    });
    if (
      !gate.accepted ||
      stage.stageOrder !== 3 ||
      stage.stageKind !== 'department_integration_review' ||
      stage.scope.departmentId !== departmentId ||
      stage.workflowId !== input.current.workflowId ||
      stage.projectId !== input.current.projectId ||
      stage.nextStageToken !== input.current.predecessorStageToken
    ) {
      reasons.push(`department evidence is not sealed for this project: ${departmentId}`);
    }
  }

  return {
    accepted: reasons.length === 0,
    token: reasons.length === 0 ? '__GATE_PASS__' : '__GATE_INVALID__',
    nextAction: reasons.length === 0 ? 'advance' : 'fail_closed',
    reasons: reasons.length === 0 ? ['all active department stages are sealed'] : reasons,
    missingDepartmentIds: expected.filter((id) => !input.departmentStages[id]),
  };
}
