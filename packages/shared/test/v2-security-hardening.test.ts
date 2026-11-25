import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ArtifactSchema,
  ArtifactStampSchema,
  ConstructionPlanSchema,
  IntegrationRecordV2Schema,
  IntegrationStampSchema,
  PeerMessageSchema,
  PlanStampSchema,
  ReviewDecisionV2Schema,
} from '../src/index.js';

const hash = (value: unknown): string =>
  `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;

const plan = {
  planId: 'PLAN-T-FE-001-A1',
  taskId: 'T-FE-001',
  workflowId: 'WF-001',
  level: 'team' as const,
  department: 'development',
  team: 'development.frontend',
  agentId: 'development.frontend',
  attempt: 1,
  goal: 'Implement the page',
  inputs: ['contract'],
  readScope: ['src'],
  writeScope: ['src'],
  dependencies: [],
  contracts: ['contract'],
  steps: [{ stepId: 'S1', description: 'Implement', expectedFiles: ['page.tsx'] }],
  expectedFiles: ['page.tsx'],
  acceptanceMap: { done: ['test'] },
  criteria: [{ criterionId: 'done', description: 'Page is done' }],
  evidencePlan: ['test'],
  risks: [],
  criteriaHash: hash([{ criterionId: 'done', description: 'Page is done' }]),
  retryBudget: 2,
};

const stampBase = {
  workflowId: 'WF-001',
  issuerKeyId: 'test-issuer',
  signature: 'hmac-sha256:' + '0'.repeat(64),
  stampId: 'PS-T-FE-001-A1',
  stampType: 'PlanStamp' as const,
  targetType: 'plan' as const,
  targetId: plan.planId,
  targetHash: hash(plan),
  planHash: hash(plan),
  recordHash: null,
  criteriaHash: plan.criteriaHash,
  reviewId: 'R-PLAN-T-FE-001-A1',
  reviewerAgentId: 'review.team.development.frontend.plan',
  producerAgentIds: [plan.agentId],
  taskId: plan.taskId,
  taskScope: 'task' as const,
  decision: 'PASS' as const,
  reviewScope: 'team' as const,
  attempt: plan.attempt,
  criteriaPassed: true,
  status: 'issued' as const,
  issuedAt: '2026-11-25T10:00:00.000Z',
  revokedAt: null,
  invalidatedReason: null,
};

const artifactStamp = {
  ...stampBase,
  stampId: 'AS-T-FE-001-A1',
  stampType: 'ArtifactStamp' as const,
  targetType: 'artifact' as const,
  targetId: 'ART-T-FE-001-A1',
  reviewId: 'R-ARTIFACT-T-FE-001-A1',
  recordHash: hash('record'),
  planStampId: 'PS-T-FE-001-A1',
};

const integrationStamp = {
  ...stampBase,
  stampId: 'IS-INT-DEV-A1',
  stampType: 'IntegrationStamp' as const,
  targetType: 'department_integration' as const,
  targetId: 'INT-DEV-A1',
  taskId: 'T-INT-DEV',
  taskScope: 'department_integration' as const,
  reviewScope: 'department_integration' as const,
  planHash: hash('integration-plan'),
  recordHash: hash('integration-record'),
  criteriaHash: hash('integration-criteria'),
  sourceHashes: [hash('source')],
  planStampId: 'PS-T-INT-DEV-A1',
  inputStampIds: ['AS-T-FE-001-A1'],
};

const integrationRecord = {
  integrationId: 'INT-DEV-A1',
  planId: 'IPLAN-DEV-A1',
  planStampId: 'PS-T-INT-DEV-A1',
  workflowId: 'WF-001',
  taskId: 'T-INT-DEV',
  scope: 'department' as const,
  targetId: 'development',
  taskAttempt: 1,
  integrationAttempt: 1,
  integratorAgentId: 'integration.department.development',
  inputStamps: ['AS-T-FE-001-A1'],
  sourceHashes: [hash('source')],
  outputArtifactId: 'INT-DEV-A1',
  reviewStampId: 'IS-INT-DEV-A1',
  status: 'completed' as const,
  summary: 'Integrated',
  evidence: ['integration test'],
  planHash: hash('integration-plan'),
  integrationHash: hash('integration-output'),
  criteriaHash: hash('integration-criteria'),
  contractIds: ['contract'],
  contractVersionHashes: [hash('contract@1')],
  createdAt: '2026-11-25T12:00:00.000Z',
};

const review = {
  reviewId: 'R-ARTIFACT-T-FE-001-A1',
  workflowId: 'WF-001',
  taskId: 'T-FE-001',
  stage: 'artifact' as const,
  targetType: 'artifact' as const,
  targetId: 'ART-T-FE-001-A1',
  reviewerAgentId: 'review.team.development.frontend.artifact',
  producerAgentIds: ['development.frontend'],
  taskScope: 'task' as const,
  reviewScope: 'team' as const,
  result: 'PASS' as const,
  criteria: [{ criterionId: 'done', passed: true, evidence: 'test output' }],
  criteriaHash: hash([{ criterionId: 'done', passed: true, evidence: 'test output' }]),
  reason: 'verified',
  attempt: 1,
  createdAt: '2026-11-25T10:30:00.000Z',
};

describe('V2 security hardening contracts', () => {
  it('accepts only canonical lower-case sha256 hashes', () => {
    expect(() =>
      ConstructionPlanSchema.parse({ ...plan, criteriaHash: 'sha256:abc' }),
    ).toThrow(/sha256|hash/i);
    expect(() =>
      ConstructionPlanSchema.parse({
        ...plan,
        criteriaHash: `sha256:${'A'.repeat(64)}`,
      }),
    ).toThrow(/sha256|hash/i);
  });

  it('requires every artifact plan stamp reference and rejects non-JSON content', () => {
    const { planStampId: _ignored, ...withoutPlanStamp } = artifactStamp;
    expect(() => ArtifactStampSchema.parse(withoutPlanStamp)).toThrow(/planStampId/i);

    expect(() =>
      ArtifactSchema.parse({
        artifactId: 'ART-X',
        taskId: plan.taskId,
        producerAgentId: plan.agentId,
        level: plan.level,
        department: plan.department,
        team: plan.team,
        attempt: 1,
        contentHash: hash('content'),
        planHash: hash(plan),
        recordHash: hash('record'),
        criteriaHash: plan.criteriaHash,
        planStampId: stampBase.stampId,
        planRef: 'plans/x.md',
        recordRef: 'records/x.md',
        content: { invalid: Number.NaN },
      }),
    ).toThrow(/JSON|finite|non-finite/i);
  });

  it('requires stamp task, scope, decision and review-scope evidence', () => {
    const { taskId: _taskId, ...withoutTaskId } = stampBase;
    expect(() => PlanStampSchema.parse(withoutTaskId)).toThrow(/taskId/i);
    expect(() => PlanStampSchema.parse({ ...stampBase, decision: 'FAIL' })).toThrow(
      /decision|PASS/i,
    );
  });

  it('requires complete integration stamp source bindings', () => {
    const { sourceHashes: _sourceHashes, ...withoutSources } = integrationStamp;
    expect(() => IntegrationStampSchema.parse(withoutSources)).toThrow(/sourceHashes/i);
    expect(IntegrationStampSchema.parse(integrationStamp).targetType).toBe(
      'department_integration',
    );
  });

  it('requires integration records to carry plan, output, criteria and source hashes', () => {
    for (const key of ['planHash', 'integrationHash', 'criteriaHash', 'sourceHashes'] as const) {
      const clone: Record<string, unknown> = { ...integrationRecord };
      delete clone[key];
      expect(() => IntegrationRecordV2Schema.parse(clone)).toThrow(new RegExp(key, 'i'));
    }
  });

  it('does not let peer messages target the user channel', () => {
    expect(() =>
      PeerMessageSchema.parse({
        messageId: 'PM-001',
        communicationId: 'PC-001',
        senderAgentId: 'commander',
        senderLevel: 'commander',
        target: { targetType: 'user' },
        purpose: 'consultation',
        body: 'hello',
        sentAt: '2026-11-25T10:00:00.000Z',
      }),
    ).toThrow(/user|DecisionRequest/i);
  });

  it('requires topic messages to declare a level and all participant agents', () => {
    expect(() =>
      PeerMessageSchema.parse({
        messageId: 'PM-T-001',
        communicationId: 'PC-T-001',
        senderAgentId: 'development.frontend',
        senderLevel: 'team',
        target: { targetType: 'topic', targetId: 'TOPIC-API' },
        purpose: 'consultation',
        body: 'align API',
        sentAt: '2026-11-25T10:00:00.000Z',
      }),
    ).toThrow(/topicLevel|participantAgentIds/i);
  });

  it('rejects duplicate review producer identities and criterion IDs', () => {
    expect(() =>
      ReviewDecisionV2Schema.parse({
        ...review,
        producerAgentIds: ['development.frontend', 'development.frontend'],
      }),
    ).toThrow(/producerAgentIds|unique/i);
    expect(() =>
      ReviewDecisionV2Schema.parse({
        ...review,
        criteria: [review.criteria[0], { ...review.criteria[0] }],
        criteriaHash: hash([review.criteria[0], { ...review.criteria[0] }]),
      }),
    ).toThrow(/criteria|unique/i);
  });

  it('requires integration failures to classify ownership and source evidence', () => {
    expect(() =>
      ReviewDecisionV2Schema.parse({
        ...review,
        reviewId: 'R-INT-FAIL',
        stage: 'integration',
        targetType: 'department_integration',
        targetId: 'INT-DEV-A1',
        taskId: 'T-INT-DEV',
        taskScope: 'department_integration',
        reviewScope: 'department_integration',
        reviewerAgentId: 'review.integration.development.artifact',
        producerAgentIds: ['integration.department.development'],
        result: 'FAIL',
        integrationAttempt: 1,
        reworkOwner: 'development.frontend',
        reworkInstruction: 'Fix source behavior',
      }),
    ).toThrow(/failureClass|sourceAgentId/i);
  });
});

describe('V2 integration attempt separation', () => {
  it('records task attempt and integrationAttempt independently', () => {
    const integrationReview = {
      ...review,
      reviewId: 'R-INT-ATTEMPTS',
      stage: 'integration' as const,
      targetType: 'department_integration' as const,
      targetId: 'INT-DEV-A1',
      taskId: 'T-INT-DEV',
      taskScope: 'department_integration' as const,
      reviewScope: 'department_integration' as const,
      reviewerAgentId: 'review.integration.development.artifact',
      producerAgentIds: ['integration.department.development'],
      attempt: 2,
      integrationAttempt: 5,
    };
    const parsed = ReviewDecisionV2Schema.parse(integrationReview);
    expect(parsed.attempt).toBe(2);
    expect(parsed.integrationAttempt).toBe(5);
  });
});
