import { describe, expect, it } from 'vitest';
import type { ArtifactStamp, IntegrationStamp, PlanStamp, Stamp } from '@agent-team/shared';
import { sha256Hex } from '../src/governance/canonical-json.js';
import { evaluateV2Gate as evaluateV2GateRaw } from '../src/workflow/v2/gates.js';
import { makeCompleteGateSnapshot, TEST_GATE_OPTIONS } from './support/v2-fixtures.js';

function evaluateV2Gate(snapshot: Parameters<typeof evaluateV2GateRaw>[0]) {
  return evaluateV2GateRaw(snapshot, TEST_GATE_OPTIONS);
}

function planStampFor(snapshot: ReturnType<typeof makeCompleteGateSnapshot>, agentId: string): PlanStamp {
  const stamp = snapshot.stamps.find(
    (candidate): candidate is PlanStamp =>
      candidate.stampType === 'PlanStamp' && candidate.targetId === `PLAN-${agentId}-A1`,
  );
  if (!stamp) throw new Error(`plan stamp missing for ${agentId}`);
  return stamp;
}

function artifactStampFor(snapshot: ReturnType<typeof makeCompleteGateSnapshot>, agentId: string): ArtifactStamp {
  const stamp = snapshot.stamps.find(
    (candidate): candidate is ArtifactStamp =>
      candidate.stampType === 'ArtifactStamp' && candidate.targetId === `ART-${agentId}-A1`,
  );
  if (!stamp) throw new Error(`artifact stamp missing for ${agentId}`);
  return stamp;
}

function departmentIntegration(
  snapshot: ReturnType<typeof makeCompleteGateSnapshot>,
  departmentId: string,
) {
  const integration = snapshot.integrations.find(
    (candidate) => candidate.scope === 'department' && candidate.targetId === departmentId,
  );
  if (!integration) throw new Error(`department integration missing for ${departmentId}`);
  const stamp = snapshot.stamps.find(
    (candidate): candidate is IntegrationStamp =>
      candidate.stampType === 'IntegrationStamp' && candidate.stampId === integration.reviewStampId,
  );
  if (!stamp) throw new Error(`department integration stamp missing for ${departmentId}`);
  return { integration, stamp };
}

describe('V2 gate adversarial mutations', () => {
  it('rejects a snapshot with no user acceptance object', () => {
    const snapshot = makeCompleteGateSnapshot();
    delete (snapshot as Partial<typeof snapshot>).userAcceptance;
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });

  it('rejects every task and project exception state', () => {
    for (const exceptionState of ['waiting_for_user', 'escalated', 'failed_transport'] as const) {
      const taskSnapshot = makeCompleteGateSnapshot() as ReturnType<typeof makeCompleteGateSnapshot> & {
        tasks: Array<{ exceptionState?: string }>;
      };
      taskSnapshot.tasks[0]!.exceptionState = exceptionState;
      expect(evaluateV2Gate(taskSnapshot as never).canAdvance).toBe(false);

      const projectSnapshot = makeCompleteGateSnapshot() as ReturnType<typeof makeCompleteGateSnapshot> & {
        projectExceptionState?: string;
      };
      projectSnapshot.projectExceptionState = exceptionState;
      expect(evaluateV2Gate(projectSnapshot as never).canAdvance).toBe(false);
    }
  });

  it('rejects implicit team skips and active teams marked skipped', () => {
    const missingSkip = makeCompleteGateSnapshot() as ReturnType<typeof makeCompleteGateSnapshot> & {
      skippedTeams?: string[];
    };
    missingSkip.skippedTeams = [];
    const development = missingSkip.organization.departments.find(
      (department) => department.departmentId === 'development',
    );
    const team = development?.teams.find((candidate) => candidate.teamId === 'development.database');
    if (!team) throw new Error('development team missing');
    team.active = false;
    expect(evaluateV2Gate(missingSkip as never).canAdvance).toBe(false);

    const activeSkip = makeCompleteGateSnapshot() as ReturnType<typeof makeCompleteGateSnapshot> & {
      skippedTeams?: string[];
    };
    activeSkip.skippedTeams = ['development.frontend'];
    expect(evaluateV2Gate(activeSkip as never).canAdvance).toBe(false);
  });

  it('does not trust a stamp reviewer that self-certifies against its own review', () => {
    const snapshot = makeCompleteGateSnapshot();
    const planStamp = planStampFor(snapshot, 'development.frontend');
    const artifactStamp = artifactStampFor(snapshot, 'development.frontend');
    const forgedPlanReview = snapshot.reviews.find((review) => review.reviewId === planStamp.reviewId);
    const forgedArtifactReview = snapshot.reviews.find(
      (review) => review.reviewId === artifactStamp.reviewId,
    );
    if (!forgedPlanReview || !forgedArtifactReview) throw new Error('fixture review missing');

    forgedPlanReview.reviewerAgentId = 'review.attacker.plan';
    forgedArtifactReview.reviewerAgentId = 'review.attacker.artifact';
    snapshot.stamps = snapshot.stamps.map((stamp) =>
      stamp.stampId === planStamp.stampId
        ? { ...stamp, reviewerAgentId: 'review.attacker.plan' }
        : stamp.stampId === artifactStamp.stampId
          ? { ...stamp, reviewerAgentId: 'review.attacker.artifact' }
          : stamp,
    );

    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });

  it('rejects missing integration plan and actual output artifact evidence', () => {
    const missingPlan = makeCompleteGateSnapshot() as ReturnType<typeof makeCompleteGateSnapshot> & {
      integrationPlans?: unknown[];
    };
    missingPlan.integrationPlans = [];
    expect(evaluateV2Gate(missingPlan as never).canAdvance).toBe(false);

    const noOutput = makeCompleteGateSnapshot();
    noOutput.artifacts = noOutput.artifacts.filter(
      (artifact) => !artifact.artifactId.startsWith('INT-'),
    );
    expect(evaluateV2Gate(noOutput).canAdvance).toBe(false);
  });

  it('rejects a forged integration hash that matches only stamp strings', () => {
    const snapshot = makeCompleteGateSnapshot();
    const { integration, stamp } = departmentIntegration(snapshot, 'development');
    const forged = sha256Hex({ forged: true });
    integration.integrationHash = forged;
    stamp.targetHash = forged;
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });

  it('rejects missing and extra department input stamps even when record and stamp agree', () => {
    const missing = makeCompleteGateSnapshot();
    const missingPair = departmentIntegration(missing, 'development');
    const removedId = missingPair.integration.inputStamps[0]!;
    missingPair.integration.inputStamps = missingPair.integration.inputStamps.slice(1);
    missingPair.integration.sourceHashes = missingPair.integration.sourceHashes!.slice(1);
    missingPair.stamp.inputStampIds = missingPair.stamp.inputStampIds!.filter(
      (stampId) => stampId !== removedId,
    );
    missingPair.stamp.sourceHashes = missingPair.stamp.sourceHashes!.slice(1);
    expect(evaluateV2Gate(missing).canAdvance).toBe(false);

    const extra = makeCompleteGateSnapshot();
    const extraPair = departmentIntegration(extra, 'development');
    const foreignStamp = artifactStampFor(extra, 'beautification.ui');
    extraPair.integration.inputStamps.push(foreignStamp.stampId);
    extraPair.integration.sourceHashes!.push(foreignStamp.targetHash);
    extraPair.stamp.inputStampIds!.push(foreignStamp.stampId);
    extraPair.stamp.sourceHashes!.push(foreignStamp.targetHash);
    expect(evaluateV2Gate(extra).canAdvance).toBe(false);
  });

  it('rejects duplicate stamp ids and same-attempt multi-version ambiguity', () => {
    const duplicateId = makeCompleteGateSnapshot();
    const stamp = planStampFor(duplicateId, 'development.frontend');
    duplicateId.stamps.push({ ...stamp } as Stamp);
    expect(evaluateV2Gate(duplicateId).canAdvance).toBe(false);

    const ambiguousAttempt = makeCompleteGateSnapshot();
    const ambiguous = planStampFor(ambiguousAttempt, 'development.frontend');
    ambiguousAttempt.stamps.push({
      ...ambiguous,
      stampId: 'PS-development.frontend-AMBIGUOUS',
      reviewId: 'R-AMBIGUOUS',
    } as Stamp);
    expect(evaluateV2Gate(ambiguousAttempt).canAdvance).toBe(false);

    const duplicateReview = makeCompleteGateSnapshot();
    duplicateReview.reviews.push({ ...duplicateReview.reviews[0]! });
    expect(evaluateV2Gate(duplicateReview).canAdvance).toBe(false);

    const duplicateIntegration = makeCompleteGateSnapshot();
    duplicateIntegration.integrations.push({ ...duplicateIntegration.integrations[0]! });
    expect(evaluateV2Gate(duplicateIntegration).canAdvance).toBe(false);

    const ambiguousIntegration = makeCompleteGateSnapshot();
    const firstIntegration = ambiguousIntegration.integrations[0]!;
    ambiguousIntegration.integrations.push({
      ...firstIntegration,
      integrationId: 'INT-AMBIGUOUS',
    });
    expect(evaluateV2Gate(ambiguousIntegration).canAdvance).toBe(false);
  });
});

describe('V2 integration evidence graph mutations', () => {
  it('rejects self-consistent forged integration reviewers outside the validated arrangements', () => {
    const snapshot = makeCompleteGateSnapshot();
    const integration = snapshot.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === 'development',
    );
    if (!integration) throw new Error('integration missing');
    const planStamp = snapshot.stamps.find(
      (stamp): stamp is PlanStamp => stamp.stampId === integration.planStampId,
    );
    const integrationStamp = snapshot.stamps.find(
      (stamp): stamp is IntegrationStamp => stamp.stampId === integration.reviewStampId,
    );
    if (!planStamp || !integrationStamp) throw new Error('integration stamps missing');
    const planReview = snapshot.reviews.find((review) => review.reviewId === planStamp.reviewId);
    const artifactReview = snapshot.reviews.find(
      (review) => review.reviewId === integrationStamp.reviewId,
    );
    if (!planReview || !artifactReview) throw new Error('integration reviews missing');

    planReview.reviewerAgentId = 'review.attacker.integration.plan';
    artifactReview.reviewerAgentId = 'review.attacker.integration.artifact';
    snapshot.stamps = snapshot.stamps.map((stamp) =>
      stamp.stampId === planStamp.stampId
        ? { ...stamp, reviewerAgentId: 'review.attacker.integration.plan' }
        : stamp.stampId === integrationStamp.stampId
          ? { ...stamp, reviewerAgentId: 'review.attacker.integration.artifact' }
          : stamp,
    );

    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });

  it('requires the integration PlanStamp and its plan review', () => {
    const missingStamp = makeCompleteGateSnapshot();
    const integration = missingStamp.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === 'development',
    );
    if (!integration) throw new Error('integration missing');
    missingStamp.stamps = missingStamp.stamps.filter(
      (stamp) => stamp.stampId !== integration.planStampId,
    );
    expect(evaluateV2Gate(missingStamp).canAdvance).toBe(false);

    const missingReview = makeCompleteGateSnapshot();
    const integrationWithReview = missingReview.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === 'development',
    );
    if (!integrationWithReview) throw new Error('integration missing');
    missingReview.reviews = missingReview.reviews.filter(
      (review) => review.targetId !== integrationWithReview.planId,
    );
    expect(evaluateV2Gate(missingReview).canAdvance).toBe(false);
  });
});

describe('V2 project source-set mutations', () => {
  const projectOf = (snapshot: ReturnType<typeof makeCompleteGateSnapshot>) => {
    const integration = snapshot.integrations.find(
      (candidate) => candidate.scope === 'project' && candidate.targetId === 'project',
    );
    if (!integration) throw new Error('project integration missing');
    const stamp = snapshot.stamps.find(
      (candidate): candidate is IntegrationStamp => candidate.stampId === integration.reviewStampId,
    );
    if (!stamp) throw new Error('project integration stamp missing');
    return { integration, stamp };
  };

  it('rejects missing, extra and duplicate project source stamps', () => {
    const missing = makeCompleteGateSnapshot();
    const missingPair = projectOf(missing);
    missingPair.integration.inputStamps = missingPair.integration.inputStamps.slice(1);
    missingPair.integration.sourceHashes = missingPair.integration.sourceHashes.slice(1);
    missingPair.stamp.inputStampIds = missingPair.stamp.inputStampIds!.slice(1);
    missingPair.stamp.sourceHashes = missingPair.stamp.sourceHashes!.slice(1);
    expect(evaluateV2Gate(missing).canAdvance).toBe(false);

    const extra = makeCompleteGateSnapshot();
    const extraPair = projectOf(extra);
    const foreign = artifactStampFor(extra, 'development.frontend');
    extraPair.integration.inputStamps.push(foreign.stampId);
    extraPair.integration.sourceHashes.push(foreign.targetHash);
    extraPair.stamp.inputStampIds!.push(foreign.stampId);
    extraPair.stamp.sourceHashes!.push(foreign.targetHash);
    expect(evaluateV2Gate(extra).canAdvance).toBe(false);

    const duplicate = makeCompleteGateSnapshot();
    const duplicatePair = projectOf(duplicate);
    duplicatePair.integration.inputStamps.push(duplicatePair.integration.inputStamps[0]!);
    duplicatePair.integration.sourceHashes.push(duplicatePair.integration.sourceHashes[0]!);
    duplicatePair.stamp.inputStampIds!.push(duplicatePair.stamp.inputStampIds![0]!);
    duplicatePair.stamp.sourceHashes!.push(duplicatePair.stamp.sourceHashes![0]!);
    expect(evaluateV2Gate(duplicate).canAdvance).toBe(false);
  });

  it('rejects source hash order that does not follow the input stamp order', () => {
    const snapshot = makeCompleteGateSnapshot();
    const pair = departmentIntegration(snapshot, 'development');
    pair.stamp.sourceHashes = [...pair.stamp.sourceHashes!].reverse();
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });
});

describe('V2 final review schema hardening', () => {
  it('safe-parses the final review instead of trusting a typed caller payload', () => {
    const snapshot = makeCompleteGateSnapshot();
    (snapshot.finalReview as unknown as Record<string, unknown>).taskScope = undefined;
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });
});
