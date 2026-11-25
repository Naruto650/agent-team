import { describe, expect, it } from 'vitest';
import {
  CommanderAdjudicationSchema,
  CommunicationTargetSchema,
  DecisionRecordSchema,
  DecisionRequestSchema,
  EscalationSchema,
  PeerCommunicationRecordSchema,
  PeerMessageSchema,
} from '../src/index.js';

const participant = (agentId: string, level: 'department' | 'team' = 'team') => ({
  agentId,
  level,
});

const peerTarget = {
  targetType: 'agent' as const,
  targetId: 'development.backend',
  targetLevel: 'team' as const,
};

const peerMessage = {
  messageId: 'MSG-001',
  communicationId: 'PC-FE-BE-001',
  senderAgentId: 'development.frontend',
  senderLevel: 'team' as const,
  target: peerTarget,
  purpose: 'contract_alignment' as const,
  body: 'Confirm the book list response fields',
  sentAt: '2026-11-25T09:00:00.000Z',
};

const contractChange = {
  contractId: 'CONTRACT-BOOK-API',
  fromVersion: 'v1',
  toVersion: 'v2',
  changedByAgentId: 'development.backend',
  affectedTaskIds: ['T-FE-001', 'T-BE-001'],
  notifiedAgentIds: ['development.frontend', 'development.backend'],
  notifiedDepartmentIds: ['development'],
  requiresCommanderApproval: false,
};

const peerRecord = {
  communicationId: 'PC-FE-BE-001',
  workflowId: 'WF-001',
  level: 'team' as const,
  participants: [
    participant('development.frontend'),
    participant('development.backend'),
  ],
  topic: 'Book list API fields',
  messages: [peerMessage],
  contractChanges: [contractChange],
  needsParentAttention: true,
  parentDepartments: ['development'],
  parentsNotified: true,
  status: 'resolved' as const,
  createdAt: '2026-11-25T09:05:00.000Z',
};

function withoutKey<T extends Record<string, unknown>>(value: T, key: string): Record<string, unknown> {
  const clone = structuredClone(value);
  delete clone[key];
  return clone;
}

describe('V2 communication targets and peer messaging', () => {
  it('supports user, agent and topic targets', () => {
    expect(CommunicationTargetSchema.parse({ targetType: 'user' })).toEqual({
      targetType: 'user',
    });
    expect(CommunicationTargetSchema.parse(peerTarget)).toEqual(peerTarget);
    expect(
      CommunicationTargetSchema.parse({
        targetType: 'topic',
        targetId: 'PEER-BOOK-API',
        topicLevel: 'team',
        participantAgentIds: ['development.frontend', 'development.backend'],
      })
        .targetType,
    ).toBe('topic');
  });

  it('allows same-level peer messages and rejects cross-level peer messages', () => {
    expect(PeerMessageSchema.parse(peerMessage).target).toMatchObject(peerTarget);
    expect(() =>
      PeerMessageSchema.parse({
        ...peerMessage,
        senderLevel: 'department',
      }),
    ).toThrow(/same level|peer/i);
  });

  it('requires every peer communication participant to share the record level', () => {
    expect(PeerCommunicationRecordSchema.parse(peerRecord).participants).toHaveLength(2);
    expect(() =>
      PeerCommunicationRecordSchema.parse({
        ...peerRecord,
        participants: [participant('development.frontend'), participant('development', 'department')],
      }),
    ).toThrow(/same level|participants/i);
  });

  it('carries contract version and parent notification fields', () => {
    const record = PeerCommunicationRecordSchema.parse(peerRecord);
    expect(record.contractChanges[0]).toMatchObject({
      contractId: 'CONTRACT-BOOK-API',
      fromVersion: 'v1',
      toVersion: 'v2',
      notifiedDepartmentIds: ['development'],
    });

    expect(() =>
      PeerCommunicationRecordSchema.parse({
        ...peerRecord,
        parentDepartments: [],
        parentsNotified: false,
      }),
    ).toThrow(/parent|notif/i);
  });
});

describe('V2 escalation contracts', () => {
  const escalation = {
    issueId: 'ISSUE-001',
    workflowId: 'WF-001',
    sourceAgentId: 'development.frontend',
    sourceLevel: 'team' as const,
    severity: 'high' as const,
    blocking: true,
    category: 'contract' as const,
    question: 'Which pagination contract should be used?',
    context: 'Frontend and backend currently implement different page fields',
    options: [
      { optionId: 'cursor', description: 'Use cursor pagination', tradeoffs: 'More state' },
    ],
    recommendedOptionId: 'cursor',
    impactIfUnanswered: 'The book list cannot be integrated',
    evidence: ['API contract v1', 'API contract draft v2'],
    parentPath: ['development', 'commander'],
    createdAt: '2026-11-25T09:10:00.000Z',
  };

  it('accepts department or team escalation sources', () => {
    expect(EscalationSchema.parse(escalation).sourceLevel).toBe('team');
    expect(
      EscalationSchema.parse({
        ...escalation,
        sourceAgentId: 'development',
        sourceLevel: 'department',
      }).sourceLevel,
    ).toBe('department');
  });

  it('does not allow the commander to escalate as a source agent', () => {
    expect(() =>
      EscalationSchema.parse({
        ...escalation,
        sourceAgentId: 'commander',
        sourceLevel: 'commander',
      }),
    ).toThrow(/commander|sourceLevel/i);
  });
});

describe('V2 commander decision contracts', () => {
  const decisionRequest = {
    decisionRequestId: 'DR-001',
    workflowId: 'WF-001',
    originLevel: 'commander' as const,
    commanderAgentId: 'commander',
    requestedByAgentId: 'commander',
    questions: [
      {
        questionId: 'Q-001',
        question: 'Should project scope include reading history?',
        context: 'The current acceptance criteria are ambiguous',
        options: ['include', 'exclude'],
        recommendedOption: 'exclude',
        affectedTaskIds: ['T-UI-001', 'T-DEV-001'],
      },
    ],
    blockedTasks: ['T-DEV-001'],
    canContinueTasks: ['T-UI-001'],
    status: 'waiting_for_user' as const,
    createdAt: '2026-11-25T09:20:00.000Z',
  };

  it('allows only the commander to request a user decision', () => {
    expect(DecisionRequestSchema.parse(decisionRequest).originLevel).toBe('commander');
    expect(() =>
      DecisionRequestSchema.parse({
        ...decisionRequest,
        originLevel: 'department',
      }),
    ).toThrow(/commander|originLevel/i);
    expect(() =>
      DecisionRequestSchema.parse({
        ...decisionRequest,
        requestedByAgentId: 'development',
      }),
    ).toThrow(/commander|requestedByAgentId/i);
  });

  it('records the user answer, affected contracts and commander signature', () => {
    const decisionRecord = {
      decisionId: 'DEC-001',
      decisionRequestId: 'DR-001',
      userAnswer: 'Exclude reading history from this release',
      affectedTasks: ['T-DEV-001', 'T-UI-001'],
      affectedContracts: ['CONTRACT-BOOK-API'],
      approvedAt: '2026-11-25T09:30:00.000Z',
      commanderSignature: 'commander-sha256:decision-001',
    };

    expect(DecisionRecordSchema.parse(decisionRecord)).toMatchObject({
      decisionRequestId: 'DR-001',
      affectedContracts: ['CONTRACT-BOOK-API'],
    });
  });
});

describe('V2 blocked adjudication contract', () => {
  const adjudication = {
    adjudicationId: 'ADJ-001',
    workflowId: 'WF-001',
    taskId: 'T-FE-001',
    commanderAgentId: 'commander',
    blockedAfterAttempt: 3,
    decision: 'return_to_plan' as const,
    nextState: 'plan_drafting' as const,
    reason: 'The previous plan did not address the required loading state',
    conditions: ['Include loading and empty-state evidence'],
    evidence: ['Review R-PLAN-T-FE-001-A2'],
    createdAt: '2026-11-25T10:00:00.000Z',
  };

  it('requires blocked attempt evidence and commander-controlled next state', () => {
    expect(CommanderAdjudicationSchema.parse(adjudication).nextState).toBe('plan_drafting');
    expect(() =>
      CommanderAdjudicationSchema.parse(withoutKey(adjudication, 'blockedAfterAttempt')),
    ).toThrow(/blockedAfterAttempt/i);
    expect(() =>
      CommanderAdjudicationSchema.parse({
        ...adjudication,
        nextState: 'plan_approved',
      }),
    ).toThrow(/nextState/i);
  });
});
