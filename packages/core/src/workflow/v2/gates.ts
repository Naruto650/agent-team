import {
  ArtifactSchema,
  BUSINESS_DEPARTMENT_IDS,
  ConstructionPlanSchema,
  ConstructionRecordSchema,
  GateReceiptSchema,
  IntegrationPlanSchema,
  IntegrationRecordV2Schema,
  OrganizationV2Schema,
  ProjectStateTokenSchema,
  ReviewDecisionV2Schema,
  StampSchema,
  TaskStateTokenSchema,
  UserAcceptanceRecordSchema,
} from '@agent-team/shared';
import { z } from 'zod';
import type {
  AgentIdentity,
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  GateReceipt,
  IntegrationPlan,
  IntegrationRecordV2,
  IntegrationStamp,
  OrganizationV2,
  PlanStamp,
  ProjectStateToken,
  ReviewDecisionV2,
  ReviewScope,
  Stamp,
  TaskStateToken,
  UserAcceptanceRecord,
} from '@agent-team/shared';
import {
  verifyArtifactStamp,
  verifyIntegrationInputs,
  verifyPlanStamp,
} from '../../governance/stamps.js';
import type { IntegrationSourceEvidence } from '../../governance/stamps.js';
import { canonicalJson, sha256Hex } from '../../governance/canonical-json.js';
import { isTrustedEvidenceVerifier } from '../../governance/review-authority.js';
import { activeProductionAgents, validateV2Plan } from './plan-validator.js';
import type {
  AgentReviewArrangementV2,
  IntegrationArrangementV2,
  V2GovernancePlan,
} from './plan-validator.js';
import {
  PROJECT_STATES_V2,
  TASK_STATES_V2,
  TASK_INTERRUPTION_STATES_V2,
} from './state-machine.js';
import type { ProjectStateV2 } from './state-machine.js';

const TASK_STATE_ENUM = z.enum(TASK_STATES_V2);
const TASK_SCOPE_ENUM = z.enum(['task', 'department_integration', 'project_integration']);
const PROJECT_STATE_ENUM = z.enum(PROJECT_STATES_V2);

const GateTaskSchema = z
  .object({
    taskId: z.string().trim().min(1),
    workflowId: z.string().trim().min(1),
    agentId: z.string().trim().min(1),
    scope: TASK_SCOPE_ENUM,
    attempt: z.number().int().min(1),
    integrationAttempt: z.number().int().min(1).optional(),
    state: TASK_STATE_ENUM,
    exceptionState: z.enum(TASK_INTERRUPTION_STATES_V2).optional(),
  })
  .strict();

const GateGovernanceTaskSchema = z
  .object({
    taskId: z.string().trim().min(1),
    ownerAgentId: z.string().trim().min(1),
    departmentId: z.string().trim().min(1).nullable(),
    teamId: z.string().trim().min(1).nullable(),
    active: z.boolean(),
  })
  .strict();

const GateReviewArrangementSchema = z
  .object({
    productionAgentId: z.string().trim().min(1),
    planReviewerAgentId: z.string().trim().min(1),
    artifactReviewerAgentId: z.string().trim().min(1),
  })
  .strict();

const GateIntegrationArrangementSchema = z
  .object({
    scope: z.enum(['department', 'project']),
    targetId: z.string().trim().min(1),
    taskId: z.string().trim().min(1),
    integratorAgentId: z.string().trim().min(1),
    planReviewerAgentId: z.string().trim().min(1),
    artifactReviewerAgentId: z.string().trim().min(1),
  })
  .strict();

const GateGovernancePlanSchema = z
  .object({
    organization: OrganizationV2Schema,
    tasks: z.array(GateGovernanceTaskSchema).min(1),
    reviewArrangements: z.array(GateReviewArrangementSchema),
    integrations: z.array(GateIntegrationArrangementSchema),
    finalReviewerAgentId: z.string().trim().min(1),
  })
  .strict();

export type V2GateTaskSnapshot = z.infer<typeof GateTaskSchema>;
export type V2GateUserAcceptance = UserAcceptanceRecord;

export const V2GateSnapshotSchema = z
  .object({
    workflowId: z.string().trim().min(1),
    projectId: z.string().trim().min(1),
    projectState: PROJECT_STATE_ENUM,
    attentionRequired: z.string().trim().min(1).optional(),
    governancePlan: GateGovernancePlanSchema,
    organization: OrganizationV2Schema,
    tasks: z.array(GateTaskSchema),
    taskStateTokens: z.array(TaskStateTokenSchema),
    projectStateToken: ProjectStateTokenSchema,
    plans: z.array(ConstructionPlanSchema),
    records: z.array(ConstructionRecordSchema),
    artifacts: z.array(ArtifactSchema),
    stamps: z.array(StampSchema),
    reviews: z.array(ReviewDecisionV2Schema),
    integrationPlans: z.array(IntegrationPlanSchema),
    integrations: z.array(IntegrationRecordV2Schema),
    skippedDepartments: z.array(z.string().trim().min(1)),
    skippedTeams: z.array(z.string().trim().min(1)),
    projectExceptionState: z.enum(TASK_INTERRUPTION_STATES_V2).optional(),
    finalReview: ReviewDecisionV2Schema.optional(),
    finalReviewReceipt: GateReceiptSchema,
    userAcceptance: UserAcceptanceRecordSchema,
  })
  .strict();

export type V2GateSnapshot = z.infer<typeof V2GateSnapshotSchema>;

export interface V2GateTrust {
  verifyStamp(stamp: Stamp): boolean;
  verifyGateReceipt(receipt: GateReceipt): boolean;
  verifyUserAcceptance(record: UserAcceptanceRecord): boolean;
  verifyTaskStateToken(
    token: TaskStateToken,
    expected: {
      workflowId: string;
      taskId: string;
      taskScope: 'task' | 'department_integration' | 'project_integration';
      state: string;
      attempt: number;
      integrationAttempt?: number;
      exceptionState?: string;
      resumeState?: string;
    },
  ): boolean;
  verifyProjectStateToken(
    token: ProjectStateToken,
    expected: {
      workflowId: string;
      projectId: string;
      state: string;
      exceptionState?: string;
      resumeState?: string;
    },
  ): boolean;
}

export interface V2GateOptions {
  authority?: V2GateTrust;
}
export interface V2GateResult {
  canAdvance: boolean;
  reasons: string[];
  missing: string[];
}

function latestByAttempt<T>(items: readonly T[], attemptOf: (item: T) => number): T | undefined {
  return items.reduce<T | undefined>(
    (latest, item) => (!latest || attemptOf(item) > attemptOf(latest) ? item : latest),
    undefined,
  );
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

function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

function sameStringSet(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length || hasDuplicates(left)) return false;
  const rightSet = new Set(right);
  return rightSet.size === right.length && left.every((value) => rightSet.has(value));
}

function reviewScopeForAgent(agent: AgentIdentity): ReviewScope {
  if (agent.level === 'commander') return 'commander';
  if (agent.level === 'department') return 'department';
  return 'team';
}

function expectedTaskScope(integration: IntegrationRecordV2) {
  return integration.scope === 'department'
    ? ('department_integration' as const)
    : ('project_integration' as const);
}

function expectedIntegrationTargetType(integration: IntegrationRecordV2) {
  return integration.scope === 'department'
    ? ('department_integration' as const)
    : ('project_integration' as const);
}

function reviewChecks(
  review: ReviewDecisionV2 | undefined,
  expected: {
    workflowId: string;
    stage: ReviewDecisionV2['stage'];
    targetType: ReviewDecisionV2['targetType'];
    targetId: string;
    taskId: string;
    taskScope: ReviewDecisionV2['taskScope'];
    reviewScope: ReviewScope;
    reviewerAgentId: string;
    producerAgentIds: readonly string[];
    attempt: number;
    integrationAttempt?: number;
    acceptanceKeys: readonly string[];
    criteriaHash: string;
  },
): string | null {
  if (!review) return 'review record is missing';
  if (review.workflowId !== expected.workflowId) return 'review workflowId does not match the snapshot';
  if (review.result !== 'PASS') return `review result is ${review.result}`;
  if (review.stage !== expected.stage || review.targetType !== expected.targetType) {
    return `review stage/target is ${review.stage}/${review.targetType}`;
  }
  if (review.targetId !== expected.targetId) {
    return `review target ${review.targetId} does not match ${expected.targetId}`;
  }
  if (review.taskId !== expected.taskId || review.taskScope !== expected.taskScope) {
    return `review task scope ${review.taskId}/${review.taskScope} does not match ${expected.taskId}/${expected.taskScope}`;
  }
  if (review.reviewScope !== expected.reviewScope) {
    return `review scope ${review.reviewScope} does not match ${expected.reviewScope}`;
  }
  if (review.reviewerAgentId !== expected.reviewerAgentId) {
    return `reviewer ${review.reviewerAgentId} does not match assigned reviewer ${expected.reviewerAgentId}`;
  }
  if (review.producerAgentIds.includes(review.reviewerAgentId)) {
    return 'reviewer is also listed as a producer';
  }
  if (!sameStringSet(review.producerAgentIds, expected.producerAgentIds)) {
    return 'review does not bind the exact expected producer set';
  }
  if (review.attempt !== expected.attempt) {
    return `review attempt ${review.attempt} does not match ${expected.attempt}`;
  }
  if (
    expected.integrationAttempt !== undefined &&
    review.integrationAttempt !== expected.integrationAttempt
  ) {
    return `review integrationAttempt ${review.integrationAttempt ?? 'missing'} does not match ${expected.integrationAttempt}`;
  }
  if (
    review.criteria.length === 0 ||
    review.criteria.some(
      (criterion) => !criterion.passed || !hasEvidence(criterion.evidence),
    )
  ) {
    return 'not every review criterion passed with evidence';
  }
  if (`sha256:${sha256Hex(review.criteria)}` !== review.criteriaHash) {
    return 'review criteriaHash does not match the actual criteria';
  }
  if (review.criteriaHash !== expected.criteriaHash) {
    return 'review criteriaHash does not match the approved acceptance criteria';
  }
  const reviewKeys = new Set(review.criteria.map((criterion) => criterion.criterionId));
  const missingKeys = expected.acceptanceKeys.filter((key) => !reviewKeys.has(key));
  if (missingKeys.length > 0) {
    return `PASS review criteria do not cover acceptance keys: ${missingKeys.join(', ')}`;
  }
  return null;
}
function parseGateCollections(snapshot: V2GateSnapshot):
  | { ok: false; errors: string[] }
  | {
      ok: true;
      tasks: V2GateTaskSnapshot[];
      taskStateTokens: TaskStateToken[];
      projectStateToken: ProjectStateToken;
      plans: ConstructionPlan[];
      records: ConstructionRecord[];
      artifacts: Artifact[];
      stamps: Stamp[];
      reviews: ReviewDecisionV2[];
      integrationPlans: IntegrationPlan[];
      integrations: IntegrationRecordV2[];
      finalReview: ReviewDecisionV2 | undefined;
      finalReviewReceipt: GateReceipt;
      userAcceptance: UserAcceptanceRecord;
    } {
  return {
    ok: true,
    tasks: [...snapshot.tasks],
    taskStateTokens: [...snapshot.taskStateTokens],
    projectStateToken: snapshot.projectStateToken,
    plans: [...snapshot.plans],
    records: [...snapshot.records],
    artifacts: [...snapshot.artifacts],
    stamps: [...snapshot.stamps],
    reviews: [...snapshot.reviews],
    integrationPlans: [...snapshot.integrationPlans],
    integrations: [...snapshot.integrations],
    finalReview: snapshot.finalReview,
    finalReviewReceipt: snapshot.finalReviewReceipt,
    userAcceptance: snapshot.userAcceptance,
  };
}
function checkDuplicates(snapshot: {
  tasks: readonly V2GateTaskSnapshot[];
  taskStateTokens: readonly TaskStateToken[];
  plans: readonly ConstructionPlan[];
  records: readonly ConstructionRecord[];
  artifacts: readonly Artifact[];
  stamps: readonly Stamp[];
  reviews: readonly ReviewDecisionV2[];
  integrationPlans: readonly IntegrationPlan[];
  integrations: readonly IntegrationRecordV2[];
  finalReview?: ReviewDecisionV2 | undefined;
}): string[] {
  const errors: string[] = [];
  const duplicateIds = (label: string, ids: readonly string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`duplicate ${label} id: ${id}`);
      seen.add(id);
    }
  };
  duplicateIds('task', snapshot.tasks.map((item) => item.taskId));
  duplicateIds('task state token', snapshot.taskStateTokens.map((item) => item.tokenId));
  duplicateIds('plan', snapshot.plans.map((item) => item.planId));
  duplicateIds('record', snapshot.records.map((item) => item.recordId));
  duplicateIds('artifact', snapshot.artifacts.map((item) => item.artifactId));
  duplicateIds('stamp', snapshot.stamps.map((item) => item.stampId));
  duplicateIds('review', [
    ...snapshot.reviews.map((item) => item.reviewId),
    ...(snapshot.finalReview ? [snapshot.finalReview.reviewId] : []),
  ]);
  duplicateIds('integration plan', snapshot.integrationPlans.map((item) => item.planId));
  duplicateIds('integration', snapshot.integrations.map((item) => item.integrationId));

  const ambiguous = (label: string, keys: readonly string[]) => {
    const seen = new Set<string>();
    for (const key of keys) {
      if (seen.has(key)) errors.push(`ambiguous ${label} attempt version: ${key}`);
      seen.add(key);
    }
  };
  ambiguous('plan', snapshot.plans.map((item) => `${item.taskId}|${item.agentId}|${item.attempt}`));
  ambiguous('record', snapshot.records.map((item) => `${item.taskId}|${item.agentId}|${item.attempt}`));
  ambiguous('artifact', snapshot.artifacts.map((item) => `${item.taskId}|${item.producerAgentId}|${item.attempt}`));
  ambiguous('stamp', snapshot.stamps.map((item) => `${item.stampType}|${item.targetId}|${item.attempt}`));
  ambiguous('review', snapshot.reviews.map((item) => `${item.stage}|${item.targetId}|${item.attempt}`));
  ambiguous('integration plan', snapshot.integrationPlans.map((item) => `${item.taskId}|${item.attempt}`));
  ambiguous('integration', snapshot.integrations.map((item) => `${item.scope}|${item.targetId}|${item.integrationAttempt}`));
  return errors;
}

export function evaluateV2Gate(
  snapshot: V2GateSnapshot,
  options: V2GateOptions = {},
): V2GateResult {
  const missing = new Set<string>();
  const reasons = new Set<string>();
  const add = (key: string, reason: string): void => {
    missing.add(key);
    reasons.add(reason);
  };

  const parsedSnapshot = V2GateSnapshotSchema.safeParse(snapshot);
  if (!parsedSnapshot.success) {
    for (const issue of parsedSnapshot.error.issues) {
      add(
        'snapshot-schema',
        `snapshot is invalid: ${issue.path.join('.') || 'value'}: ${issue.message}`,
      );
    }
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }
  snapshot = parsedSnapshot.data;
  if (!options.authority || !isTrustedEvidenceVerifier(options.authority)) {
    add('trusted-authority', 'a sealed trusted stamp and user-acceptance verifier is required');
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }

  const parsedCollections = parseGateCollections(snapshot);
  if (!parsedCollections.ok) {
    for (const error of parsedCollections.errors) add('snapshot-schema', `snapshot is invalid: ${error}`);
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }

  const {
    tasks,
    taskStateTokens,
    projectStateToken,
    plans,
    records,
    artifacts,
    stamps,
    reviews,
    integrationPlans,
    integrations,
    finalReview,
    finalReviewReceipt,
    userAcceptance,
  } = parsedCollections;

  for (const duplicate of checkDuplicates({
    tasks,
    taskStateTokens,
    plans,
    records,
    artifacts,
    stamps,
    reviews,
    integrationPlans,
    integrations,
    finalReview,
  })) {
    add('snapshot-ambiguity', duplicate);
  }
  if (missing.size > 0) {
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }

  const parsedOrganization = OrganizationV2Schema.safeParse(snapshot.organization);
  if (!parsedOrganization.success) {
    for (const issue of parsedOrganization.error.issues) {
      add('organization', `organization is invalid: ${issue.message}`);
    }
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }
  const organization = parsedOrganization.data;

  const planValidation = validateV2Plan(snapshot.governancePlan as V2GovernancePlan);
  if (!planValidation.valid) {
    for (const error of planValidation.errors) add('governance-plan', `governance plan is invalid: ${error}`);
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }
  if (canonicalJson(snapshot.governancePlan.organization) !== canonicalJson(organization)) {
    add('governance-plan-organization', 'governance plan organization differs from the snapshot organization');
    return { canAdvance: false, reasons: [...reasons], missing: [...missing] };
  }

  const stampById = new Map(stamps.map((stamp) => [stamp.stampId, stamp]));
  const reviewById = new Map(reviews.map((review) => [review.reviewId, review]));
  const reviewArrangementByAgent = new Map<string, AgentReviewArrangementV2>(
    snapshot.governancePlan.reviewArrangements.map((arrangement) => [
      arrangement.productionAgentId,
      arrangement,
    ]),
  );
  const integrationArrangementByKey = new Map<string, IntegrationArrangementV2>(
    snapshot.governancePlan.integrations.map((arrangement) => [
      `${arrangement.scope}:${arrangement.targetId}`,
      arrangement,
    ]),
  );
  const taskById = new Map(tasks.map((task) => [task.taskId, task]));

  const workflowMismatch = (label: string, workflowId: string): void => {
    if (workflowId !== snapshot.workflowId) {
      add(`workflow:${label}`, `${label} workflowId ${workflowId} does not match snapshot ${snapshot.workflowId}`);
    }
  };
  for (const task of tasks) workflowMismatch(`task:${task.taskId}`, task.workflowId);
  for (const plan of plans) workflowMismatch(`plan:${plan.planId}`, plan.workflowId);
  for (const stamp of stamps) workflowMismatch(`stamp:${stamp.stampId}`, stamp.workflowId);
  for (const review of reviews) workflowMismatch(`review:${review.reviewId}`, review.workflowId);
  for (const plan of integrationPlans) workflowMismatch(`integration-plan:${plan.planId}`, plan.workflowId);
  for (const integration of integrations) {
    workflowMismatch(`integration:${integration.integrationId}`, integration.workflowId);
  }
  if (finalReview) workflowMismatch(`review:${finalReview.reviewId}`, finalReview.workflowId);
  if (snapshot.projectState !== 'awaiting_user_acceptance') {
    add(
      'project-state',
      `project state ${snapshot.projectState} is not the required final acceptance state`,
    );
  }
  if (snapshot.attentionRequired !== undefined) {
    add(
      'project-attention',
      `project still requires attention: ${snapshot.attentionRequired}`,
    );
  }
  if (snapshot.projectExceptionState !== undefined) {
    add('project-exception', `project exception state ${snapshot.projectExceptionState} blocks advancement`);
  }
  if (
    !options.authority.verifyProjectStateToken(projectStateToken, {
      workflowId: snapshot.workflowId,
      projectId: snapshot.projectId,
      state: snapshot.projectState,
      ...(snapshot.projectExceptionState ? { exceptionState: snapshot.projectExceptionState } : {}),
    })
  ) {
    add('project-state-token', 'project state token is missing, invalid or does not match the snapshot state');
  }
  const taskStateTokenById = new Map(taskStateTokens.map((token) => [token.taskId, token]));
  for (const task of tasks) {
    const token = taskStateTokenById.get(task.taskId);
    if (
      !token ||
      !options.authority.verifyTaskStateToken(token, {
        workflowId: task.workflowId,
        taskId: task.taskId,
        taskScope: task.scope,
        state: task.state,
        attempt: task.attempt,
        ...(task.integrationAttempt !== undefined
          ? { integrationAttempt: task.integrationAttempt }
          : {}),
        ...(task.exceptionState ? { exceptionState: task.exceptionState } : {}),
      })
    ) {
      add(`task-state-token:${task.taskId}`, `task ${task.taskId} lacks a valid state token for its lifecycle state`);
    }
    if (task.exceptionState) {
      add(`task-exception:${task.taskId}`, `task ${task.taskId} has exception state ${task.exceptionState}`);
    }
    const expectedFinalState = task.scope === 'task' ? 'completed' : 'integration_approved_stamped';
    if (task.state !== expectedFinalState) {
      add(
        `task-final-state:${task.taskId}`,
        `task ${task.taskId} is ${task.state}; final gate requires ${expectedFinalState}`,
      );
    }
    if ((TASK_INTERRUPTION_STATES_V2 as readonly string[]).includes(task.state)) {
      add(`task-interruption:${task.taskId}`, `task ${task.taskId} is in interruption state ${task.state}`);
    }
    if (task.state === 'blocked') {
      add(`blocked:${task.agentId}`, `task ${task.taskId} is blocked and requires commander review before advancing`);
    }
  }

  const skippedDepartments = [...(snapshot.skippedDepartments ?? [])];
  const skippedTeams = [...(snapshot.skippedTeams ?? [])];
  if (hasDuplicates(skippedDepartments)) add('skipped-departments', 'skippedDepartments contains duplicates');
  if (hasDuplicates(skippedTeams)) add('skipped-teams', 'skippedTeams contains duplicates');
  const expectedSkippedDepartments = organization.departments
    .filter(
      (department) =>
        !department.active &&
        (BUSINESS_DEPARTMENT_IDS as readonly string[]).includes(department.departmentId),
    )
    .map((department) => department.departmentId);
  const expectedSkippedTeams = organization.departments
    .flatMap((department) => department.teams)
    .filter((team) => !team.active)
    .map((team) => team.teamId);
  if (!sameStringSet(skippedDepartments, expectedSkippedDepartments)) {
    add(
      'skipped-departments',
      `skippedDepartments must exactly equal inactive business departments: ${expectedSkippedDepartments.join(', ') || 'none'}`,
    );
  }
  if (!sameStringSet(skippedTeams, expectedSkippedTeams)) {
    add(
      'skipped-teams',
      `skippedTeams must exactly equal inactive teams: ${expectedSkippedTeams.join(', ') || 'none'}`,
    );
  }
  for (const department of organization.departments) {
    for (const team of department.teams) {
      if (team.active && skippedTeams.includes(team.teamId)) {
        add(`active-team:${team.teamId}`, `active team cannot be marked skipped: ${team.teamId}`);
      }
    }
    if (department.active && skippedDepartments.includes(department.departmentId)) {
      add(
        `active-department:${department.departmentId}`,
        `active department cannot be marked skipped: ${department.departmentId}`,
      );
    }
  }

  const artifactStampByAgent = new Map<string, ArtifactStamp>();
  const artifactEvidenceByStampId = new Map<string, IntegrationSourceEvidence>();
  const integrationEvidenceByStampId = new Map<string, IntegrationSourceEvidence>();

  for (const agent of activeProductionAgents(organization)) {
    const agentId = agent.agentId;
    const arrangement = reviewArrangementByAgent.get(agentId);
    if (!arrangement) {
      add(`review-arrangement:${agentId}`, `missing validated review arrangement for ${agentId}`);
      continue;
    }
    const governanceTask = snapshot.governancePlan.tasks.find(
      (task) => task.active && task.ownerAgentId === agentId,
    );
    if (!governanceTask) {
      add(`governance-task:${agentId}`, `missing active governance task for ${agentId}`);
      continue;
    }

    const plan = latestByAttempt(
      plans.filter((candidate) => candidate.agentId === agentId),
      (candidate) => candidate.attempt,
    );
    if (!plan) {
      add(`plan:${agentId}`, `active production agent has no plan: ${agentId}`);
      continue;
    }
    if (plan.taskId !== governanceTask.taskId) {
      add(`plan-task:${agentId}`, `plan task ${plan.taskId} does not match governance task ${governanceTask.taskId}`);
    }
    const executionTask = taskById.get(governanceTask.taskId);
    if (
      !executionTask ||
      executionTask.agentId !== agentId ||
      executionTask.scope !== 'task' ||
      executionTask.attempt !== plan.attempt
    ) {
      add(`task-snapshot:${agentId}`, `missing or mismatched task snapshot for ${governanceTask.taskId}`);
    }

    const planStamp = stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' &&
        candidate.targetId === plan.planId &&
        candidate.attempt === plan.attempt,
    );
    if (!planStamp) {
      add(`plan-stamp:${agentId}`, `missing valid plan stamp for ${agentId}`);
    } else {
      if (planStamp.reviewerAgentId !== arrangement.planReviewerAgentId) {
        add(
          `plan-stamp:${agentId}`,
          `plan stamp reviewer ${planStamp.reviewerAgentId} is not the assigned reviewer ${arrangement.planReviewerAgentId}`,
        );
      }
      if (
        planStamp.taskScope !== 'task' ||
        planStamp.reviewScope !== reviewScopeForAgent(agent)
      ) {
        add(`plan-stamp:${agentId}`, `plan stamp scope does not match ${agentId}`);
      }
      const verification = verifyPlanStamp(plan, planStamp, { verifySignature: (stamp) => options.authority!.verifyStamp(stamp) });
      if (!verification.valid) {
        add(`plan-stamp:${agentId}`, `plan stamp for ${agentId} is invalid: ${verification.reason}`);
      }
      const reviewProblem = reviewChecks(reviewById.get(planStamp.reviewId), {
        workflowId: plan.workflowId,
        stage: 'plan',
        targetType: 'plan',
        targetId: plan.planId,
        taskId: plan.taskId,
        taskScope: 'task',
        reviewScope: reviewScopeForAgent(agent),
        reviewerAgentId: arrangement.planReviewerAgentId,
        producerAgentIds: [agentId],
        attempt: plan.attempt,
        acceptanceKeys: Object.keys(plan.acceptanceMap),
        criteriaHash: plan.criteriaHash,
      });
      if (reviewProblem) {
        add(`plan-review:${agentId}`, `plan review for ${agentId} is invalid: ${reviewProblem}`);
      }
    }

    const record = records.find(
      (candidate) =>
        candidate.planId === plan.planId &&
        candidate.taskId === plan.taskId &&
        candidate.agentId === agentId &&
        candidate.attempt === plan.attempt,
    );
    if (!record) {
      add(`record:${agentId}`, `missing construction record for ${agentId}`);
    } else {
      if (record.status !== 'completed') {
        add(`record:${agentId}`, `construction record for ${agentId} is ${record.status}`);
      }
      if (record.evidence.length === 0 || record.evidence.some((evidenceId) => !hasEvidence(evidenceId))) {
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

    const artifact = artifacts.find(
      (candidate) =>
        candidate.taskId === plan.taskId &&
        candidate.producerAgentId === agentId &&
        candidate.attempt === plan.attempt,
    );
    if (!artifact) {
      add(`artifact:${agentId}`, `active production agent has no artifact: ${agentId}`);
      continue;
    }
    const artifactStamp = stamps.find(
      (candidate): candidate is ArtifactStamp =>
        candidate.stampType === 'ArtifactStamp' &&
        candidate.targetId === artifact.artifactId &&
        candidate.attempt === artifact.attempt,
    );
    if (!artifactStamp) {
      add(`artifact-stamp:${agentId}`, `missing artifact stamp for ${agentId}`);
      continue;
    }
    if (artifactStamp.reviewerAgentId !== arrangement.artifactReviewerAgentId) {
      add(
        `artifact-stamp:${agentId}`,
        `artifact stamp reviewer ${artifactStamp.reviewerAgentId} is not the assigned reviewer ${arrangement.artifactReviewerAgentId}`,
      );
    }
    if (
      artifactStamp.taskScope !== 'task' ||
      artifactStamp.reviewScope !== reviewScopeForAgent(agent)
    ) {
      add(`artifact-stamp:${agentId}`, `artifact stamp scope does not match ${agentId}`);
    }
    if (!record || !planStamp) {
      add(`artifact-stamp:${agentId}`, `artifact stamp cannot be verified without plan and record evidence`);
    } else {
      const verification = verifyArtifactStamp(
        artifact,
        plan,
        record,
        artifactStamp,
        planStamp,
        { verifySignature: (stamp) => options.authority!.verifyStamp(stamp) },
      );
      if (!verification.valid) {
        add(`artifact-stamp:${agentId}`, `artifact stamp for ${agentId} is invalid: ${verification.reason}`);
      }
    }
    const artifactReviewProblem = reviewChecks(reviewById.get(artifactStamp.reviewId), {
      workflowId: plan.workflowId,
      stage: 'artifact',
      targetType: 'artifact',
      targetId: artifact.artifactId,
      taskId: artifact.taskId,
      taskScope: 'task',
      reviewScope: reviewScopeForAgent(agent),
      reviewerAgentId: arrangement.artifactReviewerAgentId,
      producerAgentIds: [agentId],
      attempt: artifact.attempt,
      acceptanceKeys: Object.keys(plan.acceptanceMap),
      criteriaHash: plan.criteriaHash,
    });
    if (artifactReviewProblem) {
      add(`artifact-review:${agentId}`, `artifact review for ${agentId} is invalid: ${artifactReviewProblem}`);
    }
    artifactStampByAgent.set(agentId, artifactStamp);
    if (plan && record && planStamp) {
      artifactEvidenceByStampId.set(artifactStamp.stampId, {
        stamp: artifactStamp,
        plan,
        record,
        artifact,
        planStamp,
      });
    }
  }


  const departmentIntegrationStampById = new Map<string, IntegrationStamp>();

  function validateIntegration(
    scope: 'department' | 'project',
    targetId: string,
    description: string,
  ): IntegrationStamp | undefined {
    const arrangement = integrationArrangementByKey.get(`${scope}:${targetId}`);
    if (!arrangement) {
      add(`integration-arrangement:${scope}:${targetId}`, `${description} has no validated governance arrangement`);
      return undefined;
    }
    const integration = latestByAttempt(
      integrations.filter(
        (candidate) => candidate.scope === scope && candidate.targetId === targetId,
      ),
      (candidate) => candidate.integrationAttempt,
    );
    if (!integration) {
      add(`integration:${scope}:${targetId}`, `missing ${description}`);
      return undefined;
    }
    if (integration.evidence.length === 0 || integration.evidence.some((item) => !hasEvidence(item))) {
      add(`integration-evidence:${scope}:${targetId}`, `${description} lacks integration evidence`);
    }
    if (integration.taskId !== arrangement.taskId || integration.integratorAgentId !== arrangement.integratorAgentId) {
      add(`integration-task:${scope}:${targetId}`, `${description} does not match its integration task identity`);
    }

    const executionTask = taskById.get(arrangement.taskId);
    if (
      !executionTask ||
      executionTask.agentId !== arrangement.integratorAgentId ||
      executionTask.scope !== expectedTaskScope(integration) ||
      executionTask.attempt !== integration.taskAttempt ||
      executionTask.integrationAttempt !== integration.integrationAttempt
    ) {
      add(`integration-execution-task:${scope}:${targetId}`, `${description} lacks a matching execution task snapshot`);
    }

    const expectedSourceIds =
      scope === 'department'
        ? (() => {
            const department = organization.departments.find(
              (candidate) => candidate.departmentId === targetId,
            );
            if (!department) return [];
            return [department.leadAgentId, ...department.teams.filter((team) => team.active).map((team) => team.leadAgentId)]
              .map((agentId) => artifactStampByAgent.get(agentId)?.stampId)
              .filter((stampId): stampId is string => Boolean(stampId));
          })()
        : activeBusinessDepartments(organization)
            .map((department) => departmentIntegrationStampById.get(department.departmentId)?.stampId)
            .filter((stampId): stampId is string => Boolean(stampId));

    if (!sameStringSet(integration.inputStamps, expectedSourceIds)) {
      add(
        `integration-inputs:${scope}:${targetId}`,
        `${description} input stamps must exactly equal the active ${scope === 'department' ? 'team' : 'department'} source set`,
      );
    }

    const integrationPlan = integrationPlans.find(
      (candidate) => candidate.planId === integration.planId,
    );
    if (!integrationPlan) {
      add(`integration-plan:${scope}:${targetId}`, `${description} has no integration plan evidence`);
      return undefined;
    }
    const outputArtifact = artifacts.find(
      (candidate) => candidate.artifactId === integration.outputArtifactId,
    );
    if (!outputArtifact) {
      add(`integration-output:${scope}:${targetId}`, `${description} has no actual output artifact evidence`);
      return undefined;
    }
    const planStamp = stampById.get(integration.planStampId);
    if (!planStamp || planStamp.stampType !== 'PlanStamp') {
      add(`integration-plan-stamp:${scope}:${targetId}`, `${description} has no integration PlanStamp`);
      return undefined;
    }
    if (planStamp.reviewerAgentId !== arrangement.planReviewerAgentId) {
      add(
        `integration-plan-stamp:${scope}:${targetId}`,
        `${description} PlanStamp reviewer is not the assigned plan reviewer`,
      );
    }
    if (
      planStamp.taskScope !== expectedTaskScope(integration) ||
      planStamp.reviewScope !== expectedIntegrationTargetType(integration)
    ) {
      add(
        `integration-plan-stamp:${scope}:${targetId}`,
        `${description} PlanStamp scope does not match the integration scope`,
      );
    }
    const integrationStamp = stampById.get(integration.reviewStampId);
    if (!integrationStamp || integrationStamp.stampType !== 'IntegrationStamp') {
      add(`integration-stamp:${scope}:${targetId}`, `${description} has no IntegrationStamp`);
      if (scope === 'department') {
        add(
          `department-integration-stamp:${targetId}`,
          `department integration stamp for ${targetId} is missing`,
        );
      }
      return undefined;
    }
    if (integrationStamp.reviewerAgentId !== arrangement.artifactReviewerAgentId) {
      add(
        `integration-stamp:${scope}:${targetId}`,
        `${description} IntegrationStamp reviewer is not the assigned artifact reviewer`,
      );
    }
    if (integrationStamp.reviewScope !== expectedIntegrationTargetType(integration)) {
      add(
        `integration-stamp:${scope}:${targetId}`,
        `${description} IntegrationStamp reviewScope does not match the integration scope`,
      );
    }

    const inputStamps = integration.inputStamps
      .map((stampId) => stampById.get(stampId))
      .filter((candidate): candidate is Stamp => Boolean(candidate));
    const sourceEvidence: IntegrationSourceEvidence[] = [];
    for (const inputStamp of inputStamps) {
      if (inputStamp.stampType === 'ArtifactStamp') {
        const evidence = artifactEvidenceByStampId.get(inputStamp.stampId);
        if (evidence) sourceEvidence.push(evidence);
      } else if (inputStamp.stampType === 'IntegrationStamp') {
        const evidence = integrationEvidenceByStampId.get(inputStamp.stampId);
        if (evidence) sourceEvidence.push(evidence);
      }
    }
    if (sourceEvidence.length !== integration.inputStamps.length) {
      add(`integration-source:${scope}:${targetId}`, `${description} lacks complete actual source evidence`);
    } else {
      const sourceContractIds = [
        ...new Set(
          sourceEvidence.flatMap((evidence) => {
            const sourcePlan = evidence.plan ?? evidence.integrationPlan;
            if (!sourcePlan) return [];
            return 'level' in sourcePlan ? sourcePlan.contracts : sourcePlan.contractIds;
          }),
        ),
      ];
      if (!sameStringSet(integrationPlan.contractIds, sourceContractIds)) {
        add(
          `integration-contracts:${scope}:${targetId}`,
          `${description} contract IDs must exactly match the source plans' contract closure`,
        );
      }
    }

    const verification = verifyIntegrationInputs({
      integration,
      plan: integrationPlan,
      outputArtifact,
      planStamp,
      stamp: integrationStamp,
      inputStamps,
      sourceEvidence,
    }, { verifySignature: (stamp) => options.authority!.verifyStamp(stamp) });
    if (!verification.valid) {
      add(`integration-stamp:${scope}:${targetId}`, `${description} is invalid: ${verification.reason}`);
    }

    const planReviewProblem = reviewChecks(reviewById.get(planStamp.reviewId), {
      workflowId: integrationPlan.workflowId,
      stage: 'plan',
      targetType: 'plan',
      targetId: integrationPlan.planId,
      taskId: integration.taskId,
      taskScope: expectedTaskScope(integration),
      reviewScope: expectedIntegrationTargetType(integration),
      reviewerAgentId: arrangement.planReviewerAgentId,
      producerAgentIds: [integration.integratorAgentId],
      attempt: integration.taskAttempt,
      integrationAttempt: integration.integrationAttempt,
      acceptanceKeys: integrationPlan.criteria.map((criterion) => criterion.criterionId),
      criteriaHash: integrationPlan.criteriaHash,
    });
    if (planReviewProblem) {
      add(`integration-plan-review:${scope}:${targetId}`, `${description} plan review is invalid: ${planReviewProblem}`);
    }

    const artifactReviewProblem = reviewChecks(reviewById.get(integrationStamp.reviewId), {
      workflowId: integration.workflowId,
      stage: 'integration',
      targetType: expectedIntegrationTargetType(integration),
      targetId: integration.outputArtifactId,
      taskId: integration.taskId,
      taskScope: expectedTaskScope(integration),
      reviewScope: expectedIntegrationTargetType(integration),
      reviewerAgentId: arrangement.artifactReviewerAgentId,
      producerAgentIds: [integration.integratorAgentId],
      attempt: integration.taskAttempt,
      integrationAttempt: integration.integrationAttempt,
      acceptanceKeys: integrationPlan.criteria.map((criterion) => criterion.criterionId),
      criteriaHash: integrationPlan.criteriaHash,
    });
    if (artifactReviewProblem) {
      add(`integration-review:${scope}:${targetId}`, `${description} artifact review is invalid: ${artifactReviewProblem}`);
      if (scope === 'department') {
        add(
          `department-integration-review:${targetId}`,
          `${description} artifact review is invalid: ${artifactReviewProblem}`,
        );
      }
      if (scope === 'project') {
        add('project-integration-review', `${description} artifact review is invalid: ${artifactReviewProblem}`);
        add('final-review', 'final review cannot pass without a valid project integration review');
      }
    }

    integrationEvidenceByStampId.set(integrationStamp.stampId, {
      stamp: integrationStamp,
      integration,
      integrationPlan,
      outputArtifact,
      planStamp,
      inputStamps,
      sourceEvidence,
    });
    return integrationStamp;
  }

  for (const department of activeBusinessDepartments(organization)) {
    const integrationStamp = validateIntegration(
      'department',
      department.departmentId,
      `department integration for ${department.departmentId}`,
    );
    if (integrationStamp) {

      departmentIntegrationStampById.set(department.departmentId, integrationStamp);
    }
  }

  const projectIntegrationStamp = validateIntegration(
    'project',
    'project',
    'project integration',
  );
  const projectIntegration = latestByAttempt(
    integrations.filter((candidate) => candidate.scope === 'project' && candidate.targetId === 'project'),
    (candidate) => candidate.integrationAttempt,
  );

  if (!projectIntegrationStamp || !projectIntegration) {
    add('final-review', 'final review cannot pass without a valid project integration');
  } else {
    const projectIntegrationPlan = integrationPlans.find(
      (candidate) => candidate.planId === projectIntegration.planId,
    );
    const finalReviewProblem = reviewChecks(finalReview, {
      workflowId: snapshot.workflowId,
      stage: 'integration',
      targetType: 'project_integration',
      targetId: projectIntegration.outputArtifactId,
      taskId: projectIntegration.taskId,
      taskScope: 'project_integration',
      reviewScope: 'project_integration',
      reviewerAgentId: snapshot.governancePlan.finalReviewerAgentId,
      producerAgentIds: [projectIntegration.integratorAgentId],
      attempt: projectIntegration.taskAttempt,
      integrationAttempt: projectIntegration.integrationAttempt,
      acceptanceKeys: projectIntegrationPlan?.criteria.map((criterion) => criterion.criterionId) ?? [],
      criteriaHash: projectIntegrationPlan?.criteriaHash ?? '',
    });
    if (finalReviewProblem) {
      add('final-review', `final review is invalid: ${finalReviewProblem}`);
    }
    if (!options.authority.verifyGateReceipt(finalReviewReceipt)) {
      add('final-review-receipt', 'final review receipt signature is invalid or from an untrusted issuer');
    }
    if (
      finalReviewReceipt.subjectType !== 'task' ||
      finalReviewReceipt.workflowId !== snapshot.workflowId ||
      finalReviewReceipt.taskId !== projectIntegration.taskId ||
      finalReviewReceipt.taskScope !== 'project_integration' ||
      finalReviewReceipt.transition !== 'validate_final' ||
      finalReviewReceipt.fromState !== 'project_integration_reviewing' ||
      finalReviewReceipt.toState !== 'commander_final_validation' ||
      finalReviewReceipt.attempt !== projectIntegration.taskAttempt ||
      finalReviewReceipt.integrationAttempt !== projectIntegration.integrationAttempt ||
      finalReviewReceipt.reviewId !== finalReview?.reviewId ||
      !finalReview ||
      finalReviewReceipt.reviewHash !== `sha256:${sha256Hex(finalReview)}` ||
      finalReviewReceipt.actorAgentId !== finalReview.reviewerAgentId ||
      finalReviewReceipt.reviewResult !== 'PASS'
    ) {
      add('final-review-receipt', 'final review receipt does not bind the exact project integration review');
    }
  }

  if (!options.authority.verifyUserAcceptance(userAcceptance)) {
    add('user-acceptance', 'user acceptance signature is invalid or from an untrusted issuer');
  }
  if (!userAcceptance.accepted) {
    add('user-acceptance', 'user acceptance is required before the project can finish');
  }
  if (!hasEvidence(userAcceptance.evidence)) {
    add('user-acceptance', 'user acceptance requires evidence');
  }
  if (userAcceptance.workflowId !== snapshot.workflowId) {
    add('user-acceptance', 'user acceptance workflowId does not match the snapshot');
  }
  if (userAcceptance.commanderAgentId !== organization.commanderAgentId) {
    add('user-acceptance', 'user acceptance was not signed by the organization commander');
  }
  if (projectIntegration) {
    const projectOutput = artifacts.find(
      (candidate) => candidate.artifactId === projectIntegration.outputArtifactId,
    );
    if (!projectOutput || projectOutput.contentHash !== userAcceptance.projectArtifactHash) {
      add('user-acceptance', 'user acceptance does not bind the final project artifact hash');
    }
  } else {
    add('user-acceptance', 'user acceptance cannot be verified without project integration output');
  }

  return {
    canAdvance: missing.size === 0,
    reasons: [...reasons],
    missing: [...missing],
  };
}
