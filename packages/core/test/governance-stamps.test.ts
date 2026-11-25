import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  IntegrationRecordV2,
  IntegrationStamp,
  PlanStamp,
} from '@agent-team/shared';
import { canonicalJson, sha256Hex as digest } from '../src/governance/canonical-json.js';
import { TEST_STAMP_ISSUER } from './support/v2-fixtures.js';

const hashValue = (value: unknown): string => `sha256:${digest(value)}`;
import {
  verifyArtifactStamp as verifyArtifactStampRaw,
  verifyIntegrationInputs as verifyIntegrationInputsRaw,
  verifyPlanStamp as verifyPlanStampRaw,
} from '../src/governance/stamps.js';
import type { IntegrationVerificationInputs } from '../src/governance/stamps.js';
const stampVerification = { verifySignature: (stamp: import('@agent-team/shared').Stamp) => TEST_STAMP_ISSUER.verifyStamp(stamp) };
function verifyPlanStamp(plan: ConstructionPlan, stamp: PlanStamp) {
  return verifyPlanStampRaw(plan, stamp, stampVerification);
}
function verifyArtifactStamp(artifact: Artifact, plan: ConstructionPlan, record: ConstructionRecord, stamp: ArtifactStamp, planStamp: PlanStamp) {
  return verifyArtifactStampRaw(artifact, plan, record, stamp, planStamp, stampVerification);
}
function verifyIntegrationInputs(inputs: IntegrationVerificationInputs) {
  return verifyIntegrationInputsRaw(inputs, stampVerification);
}

const reviewAgentId = 'review.team.development.frontend';
const producerAgentId = 'development.frontend';
const criteria = [
  { criterionId: 'books-render', description: 'Book list renders and has evidence' },
];
const criteriaHash = hashValue(criteria);

function makePlan(overrides: Partial<ConstructionPlan> = {}): ConstructionPlan {
  return {
    planId: 'PLAN-T-FE-001-A1',
    taskId: 'T-FE-001',
    workflowId: 'WF-001',
    level: 'team',
    department: 'development',
    team: 'development.frontend',
    agentId: producerAgentId,
    attempt: 1,
    goal: 'Implement the book list page',
    inputs: ['CONTRACT-BOOK-API-v1'],
    readScope: ['src/pages/books'],
    writeScope: ['src/pages/books'],
    dependencies: [],
    contracts: ['CONTRACT-BOOK-API-v1'],
    steps: [
      {
        stepId: 'S1',
        description: 'Implement the page',
        expectedFiles: ['BookList.tsx'],
      },
    ],
    expectedFiles: ['BookList.tsx'],
    acceptanceMap: { 'books-render': ['component test', 'screenshot'] },
    criteria,
    evidencePlan: ['test report', 'screenshot'],
    risks: ['empty state ambiguity'],
    criteriaHash,
    retryBudget: 2,
    ...overrides,
  };
}

function makeRecord(plan: ConstructionPlan, overrides: Partial<ConstructionRecord> = {}): ConstructionRecord {
  return {
    recordId: `REC-${plan.taskId}-A${plan.attempt}`,
    planId: plan.planId,
    taskId: plan.taskId,
    agentId: plan.agentId,
    attempt: plan.attempt,
    status: 'completed',
    summary: 'Implemented and verified the page',
    changedFiles: ['BookList.tsx'],
    commands: ['pnpm vitest run'],
    evidence: ['test output'],
    acceptanceResults: [{ criterionId: 'books-render', passed: true, evidence: 'vitest output' }],
    deviations: [],
    decisions: [],
    risks: [],
    ...overrides,
  };
}

function makePlanStamp(plan: ConstructionPlan, overrides: Partial<PlanStamp> = {}): PlanStamp {
  const planHash = hashValue(plan);
  return TEST_STAMP_ISSUER.signStamp({
    stampId: `PS-${plan.taskId}-A${plan.attempt}`,
    workflowId: plan.workflowId,
    stampType: 'PlanStamp',
    targetType: 'plan',
    targetId: plan.planId,
    targetHash: planHash,
    planHash,
    recordHash: null,
    criteriaHash: plan.criteriaHash,
    reviewId: `R-PLAN-${plan.taskId}-A${plan.attempt}`,
    taskId: plan.taskId,
    taskScope: 'task',
    decision: 'PASS',
    reviewScope: 'team',
    reviewerAgentId: reviewAgentId,
    producerAgentIds: [plan.agentId],
    attempt: plan.attempt,
    criteriaPassed: true,
    status: 'issued',
    issuedAt: '2026-11-25T10:00:00.000Z',
    revokedAt: null,
    invalidatedReason: null,
    ...overrides,
  }) as PlanStamp;
}

function makeArtifact(plan: ConstructionPlan, record: ConstructionRecord, overrides: Partial<Artifact> = {}): Artifact {
  const content = { route: '/books', status: 'ready' };
  return {
    artifactId: `ART-${plan.taskId}-A${plan.attempt}`,
    taskId: plan.taskId,
    producerAgentId: plan.agentId,
    level: plan.level,
    department: plan.department,
    team: plan.team,
    attempt: plan.attempt,
    contentHash: hashValue(content),
    planHash: hashValue(plan),
    recordHash: hashValue(record),
    criteriaHash: plan.criteriaHash,
    planStampId: `PS-${plan.taskId}-A${plan.attempt}`,
    planRef: `plans/${plan.taskId}-A${plan.attempt}.md`,
    recordRef: `records/${plan.taskId}-A${plan.attempt}.md`,
    content,
    ...overrides,
  };
}

function makeArtifactStamp(artifact: Artifact, overrides: Partial<ArtifactStamp> = {}): ArtifactStamp {
  return TEST_STAMP_ISSUER.signStamp({
    stampId: `AS-${artifact.taskId}-A${artifact.attempt}`,
    workflowId: 'WF-001',
    stampType: 'ArtifactStamp',
    targetType: 'artifact',
    targetId: artifact.artifactId,
    targetHash: artifact.contentHash,
    planHash: artifact.planHash,
    recordHash: artifact.recordHash,
    criteriaHash: artifact.criteriaHash,
    planStampId: artifact.planStampId,
    reviewId: `R-ARTIFACT-${artifact.taskId}-A${artifact.attempt}`,
    taskId: artifact.taskId,
    taskScope: 'task',
    decision: 'PASS',
    reviewScope: 'team',
    reviewerAgentId: reviewAgentId,
    producerAgentIds: [artifact.producerAgentId],
    attempt: artifact.attempt,
    criteriaPassed: true,
    status: 'issued',
    issuedAt: '2026-11-25T10:00:00.000Z',
    revokedAt: null,
    invalidatedReason: null,
    ...overrides,
  }) as ArtifactStamp;
}

function makeIntegration(
  artifactStamp: ArtifactStamp,
  artifact: Artifact,
) {
  const plan = makePlan();
  const record = makeRecord(plan);
  const sourcePlanStamp = makePlanStamp(plan);
  const integrationPlan = {
    planId: 'IPLAN-INT-DEV-A1',
    integrationId: 'INT-DEV-A1',
    taskId: 'T-INT-DEV',
    workflowId: 'WF-001',
    scope: 'department' as const,
    targetId: 'development',
    taskAttempt: 1,
    attempt: 1,
    agentId: 'integration',
    objective: 'Integrate the frontend artifact',
    inputStampIds: [artifactStamp.stampId],
    sourceHashes: [artifactStamp.targetHash],
    criteria: [{ criterionId: 'integration-complete', description: 'Integration is complete and consistent' }],
    criteriaHash: hashValue([{ criterionId: 'integration-complete', description: 'Integration is complete and consistent' }]),
    contractIds: ['CONTRACT-BOOK-API-v1'],
    contractVersionHashes: [hashValue('CONTRACT-BOOK-API-v1@1')],
    createdAt: '2026-11-25T11:30:00.000Z',
  };
  const planHash = hashValue(integrationPlan);
  const planStamp = TEST_STAMP_ISSUER.signStamp({
    stampId: 'IPS-INT-DEV-A1',
    workflowId: integrationPlan.workflowId,
    stampType: 'PlanStamp',
    targetType: 'plan',
    targetId: integrationPlan.planId,
    targetHash: planHash,
    planHash,
    recordHash: null,
    criteriaHash: integrationPlan.criteriaHash,
    reviewId: 'R-INT-PLAN-DEV-A1',
    taskId: integrationPlan.taskId,
    taskScope: 'department_integration',
    decision: 'PASS',
    reviewScope: 'department_integration',
    reviewerAgentId: 'review.integration.department.development.plan',
    producerAgentIds: ['integration'],
    attempt: 1,
    criteriaPassed: true,
    status: 'issued',
    issuedAt: '2026-11-25T11:35:00.000Z',
    revokedAt: null,
    invalidatedReason: null,
  }) as PlanStamp;
  const outputContent = { output: 'integrated development artifacts' };
  const integrationHash = hashValue(outputContent);
  const integration: IntegrationRecordV2 = {
    integrationId: integrationPlan.integrationId,
    planId: integrationPlan.planId,
    planStampId: planStamp.stampId,
    workflowId: 'WF-001',
    taskId: integrationPlan.taskId,
    scope: 'department',
    targetId: 'development',
    taskAttempt: 1,
    integrationAttempt: 1,
    integratorAgentId: 'integration',
    inputStamps: [artifactStamp.stampId],
    sourceHashes: [artifactStamp.targetHash],
    outputArtifactId: 'INT-DEV-A1',
    reviewStampId: 'IS-INT-DEV-A1',
    status: 'completed',
    summary: 'Integrated the frontend artifact',
    evidence: ['integration test output'],
    planHash,
    integrationHash,
    criteriaHash: integrationPlan.criteriaHash,
    contractIds: integrationPlan.contractIds,
    contractVersionHashes: integrationPlan.contractVersionHashes,
    createdAt: '2026-11-25T12:00:00.000Z',
  };
  const outputArtifact: Artifact = {
    artifactId: integration.outputArtifactId,
    taskId: integration.taskId,
    producerAgentId: integration.integratorAgentId,
    level: 'department',
    department: 'integration',
    team: null,
    attempt: integration.integrationAttempt,
    contentHash: integrationHash,
    planHash,
    recordHash: hashValue(integration),
    criteriaHash: integrationPlan.criteriaHash,
    planStampId: planStamp.stampId,
    planRef: 'integration/plan.json',
    recordRef: 'integration/record.json',
    content: outputContent,
  };
  const stamp = TEST_STAMP_ISSUER.signStamp({
    stampId: 'IS-INT-DEV-A1',
    workflowId: integration.workflowId,
    stampType: 'IntegrationStamp',
    targetType: 'department_integration',
    targetId: 'INT-DEV-A1',
    targetHash: integrationHash,
    planHash,
    recordHash: hashValue(integration),
    criteriaHash: integrationPlan.criteriaHash,
    planStampId: planStamp.stampId,
    inputStampIds: [artifactStamp.stampId],
    sourceHashes: [artifactStamp.targetHash],
    reviewId: 'R-INT-DEV-A1',
    taskId: integration.taskId,
    taskScope: 'department_integration',
    decision: 'PASS',
    reviewScope: 'department_integration',
    reviewerAgentId: 'review.integration.department.development.artifact',
    producerAgentIds: ['integration'],
    attempt: 1,
    criteriaPassed: true,
    status: 'issued',
    issuedAt: '2026-11-25T12:00:00.000Z',
    revokedAt: null,
    invalidatedReason: null,
  }) as IntegrationStamp;

  return {
    integration,
    plan: integrationPlan,
    planStamp,
    outputArtifact,
    stamp,
    inputStamps: [artifactStamp],
    sourceEvidence: [
      { stamp: artifactStamp, plan, record, artifact, planStamp: sourcePlanStamp },
    ],
  };
}
describe('canonical JSON hashing', () => {
  it('sorts object keys recursively while preserving array order', () => {
    const left = {
      z: 1,
      a: {
        c: true,
        b: [{ y: 2, x: 1 }],
      },
    };
    const right = {
      a: {
        b: [{ x: 1, y: 2 }],
        c: true,
      },
      z: 1,
    };

    expect(canonicalJson(left)).toBe('{"a":{"b":[{"x":1,"y":2}],"c":true},"z":1}');
    expect(canonicalJson(left)).toBe(canonicalJson(right));
    expect(hashValue(left)).toBe(hashValue(right));
    expect(digest(left)).toBe(
      createHash('sha256').update(canonicalJson(left), 'utf8').digest('hex'),
    );
    expect(canonicalJson({ b: 1, a: 2 })).not.toBe(canonicalJson({ a: 2, b: 3 }));
  });
});

describe('plan stamp verification', () => {
  it('accepts a current issued stamp bound to the plan and criteria', () => {
    const plan = makePlan();
    expect(verifyPlanStamp(plan, makePlanStamp(plan))).toEqual({
      valid: true,
      code: 'OK',
      reason: expect.any(String),
    });
  });

  it('rejects a plan whose canonical hash changed after stamping', () => {
    const plan = makePlan();
    const stamp = makePlanStamp(plan);
    const changedPlan = { ...plan, goal: 'Changed scope after review' };

    expect(verifyPlanStamp(changedPlan, stamp)).toMatchObject({
      valid: false,
      code: 'PLAN_HASH_MISMATCH',
    });
  });

  it('rejects attempt, reviewer and producer evidence mismatches', () => {
    const plan = makePlan();
    const stamp = makePlanStamp(plan);

    expect(verifyPlanStamp(plan, makePlanStamp(plan, { attempt: 2 }))).toMatchObject({
      valid: false,
      code: 'ATTEMPT_MISMATCH',
    });
    expect(() =>
      makePlanStamp(plan, { reviewerAgentId: producerAgentId }),
    ).toThrow(/reviewer|producer/i);
    expect(
      verifyPlanStamp(plan, makePlanStamp(plan, { producerAgentIds: ['other.producer'] })),
    ).toMatchObject({ valid: false, code: 'PRODUCER_MISMATCH' });
  });

  it('rejects revoked and invalidated stamps', () => {
    const plan = makePlan();
    const stamp = makePlanStamp(plan);

    expect(
      verifyPlanStamp(plan, {
        ...stamp,
        status: 'revoked',
        revokedAt: '2026-11-25T11:00:00.000Z',
      }),
    ).toMatchObject({ valid: false, code: 'STAMP_REVOKED' });
    expect(
      verifyPlanStamp(plan, {
        ...stamp,
        status: 'invalidated',
        invalidatedReason: 'Upstream contract changed',
      }),
    ).toMatchObject({ valid: false, code: 'STAMP_INVALIDATED' });
  });
});

describe('artifact stamp verification', () => {
  it('accepts a stamp only while plan, record, criteria and content hashes remain current', () => {
    const plan = makePlan();
    const record = makeRecord(plan);
    const artifact = makeArtifact(plan, record);

    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        makeArtifactStamp(artifact),
        makePlanStamp(plan),
      ),
    ).toMatchObject({
      valid: true,
      code: 'OK',
    });
  });

  it('invalidates the artifact stamp when artifact content changes without a new hash', () => {
    const plan = makePlan();
    const record = makeRecord(plan);
    const artifact = makeArtifact(plan, record);
    const stamp = makeArtifactStamp(artifact);
    const changedArtifact = {
      ...artifact,
      content: { route: '/books', status: 'tampered' },
    };

    expect(verifyArtifactStamp(changedArtifact, plan, record, stamp, makePlanStamp(plan))).toMatchObject({
      valid: false,
      code: 'ARTIFACT_HASH_MISMATCH',
    });
  });

  it('rejects changed plans and records, including missing evidence objects', () => {
    const plan = makePlan();
    const record = makeRecord(plan);
    const artifact = makeArtifact(plan, record);
    const stamp = makeArtifactStamp(artifact);

    expect(verifyArtifactStamp(artifact, { ...plan, goal: 'changed' }, record, stamp, makePlanStamp(plan))).toMatchObject({
      valid: false,
      code: 'PLAN_HASH_MISMATCH',
    });
    expect(verifyArtifactStamp(artifact, plan, { ...record, summary: 'changed' }, stamp, makePlanStamp(plan))).toMatchObject({
      valid: false,
      code: 'RECORD_HASH_MISMATCH',
    });
    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        makeArtifactStamp(artifact, { criteriaHash: hashValue({ different: true }) }),
        makePlanStamp(plan),
      ),
    ).toMatchObject({ valid: false, code: 'CRITERIA_HASH_MISMATCH' });
    expect(
      verifyArtifactStamp(
        artifact,
        undefined as unknown as ConstructionPlan,
        record,
        stamp,
        makePlanStamp(plan),
      ),
    ).toMatchObject({ valid: false, code: 'MISSING_PLAN' });
    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        undefined as unknown as ConstructionRecord,
        stamp,
        makePlanStamp(plan),
      ),
    ).toMatchObject({ valid: false, code: 'MISSING_RECORD' });
  });
});

describe('integration input verification', () => {
  it('validates every input stamp and the integration binding hashes', () => {
    const plan = makePlan();
    const record = makeRecord(plan);
    const artifact = makeArtifact(plan, record);
    const artifactStamp = makeArtifactStamp(artifact);
    const { integration, plan: integrationPlan, planStamp, outputArtifact, stamp, inputStamps, sourceEvidence } = makeIntegration(
      artifactStamp,
      artifact,
    );

    expect(
      verifyIntegrationInputs({ integration, plan: integrationPlan, outputArtifact, planStamp, stamp, inputStamps, sourceEvidence }),
    ).toMatchObject({ valid: true, code: 'OK' });
  });

  it('rejects missing, revoked and stale integration inputs and integration hashes', () => {
    const plan = makePlan();
    const record = makeRecord(plan);
    const artifact = makeArtifact(plan, record);
    const artifactStamp = makeArtifactStamp(artifact);
    const { integration, plan: integrationPlan, planStamp, outputArtifact, stamp, inputStamps, sourceEvidence } = makeIntegration(
      artifactStamp,
      artifact,
    );

    expect(
      verifyIntegrationInputs({ integration, plan: integrationPlan, outputArtifact, planStamp, stamp, inputStamps: [] }),
    ).toMatchObject({ valid: false, code: 'MISSING_INPUT_STAMPS' });
    expect(
      verifyIntegrationInputs({
        integration,
        plan: integrationPlan,
        outputArtifact,
        planStamp,
        stamp,
        inputStamps: [
          {
            ...artifactStamp,
            status: 'revoked',
            revokedAt: '2026-11-25T11:00:00.000Z',
          },
        ],
      }),
    ).toMatchObject({ valid: false, code: 'INPUT_STAMP_INVALID' });
    expect(
      verifyIntegrationInputs({
        integration: { ...integration, sourceHashes: [hashValue({ changed: true })] },
        plan: integrationPlan,
        outputArtifact,
        planStamp,
        stamp,
        inputStamps,
        sourceEvidence,
      }),
    ).toMatchObject({ valid: false, code: 'SOURCE_HASH_MISMATCH' });
    expect(
      verifyIntegrationInputs({
        integration,
        plan: integrationPlan,
        outputArtifact,
        planStamp,
        stamp: TEST_STAMP_ISSUER.signStamp({
          ...stamp,
          targetHash: hashValue({ changed: true }),
        }) as IntegrationStamp,
        inputStamps,
        sourceEvidence,
      }),
    ).toMatchObject({ valid: false, code: 'INTEGRATION_HASH_MISMATCH' });
  });
});
