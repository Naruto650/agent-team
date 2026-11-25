import {
  BUSINESS_DEPARTMENT_IDS,
  OrganizationV2Schema,
} from '@agent-team/shared';
import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  IntegrationRecordV2,
  IntegrationStamp,
  OrganizationV2,
  PlanStamp,
  ReviewDecisionV2,
  Stamp,
} from '@agent-team/shared';
import {
  verifyArtifactStamp,
  verifyIntegrationInputs,
  verifyPlanStamp,
} from '../../governance/stamps.js';
import type { IntegrationSourceEvidence } from '../../governance/stamps.js';
import { activeProductionAgents } from './plan-validator.js';

export interface V2GateTaskSnapshot {
  taskId: string;
  agentId: string;
  attempt: number;
  state: string;
}

export interface V2GateUserAcceptance {
  accepted: boolean;
  evidence: string;
}

export interface V2GateSnapshot {
  organization: OrganizationV2;
  tasks?: readonly V2GateTaskSnapshot[];
  plans: readonly ConstructionPlan[];
  records: readonly ConstructionRecord[];
  artifacts: readonly Artifact[];
  stamps: readonly Stamp[];
  reviews: readonly ReviewDecisionV2[];
  integrations: readonly IntegrationRecordV2[];
  skippedDepartments?: readonly string[];
  finalReview?: ReviewDecisionV2;
  userAcceptance?: V2GateUserAcceptance;
}

export interface V2GateResult {
  canAdvance: boolean;
  reasons: string[];
  missing: string[];
}

function latestByAttempt<T>(items: readonly T[], attemptOf: (item: T) => number): T | undefined {
  return items.reduce<T | undefined>((latest, item) => {
    if (!latest || attemptOf(item) > attemptOf(latest)) {
      return item;
    }
    return latest;
  }, undefined);
}

function activeBusinessDepartments(organization: OrganizationV2) {
  return organization.departments.filter(
    (department) =>
      department.active &&
      (BUSINESS_DEPARTMENT_IDS as readonly string[]).includes(department.departmentId),
  );
}

function hasEvidence(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function reviewChecks(
  review: ReviewDecisionV2 | undefined,
  expected: {
    stage: ReviewDecisionV2['stage'];
    targetType: ReviewDecisionV2['targetType'];
    targetId: string;
    reviewerAgentId: string;
    producerAgentIds: readonly string[];
    attempt: number;
  },
): string | null {
  if (!review) {
    return 'review record is missing';
  }
  if (review.result !== 'PASS') {
    return `review result is ${review.result}`;
  }
  if (review.stage !== expected.stage || review.targetType !== expected.targetType) {
    return `review stage/target is ${review.stage}/${review.targetType}`;
  }
  if (review.targetId !== expected.targetId) {
    return `review target ${review.targetId} does not match ${expected.targetId}`;
  }
  if (review.reviewerAgentId !== expected.reviewerAgentId) {
    return `reviewer ${review.reviewerAgentId} does not match ${expected.reviewerAgentId}`;
  }
  if (review.producerAgentIds.includes(review.reviewerAgentId)) {
    return 'reviewer is also listed as a producer';
  }
  if (!expected.producerAgentIds.every((producer) => review.producerAgentIds.includes(producer))) {
    return 'review does not bind every expected producer';
  }
  if (review.attempt !== expected.attempt) {
    return `review attempt ${review.attempt} does not match ${expected.attempt}`;
  }
  if (review.criteria.length === 0 || review.criteria.some((criterion) => !criterion.passed || !hasEvidence(criterion.evidence))) {
    return 'not every review criterion passed with evidence';
  }
  return null;
}

function expectedIntegrationReview(
  review: ReviewDecisionV2 | undefined,
  integration: IntegrationRecordV2,
  stamp: IntegrationStamp | undefined,
): string | null {
  if (!stamp) {
    return 'integration stamp is missing';
  }
  return reviewChecks(review, {
    stage: 'integration',
    targetType:
      integration.scope === 'department'
        ? 'department_integration'
        : 'project_integration',
    targetId: stamp.targetId,
    reviewerAgentId: stamp.reviewerAgentId,
    producerAgentIds: [integration.integratorAgentId],
    attempt: integration.integrationAttempt,
  });
}

export function evaluateV2Gate(snapshot: V2GateSnapshot): V2GateResult {
  const missing = new Set<string>();
  const reasons = new Set<string>();
  const add = (key: string, reason: string): void => {
    missing.add(key);
    reasons.add(reason);
  };
  const addReason = (reason: string): void => {
    reasons.add(reason);
  };

  const parsedOrganization = OrganizationV2Schema.safeParse(snapshot.organization);
  if (!parsedOrganization.success) {
    for (const issue of parsedOrganization.error.issues) {
      add('organization', `organization is invalid: ${issue.message}`);
    }
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }

  const organization = parsedOrganization.data;
  const stampById = new Map(snapshot.stamps.map((stamp) => [stamp.stampId, stamp]));
  const reviewsById = new Map(snapshot.reviews.map((review) => [review.reviewId, review]));

  for (const task of snapshot.tasks ?? []) {
    if (task.state === 'blocked') {
      add(
        `blocked:${task.agentId}`,
        `task ${task.taskId} is blocked and requires commander review before advancing`,
      );
    }
  }

  for (const agent of activeProductionAgents(organization)) {
    const agentId = agent.agentId;
    const agentPlans = snapshot.plans.filter((plan) => plan.agentId === agentId);
    const plan = latestByAttempt(agentPlans, (candidate) => candidate.attempt);
    if (!plan) {
      add(`plan:${agentId}`, `active production agent has no plan: ${agentId}`);
      continue;
    }

    const planStamps = snapshot.stamps.filter(
      (stamp): stamp is PlanStamp =>
        stamp.stampType === 'PlanStamp' &&
        stamp.targetId === plan.planId &&
        stamp.attempt === plan.attempt,
    );
    const planStamp = latestByAttempt(planStamps, (candidate) => candidate.attempt);
    if (!planStamp) {
      add(`plan-stamp:${agentId}`, `missing valid plan stamp for ${agentId}`);
    } else {
      const verification = verifyPlanStamp(plan, planStamp);
      if (!verification.valid) {
        add(
          `plan-stamp:${agentId}`,
          `plan stamp for ${agentId} is invalid: ${verification.reason}`,
        );
      }
      const planReviewProblem = reviewChecks(reviewsById.get(planStamp.reviewId), {
        stage: 'plan',
        targetType: 'plan',
        targetId: plan.planId,
        reviewerAgentId: planStamp.reviewerAgentId,
        producerAgentIds: [agentId],
        attempt: plan.attempt,
      });
      if (planReviewProblem) {
        add(
          `plan-review:${agentId}`,
          `plan review for ${agentId} is invalid: ${planReviewProblem}`,
        );
      }
    }

    const matchingRecords = snapshot.records.filter(
      (record) =>
        record.planId === plan.planId &&
        record.taskId === plan.taskId &&
        record.agentId === agentId &&
        record.attempt === plan.attempt,
    );
    const record = latestByAttempt(matchingRecords, (candidate) => candidate.attempt);
    if (!record) {
      add(`record:${agentId}`, `missing construction record for ${agentId}`);
    } else {
      if (record.status !== 'completed') {
        add(`record:${agentId}`, `construction record for ${agentId} is ${record.status}`);
      }
      if (record.evidence.length === 0 || record.evidence.some((evidence) => !hasEvidence(evidence))) {
        add(`record-evidence:${agentId}`, `construction record for ${agentId} lacks evidence`);
      }
      for (const criterionId of Object.keys(plan.acceptanceMap)) {
        const acceptance = record.acceptanceResults.find(
          (candidate) => candidate.criterionId === criterionId,
        );
        if (!acceptance || !acceptance.passed || !hasEvidence(acceptance.evidence)) {
          add(
            `acceptance:${agentId}:${criterionId}`,
            `acceptance evidence is missing for ${agentId} criterion ${criterionId}`,
          );
        }
      }
    }

    const matchingArtifacts = snapshot.artifacts.filter(
      (artifact) =>
        artifact.taskId === plan.taskId &&
        artifact.producerAgentId === agentId &&
        artifact.attempt === plan.attempt,
    );
    const artifact = latestByAttempt(matchingArtifacts, (candidate) => candidate.attempt);
    if (!artifact) {
      add(`artifact:${agentId}`, `active production agent has no artifact: ${agentId}`);
      continue;
    }

    const artifactStamps = snapshot.stamps.filter(
      (stamp): stamp is ArtifactStamp =>
        stamp.stampType === 'ArtifactStamp' &&
        stamp.targetId === artifact.artifactId &&
        stamp.attempt === artifact.attempt,
    );
    const artifactStamp = latestByAttempt(artifactStamps, (candidate) => candidate.attempt);
    if (!artifactStamp) {
      add(`artifact-stamp:${agentId}`, `missing artifact stamp for ${agentId}`);
      continue;
    }

    if (record) {
      const verification = verifyArtifactStamp(artifact, plan, record, artifactStamp);
      if (!verification.valid) {
        add(
          `artifact-stamp:${agentId}`,
          `artifact stamp for ${agentId} is invalid: ${verification.reason}`,
        );
      }
    }
    const artifactReviewProblem = reviewChecks(reviewsById.get(artifactStamp.reviewId), {
      stage: 'artifact',
      targetType: 'artifact',
      targetId: artifact.artifactId,
      reviewerAgentId: artifactStamp.reviewerAgentId,
      producerAgentIds: [agentId],
      attempt: artifact.attempt,
    });
    if (artifactReviewProblem) {
      add(
        `artifact-review:${agentId}`,
        `artifact review for ${agentId} is invalid: ${artifactReviewProblem}`,
      );
    }
  }

  function validateIntegration(
    integration: IntegrationRecordV2 | undefined,
    prefix: string,
    description: string,
  ): IntegrationStamp | undefined {
    const stampKey = prefix.includes(':')
      ? prefix.replace(':', '-stamp:')
      : `${prefix}-stamp`;
    const reviewKey = prefix.includes(':')
      ? prefix.replace(':', '-review:')
      : `${prefix}-review`;
    if (!integration) {
      add(prefix, `missing ${description}`);
      return undefined;
    }
    if (integration.evidence.length === 0) {
      add(`${prefix}-evidence`, `${description} lacks integration evidence`);
    }

    const stamp = stampById.get(integration.reviewStampId);
    if (!stamp || stamp.stampType !== 'IntegrationStamp') {
      add(stampKey, `${description.replace(' for ', ' stamp for ')} is missing`);
      return undefined;
    }

    const inputStamps = integration.inputStamps
      .map((stampId) => stampById.get(stampId))
      .filter((candidate): candidate is Stamp => Boolean(candidate));
    if (inputStamps.length !== integration.inputStamps.length) {
      add(`${prefix}-inputs`, `${description} is missing one or more input stamps`);
    }

    const sourceEvidence: IntegrationSourceEvidence[] = [];
    for (const inputStamp of inputStamps) {
      if (inputStamp.stampType === 'ArtifactStamp') {
        const sourceArtifact = snapshot.artifacts.find(
          (artifact) =>
            artifact.artifactId === inputStamp.targetId &&
            artifact.attempt === inputStamp.attempt,
        );
        if (!sourceArtifact) {
          add(
            `${prefix}-source:${inputStamp.stampId}`,
            `${description} source artifact is missing: ${inputStamp.stampId}`,
          );
          continue;
        }
        const sourcePlan = snapshot.plans.find(
          (plan) =>
            plan.taskId === sourceArtifact.taskId &&
            plan.agentId === sourceArtifact.producerAgentId &&
            plan.attempt === sourceArtifact.attempt,
        );
        const sourceRecord = snapshot.records.find(
          (record) =>
            record.planId === sourcePlan?.planId &&
            record.taskId === sourceArtifact.taskId &&
            record.agentId === sourceArtifact.producerAgentId &&
            record.attempt === sourceArtifact.attempt,
        );
        if (!sourcePlan || !sourceRecord) {
          add(
            `${prefix}-source:${inputStamp.stampId}`,
            `${description} source plan/record evidence is missing: ${inputStamp.stampId}`,
          );
          continue;
        }
        sourceEvidence.push({
          stamp: inputStamp,
          artifact: sourceArtifact,
          plan: sourcePlan,
          record: sourceRecord,
        });
      } else if (inputStamp.stampType === 'PlanStamp') {
        const sourcePlan = snapshot.plans.find(
          (plan) => plan.planId === inputStamp.targetId,
        );
        if (!sourcePlan) {
          add(
            `${prefix}-source:${inputStamp.stampId}`,
            `${description} source plan evidence is missing: ${inputStamp.stampId}`,
          );
        } else {
          sourceEvidence.push({ stamp: inputStamp, plan: sourcePlan });
        }
      }
    }

    const verification = verifyIntegrationInputs({
      integration,
      stamp,
      inputStamps,
      sourceEvidence,
    });
    if (!verification.valid) {
      add(
        stampKey,
        `${description} stamp is invalid: ${verification.reason}`,
      );
    }

    const review = reviewsById.get(stamp.reviewId);
    const reviewProblem = expectedIntegrationReview(review, integration, stamp);
    if (reviewProblem) {
      add(reviewKey, `${description} review is invalid: ${reviewProblem}`);
    }

    return stamp;
  }

  const activeDepartments = activeBusinessDepartments(organization);
  const activeDepartmentIds = new Set(
    activeDepartments.map((department) => department.departmentId),
  );
  for (const department of organization.departments) {
    if (
      (BUSINESS_DEPARTMENT_IDS as readonly string[]).includes(department.departmentId) &&
      !department.active
    ) {
      if (!snapshot.skippedDepartments?.includes(department.departmentId)) {
        add(
          `skipped-department:${department.departmentId}`,
          `inactive department must be explicitly skipped: ${department.departmentId}`,
        );
      }
    }
    if (
      department.active &&
      snapshot.skippedDepartments?.includes(department.departmentId) &&
      (BUSINESS_DEPARTMENT_IDS as readonly string[]).includes(department.departmentId)
    ) {
      add(
        `active-department:${department.departmentId}`,
        `active department cannot be marked skipped: ${department.departmentId}`,
      );
    }
  }

  for (const departmentId of activeDepartmentIds) {
    const matchingIntegrations = snapshot.integrations.filter(
      (integration) => integration.scope === 'department' && integration.targetId === departmentId,
    );
    const integration = latestByAttempt(
      matchingIntegrations,
      (candidate) => candidate.integrationAttempt,
    );
    validateIntegration(
      integration,
      `department-integration:${departmentId}`,
      `department integration for ${departmentId}`,
    );
  }

  const projectIntegrations = snapshot.integrations.filter(
    (integration) => integration.scope === 'project' && integration.targetId === 'project',
  );
  const projectIntegration = latestByAttempt(
    projectIntegrations,
    (candidate) => candidate.integrationAttempt,
  );
  const projectStamp = validateIntegration(
    projectIntegration,
    'project-integration',
    'project integration',
  );

  if (missing.has('project-integration-review')) {
    add('final-review', 'final review cannot pass without a valid project integration review');
  }
  const finalReviewProblem = projectStamp && !missing.has('project-integration-review')
    ? reviewChecks(snapshot.finalReview, {
        stage: 'integration',
        targetType: 'project_integration',
        targetId: projectStamp.targetId,
        reviewerAgentId: organization.commanderAgentId,
        producerAgentIds: projectIntegration ? [projectIntegration.integratorAgentId] : [],
        attempt: projectIntegration?.integrationAttempt ?? 1,
      })
    : 'project integration stamp is unavailable';
  if (finalReviewProblem) {
    add('final-review', `final review is invalid: ${finalReviewProblem}`);
  }

  if (snapshot.userAcceptance && !snapshot.userAcceptance.accepted) {
    add('user-acceptance', 'user acceptance is required before the project can finish');
  }
  if (
    snapshot.userAcceptance &&
    snapshot.userAcceptance.accepted &&
    !hasEvidence(snapshot.userAcceptance.evidence)
  ) {
    add('user-acceptance', 'user acceptance requires evidence');
  }

  return {
    canAdvance: missing.size === 0,
    reasons: [...reasons],
    missing: [...missing],
  };
}




