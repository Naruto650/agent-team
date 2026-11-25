import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  PlanStamp,
} from '@agent-team/shared';
import { canonicalJson, sha256Hex } from '../src/governance/canonical-json.js';
import { verifyArtifactStamp as verifyArtifactStampRaw } from '../src/governance/stamps.js';
import { TEST_STAMP_ISSUER } from './support/v2-fixtures.js';

const hash = (value: unknown): string => `sha256:${sha256Hex(value)}`;
const verifyArguments = { verifySignature: (stamp: import('@agent-team/shared').Stamp) => TEST_STAMP_ISSUER.verifyStamp(stamp) };
function verifyArtifactStamp(
  artifact: Artifact,
  plan: ConstructionPlan,
  record: ConstructionRecord,
  stamp: ArtifactStamp,
  planStamp: PlanStamp,
) {
  return verifyArtifactStampRaw(artifact, plan, record, stamp, planStamp, verifyArguments);
}

function makeEvidence() {
  const criteria = [{ criterionId: 'done', description: 'Implementation is complete' }];
  const criteriaHash = hash(criteria);
  const plan: ConstructionPlan = {
    planId: 'PLAN-T-FE-001-A1',
    taskId: 'T-FE-001',
    workflowId: 'WF-001',
    level: 'team',
    department: 'development',
    team: 'development.frontend',
    agentId: 'development.frontend',
    attempt: 1,
    goal: 'Implement',
    inputs: ['contract'],
    readScope: ['src'],
    writeScope: ['src'],
    dependencies: [],
    contracts: ['contract'],
    steps: [{ stepId: 'S1', description: 'Implement', expectedFiles: ['page.tsx'] }],
    expectedFiles: ['page.tsx'],
    acceptanceMap: { done: ['test'] },
    criteria,
    evidencePlan: ['test'],
    risks: [],
    criteriaHash,
    retryBudget: 2,
  };
  const record: ConstructionRecord = {
    recordId: 'REC-T-FE-001-A1',
    planId: plan.planId,
    taskId: plan.taskId,
    agentId: plan.agentId,
    attempt: plan.attempt,
    status: 'completed',
    summary: 'Implemented',
    changedFiles: ['page.tsx'],
    commands: ['pnpm test'],
    evidence: ['test output'],
    acceptanceResults: [{ criterionId: 'done', passed: true, evidence: 'test output' }],
    deviations: [],
    decisions: [],
    risks: [],
  };
  const content = { route: '/books', ready: true };
  const artifact: Artifact = {
    artifactId: 'ART-T-FE-001-A1',
    taskId: plan.taskId,
    producerAgentId: plan.agentId,
    level: plan.level,
    department: plan.department,
    team: plan.team,
    attempt: plan.attempt,
    contentHash: hash(content),
    planHash: hash(plan),
    recordHash: hash(record),
    criteriaHash,
    planStampId: 'PS-T-FE-001-A1',
    planRef: 'plans/page.md',
    recordRef: 'records/page.md',
    content,
  };
  const planStamp = TEST_STAMP_ISSUER.signStamp({
    stampId: 'PS-T-FE-001-A1',
    workflowId: plan.workflowId,
    stampType: 'PlanStamp' as const,
    targetType: 'plan' as const,
    targetId: plan.planId,
    targetHash: hash(plan),
    planHash: hash(plan),
    recordHash: null,
    criteriaHash,
    reviewId: 'R-PLAN-T-FE-001-A1',
    reviewerAgentId: 'review.team.development.frontend.plan',
    producerAgentIds: [plan.agentId],
    taskId: plan.taskId,
    taskScope: 'task' as const,
    decision: 'PASS' as const,
    reviewScope: 'team' as const,
    attempt: 1,
    criteriaPassed: true,
    status: 'issued' as const,
    issuedAt: '2026-11-25T10:00:00.000Z',
    revokedAt: null,
    invalidatedReason: null,
  }) as PlanStamp;
  const artifactStamp = TEST_STAMP_ISSUER.signStamp({
    ...planStamp,
    stampId: 'AS-T-FE-001-A1',
    stampType: 'ArtifactStamp',
    targetType: 'artifact',
    taskScope: 'task' as const,
    reviewScope: 'team' as const,
    targetId: artifact.artifactId,
    reviewId: 'R-ARTIFACT-T-FE-001-A1',
    reviewerAgentId: 'review.team.development.frontend.artifact',
    targetHash: artifact.contentHash,
    recordHash: hash(record),
    planStampId: planStamp.stampId,
  }) as ArtifactStamp;
  return { plan, record, artifact, planStamp, artifactStamp };
}

describe('canonical JSON strictness', () => {
  it('rejects non-finite numbers instead of serializing them as null', () => {
    expect(() => canonicalJson({ value: Number.NaN })).toThrow(/finite|number/i);
    expect(() => canonicalJson({ value: Number.POSITIVE_INFINITY })).toThrow(/finite|number/i);
    expect(() => canonicalJson({ value: Number.NEGATIVE_INFINITY })).toThrow(/finite|number/i);
  });

  it('rejects undefined, functions, symbols and sparse array holes', () => {
    expect(() => canonicalJson({ value: undefined })).toThrow(/undefined/i);
    expect(() => canonicalJson([undefined])).toThrow(/undefined/i);
    expect(() => canonicalJson({ value: () => 1 })).toThrow(/function/i);
    expect(() => canonicalJson({ value: Symbol('x') })).toThrow(/symbol/i);
    expect(() => canonicalJson(new Array(1))).toThrow(/undefined|sparse|hole/i);
  });

  it('rejects non-plain objects rather than silently producing {}', () => {
    expect(() => canonicalJson({ value: new Date('2026-11-25T00:00:00.000Z') })).toThrow(
      /plain|object/i,
    );
    expect(() => canonicalJson({ value: new Map([['a', 1]]) })).toThrow(/plain|object/i);
    expect(canonicalJson(Object.assign(Object.create(null), { a: 1 }))).toBe('{"a":1}');
  });

  it('does not collide undefined or non-finite values with null', () => {
    expect(() => sha256Hex({ value: undefined })).toThrow(/undefined/i);
    expect(() => sha256Hex({ value: Number.NaN })).toThrow(/finite|number/i);
  });
});

describe('artifact plan-stamp chaining', () => {
  it('does not validate an ArtifactStamp unless its PlanStamp is supplied and verified first', () => {
    const { plan, record, artifact, planStamp, artifactStamp } = makeEvidence();
    expect(verifyArtifactStamp(artifact, plan, record, artifactStamp, planStamp)).toMatchObject({
      valid: true,
    });

    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        artifactStamp,
        undefined as unknown as typeof planStamp,
      ),
    ).toMatchObject({ valid: false, code: 'MISSING_PLAN_EVIDENCE' });
  });

  it('requires taskId, attempt and planStampId to agree across plan, artifact and both stamps', () => {
    const { plan, record, artifact, planStamp, artifactStamp } = makeEvidence();

    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        TEST_STAMP_ISSUER.signStamp({
          ...artifactStamp,
          planStampId: 'PS-OTHER',
        } as ArtifactStamp) as ArtifactStamp,
        planStamp,
      ),
    ).toMatchObject({ valid: false, code: 'MISSING_PLAN_EVIDENCE' });
    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        TEST_STAMP_ISSUER.signStamp({ ...artifactStamp, taskId: 'T-OTHER' } as ArtifactStamp) as ArtifactStamp,
        planStamp,
      ),
    ).toMatchObject({ valid: false, code: 'TASK_SCOPE_MISMATCH' });
    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        artifactStamp,
        TEST_STAMP_ISSUER.signStamp({ ...planStamp, taskId: 'T-OTHER' } as PlanStamp) as PlanStamp,
      ),
    ).toMatchObject({ valid: false, code: 'TASK_SCOPE_MISMATCH' });
  });
});
