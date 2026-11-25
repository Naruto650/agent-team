import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ArtifactSchema,
  ArtifactStampSchema,
  ConstructionPlanSchema,
  ConstructionRecordSchema,
  IntegrationRecordV2Schema,
  IntegrationStampSchema,
  PlanStampSchema,
  ReviewDecisionV2Schema,
} from '../src/index.js';

const hash = (value: unknown) => 'sha256:' + createHash('sha256').update(JSON.stringify(value)).digest('hex');

const validPlan = {
  planId: 'PLAN-T-FE-001-A1',
  taskId: 'T-FE-001',
  workflowId: 'WF-001',
  level: 'team' as const,
  department: 'development',
  team: 'development.frontend',
  agentId: 'development.frontend',
  attempt: 1,
  goal: 'Implement the book list page',
  inputs: ['API contract v1'],
  readScope: ['apps/web/src/pages/books'],
  writeScope: ['apps/web/src/pages/books'],
  dependencies: ['T-BE-001'],
  contracts: ['CONTRACT-BOOK-API-v1'],
  steps: [{ stepId: 'S1', description: 'Implement the page', expectedFiles: ['BookList.tsx'] }],
  expectedFiles: ['BookList.tsx'],
  acceptanceMap: { 'books-render': ['component test', 'screenshot'] },
  criteria: [{ criterionId: 'books-render', description: 'Books render with evidence' }],
  evidencePlan: ['test report', 'screenshot'],
  risks: ['empty state ambiguity'],
  criteriaHash: hash([{ criterionId: 'books-render', description: 'Books render with evidence' }]),
  retryBudget: 2,
};

const validRecord = {
  recordId: 'REC-T-FE-001-A1',
  planId: validPlan.planId,
  taskId: validPlan.taskId,
  agentId: validPlan.agentId,
  attempt: 1,
  status: 'completed' as const,
  summary: 'Implemented and verified the page',
  changedFiles: ['BookList.tsx'],
  commands: ['pnpm test'],
  evidence: ['vitest output'],
  acceptanceResults: [{ criterionId: 'books-render', passed: true, evidence: 'vitest output' }],
  deviations: [],
  decisions: [],
  risks: [],
  agentArts: { traceId: 'trace-001' },
};

const validArtifact = {
  artifactId: 'T-FE-001-A1',
  taskId: 'T-FE-001',
  producerAgentId: 'development.frontend',
  level: 'team' as const,
  department: 'development',
  team: 'development.frontend',
  attempt: 1,
  contentHash: hash('artifact'),
  planHash: hash('plan'),
  recordHash: hash('record'),
  criteriaHash: hash('criteria-artifact'),
  planStampId: 'PS-T-FE-001-A1',
  planRef: 'plans/development/frontend/T-FE-001-A1-plan.md',
  recordRef: 'records/development/frontend/T-FE-001-A1-record.md',
  content: { route: '/books', status: 'ready' },
};

const baseStamp = {
  workflowId: 'WF-001',
  issuerKeyId: 'test-issuer',
  signature: 'hmac-sha256:' + '0'.repeat(64),
  reviewId: 'R-PLAN-T-FE-001-A1',
  taskId: 'T-FE-001',
  taskScope: 'task' as const,
  decision: 'PASS' as const,
  reviewScope: 'team' as const,
  targetId: 'PLAN-T-FE-001-A1',
  targetHash: hash('plan'),
  criteriaHash: hash('criteria-plan'),
  reviewerAgentId: 'review',
  producerAgentIds: ['development.frontend'],
  attempt: 1,
  criteriaPassed: true,
  status: 'issued' as const,
  issuedAt: '2026-11-25T10:00:00.000Z',
};

const validPlanStamp = {
  ...baseStamp,
  stampId: 'PS-T-FE-001-A1',
  stampType: 'PlanStamp' as const,
  targetType: 'plan' as const,
  planHash: hash('plan'),
};

const validArtifactStamp = {
  ...baseStamp,
  stampId: 'AS-T-FE-001-A1',
  stampType: 'ArtifactStamp' as const,
  targetType: 'artifact' as const,
  reviewId: 'R-ARTIFACT-T-FE-001-A1',
  targetId: 'T-FE-001-A1',
  targetHash: hash('artifact'),
  planHash: hash('plan'),
  recordHash: hash('record'),
  criteriaHash: hash('criteria-artifact'),
  planStampId: 'PS-T-FE-001-A1',
};

const validReview = {
  reviewId: 'R-PLAN-T-FE-001-A1',
  workflowId: 'WF-001',
  taskId: 'T-FE-001',
  stage: 'plan' as const,
  targetType: 'plan' as const,
  targetId: validPlan.planId,
  reviewerAgentId: 'review',
  producerAgentIds: ['development.frontend'],
  taskScope: 'task' as const,
  reviewScope: 'team' as const,
  result: 'PASS' as const,
  criteria: [{ criterionId: 'books-render', passed: true, evidence: 'write scope is minimal' }],
  criteriaHash: hash([{ criterionId: 'books-render', passed: true, evidence: 'write scope is minimal' }]),
  reason: 'Plan satisfies all criteria',
  attempt: 1,
  createdAt: '2026-11-25T10:00:00.000Z',
};

function withoutKey<T extends Record<string, unknown>>(value: T, key: string): Record<string, unknown> {
  const clone = structuredClone(value);
  delete clone[key];
  return clone;
}

describe('V2 construction plan and record contracts', () => {
  it('accepts a complete plan and a record that explicitly references that plan', () => {
    expect(ConstructionPlanSchema.parse(validPlan)).toMatchObject({
      planId: validPlan.planId,
      criteriaHash: validPlan.criteriaHash,
    });
    expect(ConstructionRecordSchema.parse(validRecord)).toMatchObject({
      recordId: validRecord.recordId,
      planId: validPlan.planId,
    });
  });

  it('does not allow a record to exist without a plan reference', () => {
    expect(() => ConstructionRecordSchema.parse(withoutKey(validRecord, 'planId'))).toThrow(
      /planId|plan/i,
    );
  });
});

describe('V2 artifact contracts', () => {
  it('requires every artifact to carry a content hash', () => {
    expect(ArtifactSchema.parse(validArtifact).contentHash).toBe(hash('artifact'));
    expect(() => ArtifactSchema.parse(withoutKey(validArtifact, 'contentHash'))).toThrow(
      /contentHash|hash/i,
    );
  });
});

describe('V2 review and stamp contracts', () => {
  it('enforces PASS and FAIL review semantics', () => {
    expect(ReviewDecisionV2Schema.parse(validReview).result).toBe('PASS');

    expect(() =>
      ReviewDecisionV2Schema.parse({
        ...validReview,
        result: 'FAIL',
        reason: 'Missing acceptance evidence',
      }),
    ).toThrow(/reworkOwner|rework/i);

    expect(
      ReviewDecisionV2Schema.parse({
        ...validReview,
        result: 'FAIL',
        reason: 'Missing acceptance evidence',
        reworkOwner: 'development.frontend',
        reworkInstruction: 'Add evidence for the empty state',
        blockedAfterAttempt: 3,
      }).blockedAfterAttempt,
    ).toBe(3);
  });

  it('keeps PlanStamp free of recordHash while requiring artifact plan and record hashes', () => {
    expect(PlanStampSchema.parse(validPlanStamp).stampType).toBe('PlanStamp');
    expect(ArtifactStampSchema.parse(validArtifactStamp).recordHash).toBe(hash('record'));

    expect(() =>
      ArtifactStampSchema.parse(withoutKey(validArtifactStamp, 'planHash')),
    ).toThrow(/planHash/i);
    expect(() =>
      ArtifactStampSchema.parse(withoutKey(validArtifactStamp, 'recordHash')),
    ).toThrow(/recordHash/i);
  });

  it('represents revoked stamps only when revocation evidence is provided', () => {
    expect(
      PlanStampSchema.parse({
        ...validPlanStamp,
        status: 'revoked',
        revokedAt: '2026-11-25T11:00:00.000Z',
        invalidatedReason: 'Plan content changed',
      }).status,
    ).toBe('revoked');

    expect(() =>
      PlanStampSchema.parse({
        ...validPlanStamp,
        status: 'revoked',
      }),
    ).toThrow(/revokedAt/i);
  });

  it('keeps integration stamps separate and requires an integration target', () => {
    const integrationStamp = IntegrationStampSchema.parse({
      ...baseStamp,
      stampId: 'IS-DEV-001',
      stampType: 'IntegrationStamp',
      targetType: 'department_integration',
      targetId: 'INT-DEV-001-A1',
      taskId: 'T-INT-DEV',
      taskScope: 'department_integration',
      reviewScope: 'department_integration',
      planHash: hash('integration-plan'),
      recordHash: hash('integration-record'),
      planStampId: 'IPS-INT-DEV-001',
      reviewId: 'R-INT-DEV-001',
      inputStampIds: ['AS-T-FE-001-A1'],
      sourceHashes: [hash('artifact')],
    });

    expect(integrationStamp.targetType).toBe('department_integration');
  });
});

describe('V2 integration records', () => {
  it('requires at least one input stamp for integration', () => {
    const integration = {
      integrationId: 'INT-DEV-001',
      planId: 'IPLAN-INT-DEV-001',
      planStampId: 'IPS-INT-DEV-001',
      workflowId: 'WF-001',
      taskId: 'T-INT-DEV',
      scope: 'department' as const,
      targetId: 'development',
      taskAttempt: 1,
      integrationAttempt: 1,
      integratorAgentId: 'integration',
      inputStamps: ['AS-T-FE-001-A1'],
      sourceHashes: [hash('artifact')],
      outputArtifactId: 'INT-DEV-001-A1',
      reviewStampId: 'IS-DEV-001',
      status: 'completed' as const,
      summary: 'Integrated frontend and backend artifacts',
      evidence: ['integration test output'],
      planHash: hash('integration-plan'),
      integrationHash: hash('integration-output'),
      criteriaHash: hash('integration-criteria'),
      contractIds: ['CONTRACT-BOOK-API-v1'],
      contractVersionHashes: [hash('CONTRACT-BOOK-API-v1@1')],
      createdAt: '2026-11-25T12:00:00.000Z',
    };

    expect(IntegrationRecordV2Schema.parse(integration).inputStamps).toEqual([
      'AS-T-FE-001-A1',
    ]);
    expect(() =>
      IntegrationRecordV2Schema.parse({
        ...integration,
        inputStamps: [],
      }),
    ).toThrow(/inputStamps/i);
  });
});
