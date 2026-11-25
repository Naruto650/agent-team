import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
} from '@agent-team/shared';
import { canonicalJson, sha256Hex } from '../src/governance/canonical-json.js';
import { verifyArtifactStamp } from '../src/governance/stamps.js';

const hash = (value: unknown): string => `sha256:${sha256Hex(value)}`;

function makeEvidence() {
  const criteriaHash = hash('criteria');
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
  const planStamp = {
    stampId: 'PS-T-FE-001-A1',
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
  };
  const artifactStamp: ArtifactStamp = {
    ...planStamp,
    stampId: 'AS-T-FE-001-A1',
    stampType: 'ArtifactStamp',
    targetType: 'artifact',
    targetId: artifact.artifactId,
    reviewId: 'R-ARTIFACT-T-FE-001-A1',
    reviewerAgentId: 'review.team.development.frontend.artifact',
    targetHash: artifact.contentHash,
    recordHash: hash(record),
    planStampId: planStamp.stampId,
  };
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
        { ...artifactStamp, planStampId: 'PS-OTHER' },
        planStamp,
      ),
    ).toMatchObject({ valid: false, code: 'MISSING_PLAN_EVIDENCE' });
    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        { ...artifactStamp, taskId: 'T-OTHER' },
        planStamp,
      ),
    ).toMatchObject({ valid: false, code: 'TASK_SCOPE_MISMATCH' });
    expect(
      verifyArtifactStamp(
        artifact,
        plan,
        record,
        artifactStamp,
        { ...planStamp, taskId: 'T-OTHER' },
      ),
    ).toMatchObject({ valid: false, code: 'TASK_SCOPE_MISMATCH' });
  });
});
