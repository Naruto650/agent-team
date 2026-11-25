import { describe, expect, it } from 'vitest';
import { evaluateV2Gate as evaluateV2GateRaw } from '../src/workflow/v2/gates.js';
import { makeCompleteGateSnapshot, TEST_GATE_OPTIONS } from './support/v2-fixtures.js';

function evaluateV2Gate(snapshot: Parameters<typeof evaluateV2GateRaw>[0]) {
  return evaluateV2GateRaw(snapshot, TEST_GATE_OPTIONS);
}

describe('evaluateV2Gate', () => {
  it('can advance only when every active agent and all four department integrations and the project integration are fully stamped', () => {
    const snapshot = makeCompleteGateSnapshot();
    const result = evaluateV2Gate(snapshot);

    expect(snapshot.integrations.filter((integration) => integration.scope === 'department')).toHaveLength(4);
    expect(result).toEqual({ canAdvance: true, reasons: [], missing: [] });
  });

  it('reports missing plan stamps for every active production agent', () => {
    const snapshot = makeCompleteGateSnapshot();
    snapshot.stamps = snapshot.stamps.filter(
      (stamp) =>
        !(stamp.stampType === 'PlanStamp' && stamp.targetId === 'PLAN-development.frontend-A1'),
    );

    const result = evaluateV2Gate(snapshot);

    expect(result.canAdvance).toBe(false);
    expect(result.missing).toContain('plan-stamp:development.frontend');
    expect(result.reasons.join('\n')).toMatch(/plan stamp.*development\.frontend/i);
  });

  it('reports missing team artifact stamps and stale artifact content hashes', () => {
    const missing = makeCompleteGateSnapshot();
    missing.stamps = missing.stamps.filter(
      (stamp) =>
        !(stamp.stampType === 'ArtifactStamp' && stamp.targetId === 'ART-development.backend-A1'),
    );
    expect(evaluateV2Gate(missing).missing).toContain('artifact-stamp:development.backend');

    const stale = makeCompleteGateSnapshot();
    const artifact = stale.artifacts.find(
      (candidate) => candidate.producerAgentId === 'development.frontend',
    );
    if (!artifact) throw new Error('fixture artifact missing');
    artifact.content = { agentId: 'development.frontend', output: 'tampered' };
    const result = evaluateV2Gate(stale);
    expect(result.canAdvance).toBe(false);
    expect(result.reasons.join('\n')).toMatch(/artifact.*hash|content changed/i);
  });

  it('rejects blocked task state without treating it as a normal review failure', () => {
    const snapshot = makeCompleteGateSnapshot();
    const task = snapshot.tasks.find((candidate) => candidate.agentId === 'development.frontend');
    if (!task) throw new Error('fixture task missing');
    task.state = 'blocked';

    const result = evaluateV2Gate(snapshot);

    expect(result.canAdvance).toBe(false);
    expect(result.missing).toContain('blocked:development.frontend');
    expect(result.reasons.join('\n')).toMatch(/blocked.*commander/i);
  });

  it('requires current plan, record and acceptance evidence for every active agent', () => {
    const missingRecord = makeCompleteGateSnapshot();
    missingRecord.records = missingRecord.records.filter(
      (record) => record.agentId !== 'quality.security',
    );
    expect(evaluateV2Gate(missingRecord).missing).toContain('record:quality.security');

    const missingAcceptance = makeCompleteGateSnapshot();
    const record = missingAcceptance.records.find(
      (candidate) => candidate.agentId === 'maintenance.operations',
    );
    if (!record) throw new Error('fixture record missing');
    record.acceptanceResults = [];
    const result = evaluateV2Gate(missingAcceptance);
    expect(result.canAdvance).toBe(false);
    expect(result.missing).toContain('acceptance:maintenance.operations:deliverable');
    expect(result.reasons.join('\n')).toMatch(/acceptance.*evidence/i);
  });

  it('requires each active business department integration stamp and review', () => {
    const snapshot = makeCompleteGateSnapshot();
    const qualityIntegration = snapshot.integrations.find(
      (integration) => integration.scope === 'department' && integration.targetId === 'quality',
    );
    if (!qualityIntegration) throw new Error('fixture quality integration missing');
    snapshot.stamps = snapshot.stamps.filter(
      (stamp) => stamp.stampId !== qualityIntegration.reviewStampId,
    );

    const result = evaluateV2Gate(snapshot);

    expect(result.canAdvance).toBe(false);
    expect(result.missing).toContain('department-integration-stamp:quality');
    expect(result.reasons.join('\n')).toMatch(/department integration stamp.*quality/i);
  });

  it('requires department integration PASS reviews, project integration review and commander final review', () => {
    const missingDepartmentReview = makeCompleteGateSnapshot();
    missingDepartmentReview.reviews = missingDepartmentReview.reviews.filter(
      (review) =>
        !(review.targetType === 'department_integration' && review.targetId.includes('beautification')),
    );
    expect(evaluateV2Gate(missingDepartmentReview).missing).toContain(
      'department-integration-review:beautification',
    );

    const missingProjectReview = makeCompleteGateSnapshot();
    missingProjectReview.reviews = missingProjectReview.reviews.filter(
      (review) => review.targetType !== 'project_integration',
    );
    const result = evaluateV2Gate(missingProjectReview);
    expect(result.canAdvance).toBe(false);
    expect(result.missing).toEqual(
      expect.arrayContaining(['project-integration-review', 'final-review']),
    );
  });

  it('invalidates downstream integration checks when a source artifact stamp is stale', () => {
    const snapshot = makeCompleteGateSnapshot();
    const sourceArtifact = snapshot.artifacts.find(
      (artifact) => artifact.producerAgentId === 'beautification.ui',
    );
    if (!sourceArtifact) throw new Error('fixture source artifact missing');
    sourceArtifact.content = { agentId: 'beautification.ui', output: 'changed after integration' };

    const result = evaluateV2Gate(snapshot);

    expect(result.canAdvance).toBe(false);
    expect(result.reasons.join('\n')).toMatch(/source|artifact.*hash|invalid/i);
  });
});
