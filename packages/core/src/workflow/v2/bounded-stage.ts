import {
  BoundedStageEnvelopeSchema,
  type BoundedStageEnvelope,
  type BoundedStageGateToken,
  type BoundedStageStatus,
} from '@agent-team/shared';

export type BoundedStageNextAction =
  | 'advance'
  | 'return_to_owner'
  | 'commander_review'
  | 'fail_closed';

export interface BoundedStageGateInput {
  current: BoundedStageEnvelope;
  predecessor?: BoundedStageEnvelope;
}

export interface BoundedStageGateResult {
  stageId: string | null;
  token: BoundedStageGateToken;
  accepted: boolean;
  status: BoundedStageStatus | 'unknown';
  nextAction: BoundedStageNextAction;
  terminalState: 'sealed' | 'retry_required' | 'blocked' | 'invalid' | 'failed_transport';
  reasons: string[];
}

function result(
  current: Partial<BoundedStageEnvelope>,
  token: BoundedStageGateToken,
  terminalState: BoundedStageGateResult['terminalState'],
  nextAction: BoundedStageNextAction,
  reasons: string[],
): BoundedStageGateResult {
  return {
    stageId: typeof current.stageId === 'string' ? current.stageId : null,
    token,
    accepted: token === '__GATE_PASS__',
    status: current.status ?? 'unknown',
    nextAction,
    terminalState,
    reasons,
  };
}

export function evaluateBoundedStageGate(input: BoundedStageGateInput): BoundedStageGateResult {
  const parsedCurrent = BoundedStageEnvelopeSchema.safeParse(input.current);
  if (!parsedCurrent.success) {
    return result(
      input.current,
      '__GATE_INVALID__',
      'invalid',
      'fail_closed',
      parsedCurrent.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  const current = parsedCurrent.data;

  if (current.timedOut || current.status === 'failed_transport') {
    return result(
      current,
      '__GATE_INVALID__',
      'failed_transport',
      'fail_closed',
      ['platform timeout or transport failure cannot advance and cannot be converted to blocked without Commander review'],
    );
  }

  if (current.status === 'invalid' || current.status === 'failed_validation') {
    return result(
      current,
      '__GATE_INVALID__',
      'invalid',
      'fail_closed',
      ['invalid stage evidence must fail closed without consuming retry budget'],
    );
  }

  if (current.stageAttempt > current.stageRetryBudget + 1) {
    return result(
      current,
      '__GATE_BLOCKED__',
      'blocked',
      'commander_review',
      ['stage retry budget exhausted'],
    );
  }

  if (current.status === 'blocked') {
    return result(
      current,
      '__GATE_BLOCKED__',
      'blocked',
      'commander_review',
      ['stage is blocked and requires Commander adjudication'],
    );
  }

  if (current.status === 'retry_required') {
    return result(
      current,
      '__GATE_RETRY__',
      'retry_required',
      'return_to_owner',
      [`return to original responsible agent: ${current.failureOwnerAgentId}`],
    );
  }

  if (current.stageOrder === 1) {
    if (input.predecessor) {
      return result(
        current,
        '__GATE_INVALID__',
        'invalid',
        'fail_closed',
        ['first stage cannot have a predecessor'],
      );
    }
  } else {
    if (!input.predecessor) {
      return result(
        current,
        '__GATE_INVALID__',
        'invalid',
        'fail_closed',
        ['predecessor stage is required'],
      );
    }
    const parsedPredecessor = BoundedStageEnvelopeSchema.safeParse(input.predecessor);
    if (!parsedPredecessor.success) {
      return result(
        current,
        '__GATE_INVALID__',
        'invalid',
        'fail_closed',
        parsedPredecessor.error.issues.map(
          (issue) => `predecessor.${issue.path.join('.')}: ${issue.message}`,
        ),
      );
    }
    const predecessor = parsedPredecessor.data;
    const predecessorMatches =
      predecessor.workflowId === current.workflowId &&
      predecessor.projectId === current.projectId &&
      predecessor.stageOrder === current.stageOrder - 1 &&
      predecessor.status === 'sealed' &&
      predecessor.gateToken === '__GATE_PASS__' &&
      predecessor.nextStageToken !== null &&
      predecessor.nextStageToken === current.predecessorStageToken;
    if (!predecessorMatches) {
      return result(
        current,
        '__GATE_INVALID__',
        'invalid',
        'fail_closed',
        ['predecessor token, stage order, workflow or sealed state does not match'],
      );
    }
  }

  if (current.status === 'sealed') {
    return result(
      current,
      '__GATE_PASS__',
      'sealed',
      'advance',
      ['stage evidence is structurally complete'],
    );
  }

  return result(
    current,
    '__GATE_INVALID__',
    'invalid',
    'fail_closed',
    ['stage is not sealed and has no actionable gate transition'],
  );
}
