import {
  CommanderAdjudicationSchema,
  GateReceiptSchema,
  ReviewDecisionV2Schema,
  UserAcceptanceRecordSchema,
} from '@agent-team/shared';
import { z } from 'zod';
import type {
  CommanderAdjudication,
  GateReceipt,
  ProjectStateToken,
  ReviewDecisionV2,
  Stamp,
  TaskStateToken,
  UserAcceptanceRecord,
} from '@agent-team/shared';
import { sha256Hex } from '../../governance/canonical-json.js';
import { isTrustedProofAuthority } from '../../governance/review-authority.js';

export const TASK_STATES_V2 = [
  'created',
  'plan_drafting',
  'plan_reviewing',
  'plan_approved',
  'executing',
  'artifact_reviewing',
  'artifact_approved',
  'completed',
  'integration_planned',
  'integration_plan_reviewing',
  'integration_approved',
  'integrating',
  'integration_artifact_reviewing',
  'integration_approved_stamped',
  'plan_rework_required',
  'artifact_rework_required',
  'source_rework_required',
  'integration_rework_required',
  'blocked',
  'commander_review',
  'cancelled',
  'waiting_for_user',
  'escalated',
  'failed_transport',
] as const;

export type TaskStateV2 = (typeof TASK_STATES_V2)[number];
export type TaskInterruptionStateV2 =
  | 'waiting_for_user'
  | 'escalated'
  | 'failed_transport';

export const TASK_INTERRUPTION_STATES_V2 = [
  'waiting_for_user',
  'escalated',
  'failed_transport',
] as const satisfies readonly TaskInterruptionStateV2[];

const TASK_INTERRUPTIBLE_STATES = new Set<TaskStateV2>([
  'plan_drafting',
  'plan_reviewing',
  'plan_approved',
  'executing',
  'artifact_reviewing',
  'artifact_approved',
  'integration_planned',
  'integration_plan_reviewing',
  'integration_approved',
  'integrating',
  'integration_artifact_reviewing',
  'integration_approved_stamped',
  'plan_rework_required',
  'artifact_rework_required',
  'source_rework_required',
  'integration_rework_required',
  'commander_review',
]);

export const PROJECT_STATES_V2 = [
  'draft',
  'planning',
  'plan_reviewing',
  'awaiting_user_approval',
  'dispatching_departments',
  'collecting_active_departments',
  'project_integration_plan_reviewing',
  'project_integrating',
  'project_integration_reviewing',
  'commander_final_validation',
  'awaiting_user_acceptance',
  'done',
] as const;

export type ProjectStateV2 = (typeof PROJECT_STATES_V2)[number];

export const TaskV2Schema = z
  .object({
    taskId: z.string().trim().min(1),
    workflowId: z.string().trim().min(1),
    agentId: z.string().trim().min(1).optional(),
    scope: z.enum(['task', 'department_integration', 'project_integration']),
    state: z.enum(TASK_STATES_V2),
    attempt: z.number().int().min(1),
    retryBudget: z.number().int().min(0),
    integrationAttempt: z.number().int().min(1).optional(),
    integrationRetryBudget: z.number().int().min(0).optional(),
    exceptionState: z.enum(TASK_INTERRUPTION_STATES_V2).optional(),
    resumeState: z.enum(TASK_STATES_V2).optional(),
    blockedReason: z.string().trim().min(1).optional(),
  })
  .strict();

export interface TrustedTransitionAuthority {
  verifyStamp(stamp: Stamp): boolean;
  verifyGateReceipt(receipt: GateReceipt): boolean;
  verifyUserAcceptance?(record: UserAcceptanceRecord): boolean;
  verifyTaskStateToken?(
    token: TaskStateToken,
    expected: {
      workflowId: string;
      taskId: string;
      taskScope: TaskV2['scope'];
      state: TaskStateV2;
      attempt: number;
      integrationAttempt?: number;
      exceptionState?: TaskInterruptionStateV2;
      resumeState?: TaskStateV2;
    },
  ): boolean;
  createTaskStateToken?(input: {
    workflowId: string;
    taskId: string;
    taskScope: TaskV2['scope'];
    state: TaskStateV2;
    attempt: number;
    integrationAttempt?: number;
    exceptionState?: TaskInterruptionStateV2;
    resumeState?: TaskStateV2;
  }): TaskStateToken;
  verifyProjectStateToken?(
    token: ProjectStateToken,
    expected: {
      workflowId: string;
      projectId: string;
      state: ProjectStateV2;
      exceptionState?: TaskInterruptionStateV2;
      resumeState?: ProjectStateV2;
    },
  ): boolean;
  createProjectStateToken?(input: {
    workflowId: string;
    projectId: string;
    state: ProjectStateV2;
    exceptionState?: TaskInterruptionStateV2;
    resumeState?: ProjectStateV2;
  }): ProjectStateToken;
}

export interface TaskTransitionEvidence {
  authority: TrustedTransitionAuthority;
  stateToken?: TaskStateToken;
  stamp?: Stamp;
  gateReceipt?: GateReceipt;
  integrationInputTasks?: readonly TaskV2[];
  invalidateStampId?: string;
}

export interface ProjectTransitionEvidence {
  authority: TrustedTransitionAuthority;
  stateToken?: ProjectStateToken;
  expectedCommanderAgentId?: string;
  expectedProjectArtifactHash?: string;
}

export interface TaskV2 {
  taskId: string;
  workflowId: string;
  agentId?: string | undefined;
  scope: 'task' | 'department_integration' | 'project_integration';
  state: TaskStateV2;
  attempt: number;
  retryBudget: number;
  integrationAttempt?: number | undefined;
  integrationRetryBudget?: number | undefined;
  exceptionState?: TaskInterruptionStateV2 | undefined;
  resumeState?: TaskStateV2 | undefined;
  blockedReason?: string | undefined;
}

export interface ProjectV2 {
  projectId: string;
  workflowId: string;
  state: ProjectStateV2;
  exceptionState?: TaskInterruptionStateV2 | undefined;
  resumeState?: ProjectStateV2 | undefined;
  attentionRequired?: string | undefined;
  attentionTaskId?: string | undefined;
}

export const ProjectV2Schema = z
  .object({
    projectId: z.string().trim().min(1),
    workflowId: z.string().trim().min(1),
    state: z.enum(PROJECT_STATES_V2),
    exceptionState: z.enum(TASK_INTERRUPTION_STATES_V2).optional(),
    resumeState: z.enum(PROJECT_STATES_V2).optional(),
    attentionRequired: z.string().trim().min(1).optional(),
    attentionTaskId: z.string().trim().min(1).optional(),
  })
  .strict()
  .superRefine((project, context) => {
    if (project.attentionRequired === 'task_blocked' && !project.attentionTaskId) {
      context.addIssue({
        code: 'custom',
        path: ['attentionTaskId'],
        message: 'task_blocked attention requires attentionTaskId',
      });
    }
    if (project.attentionRequired !== 'task_blocked' && project.attentionTaskId) {
      context.addIssue({
        code: 'custom',
        path: ['attentionTaskId'],
        message: 'attentionTaskId is valid only for task_blocked attention',
      });
    }
  });

export interface TaskTransitionResult {
  task: TaskV2;
  state: TaskStateV2;
  previousState: TaskStateV2;
  nextState: TaskStateV2;
  accepted: boolean;
  changed: boolean;
  blocked: boolean;
  reworkRequired: boolean;
  reason: string;
  failedState?: TaskStateV2 | undefined;
  reworkState?: TaskStateV2 | undefined;
  blockedReason?: string | undefined;
  sourceTask?: TaskV2 | undefined;
  invalidatedStampIds?: string[] | undefined;
  projectAttentionRequired?: 'task_blocked' | 'task_unblocked' | undefined;
  stateToken?: TaskStateToken | undefined;
}

export interface ProjectTransitionResult {
  project: ProjectV2;
  state: ProjectStateV2;
  previousState: ProjectStateV2;
  nextState: ProjectStateV2;
  accepted: boolean;
  changed: boolean;
  reason: string;
  stateToken?: ProjectStateToken | undefined;
}

export type TaskTransitionEventV2 =
  | { type: 'submit_plan' }
  | { type: 'approve_plan' }
  | { type: 'reject_plan' }
  | { type: 'start_execution' }
  | { type: 'submit_artifact' }
  | { type: 'approve_artifact' }
  | { type: 'reject_artifact' }
  | { type: 'complete' }
  | { type: 'commander_review' }
  | { type: 'request_user'; actorAgentId: string; actorLevel: 'commander' | 'department' | 'team' }
  | { type: 'escalate'; actorAgentId: string; actorLevel: 'commander' | 'department' | 'team' }
  | { type: 'transport_failure' }
  | { type: 'resume' }
  | { type: 'cancel' };

export type ProjectTransitionEventV2 =
  | { type: 'start_planning' }
  | { type: 'submit_plan' }
  | { type: 'approve_plan' }
  | { type: 'user_approved' }
  | { type: 'dispatch_complete' }
  | { type: 'departments_complete' }
  | { type: 'integration_plan_approved' }
  | { type: 'integration_complete' }
  | { type: 'integration_approved' }
  | { type: 'final_validated' }
  | { type: 'user_accepted'; acceptance: UserAcceptanceRecord }
  | { type: 'request_user'; actorAgentId: string; actorLevel: 'commander' | 'department' | 'team' }
  | { type: 'escalate'; actorAgentId: string; actorLevel: 'commander' | 'department' | 'team' }
  | { type: 'transport_failure' }
  | { type: 'resume' }
  | { type: 'task_blocked'; taskId: string }
  | { type: 'task_unblocked'; taskId: string };

function transitionResult(
  task: TaskV2,
  previousState: TaskStateV2,
  accepted: boolean,
  reason: string,
  options: {
    failedState?: TaskStateV2;
    reworkState?: TaskStateV2;
    reworkRequired?: boolean;
    previousTask?: TaskV2;
    sourceTask?: TaskV2;
    invalidatedStampIds?: string[];
    projectAttentionRequired?: 'task_blocked' | 'task_unblocked';
  } = {},
): TaskTransitionResult {
  const changed = options.previousTask
    ? task.state !== options.previousTask.state ||
      task.exceptionState !== options.previousTask.exceptionState ||
      task.resumeState !== options.previousTask.resumeState ||
      task.blockedReason !== options.previousTask.blockedReason ||
      task.attempt !== options.previousTask.attempt ||
      task.integrationAttempt !== options.previousTask.integrationAttempt
    : task.state !== previousState;
  return {
    task,
    state: task.state,
    previousState,
    nextState: task.state,
    accepted,
    changed,
    blocked: task.state === 'blocked',
    reworkRequired: options.reworkRequired ?? false,
    reason,
    failedState: options.failedState,
    reworkState: options.reworkState,
    blockedReason: task.blockedReason,
    sourceTask: options.sourceTask,
    invalidatedStampIds: options.invalidatedStampIds,
    projectAttentionRequired: options.projectAttentionRequired,
  };
}

function taskStateTokenInput(task: TaskV2) {
  return {
    workflowId: task.workflowId,
    taskId: task.taskId,
    taskScope: task.scope,
    state: task.state,
    attempt: task.attempt,
    ...(task.integrationAttempt !== undefined
      ? { integrationAttempt: task.integrationAttempt }
      : {}),
    ...(task.exceptionState ? { exceptionState: task.exceptionState } : {}),
    ...(task.resumeState ? { resumeState: task.resumeState } : {}),
  };
}

function projectStateTokenInput(project: ProjectV2) {
  return {
    workflowId: project.workflowId,
    projectId: project.projectId,
    state: project.state,
    ...(project.exceptionState ? { exceptionState: project.exceptionState } : {}),
    ...(project.resumeState ? { resumeState: project.resumeState } : {}),
  };
}

function verifyTaskStateTokenEvidence(
  task: TaskV2,
  evidence: TaskTransitionEvidence | undefined,
): string | null {
  if (!evidence || !isTrustedProofAuthority(evidence.authority)) {
    return 'a sealed trusted state authority is required';
  }
  if (
    !evidence.stateToken ||
    !evidence.authority.verifyTaskStateToken ||
    !evidence.authority.verifyTaskStateToken(evidence.stateToken, taskStateTokenInput(task))
  ) {
    return 'the task state token is missing, invalid or does not match the current state';
  }
  return null;
}

function verifyProjectStateTokenEvidence(
  project: ProjectV2,
  evidence: ProjectTransitionEvidence | undefined,
): string | null {
  if (!evidence || !isTrustedProofAuthority(evidence.authority)) {
    return 'a sealed trusted state authority is required';
  }
  if (
    !evidence.stateToken ||
    !evidence.authority.verifyProjectStateToken ||
    !evidence.authority.verifyProjectStateToken(evidence.stateToken, projectStateTokenInput(project))
  ) {
    return 'the project state token is missing, invalid or does not match the current state';
  }
  return null;
}

function executeTaskTransition(
  task: TaskV2,
  evidence: TaskTransitionEvidence | undefined,
  operation: () => TaskTransitionResult,
): TaskTransitionResult {
  const proofProblem = verifyTaskStateTokenEvidence(task, evidence);
  if (proofProblem) {
    return transitionResult(task, task.state, false, proofProblem);
  }
  const result = operation();
  if (!result.accepted) return result;
  if (!evidence?.authority.createTaskStateToken) {
    return transitionResult(task, result.previousState, false, 'trusted authority cannot issue the next task state token');
  }
  const stateToken = evidence.authority.createTaskStateToken(taskStateTokenInput(result.task));
  return { ...result, stateToken };
}

function executeProjectTransition(
  project: ProjectV2,
  evidence: ProjectTransitionEvidence | undefined,
  operation: () => ProjectTransitionResult,
): ProjectTransitionResult {
  const proofProblem = verifyProjectStateTokenEvidence(project, evidence);
  if (proofProblem) {
    return projectTransitionResult(project, project.state, false, proofProblem, project);
  }
  const result = operation();
  if (!result.accepted) return result;
  if (!evidence?.authority.createProjectStateToken) {
    return projectTransitionResult(project, result.previousState, false, 'trusted authority cannot issue the next project state token', project);
  }
  const stateToken = evidence.authority.createProjectStateToken(projectStateTokenInput(result.project));
  return { ...result, stateToken };
}

function clearInterruption(task: TaskV2): TaskV2 {
  const next = { ...task };
  delete next.exceptionState;
  delete next.resumeState;
  return next;
}

function reviewingStateFor(review: ReviewDecisionV2): TaskStateV2 | null {
  if (review.stage === 'plan') {
    return review.taskScope === 'task' ? 'plan_reviewing' : 'integration_plan_reviewing';
  }
  if (review.stage === 'artifact') return 'artifact_reviewing';
  return 'integration_artifact_reviewing';
}

function passedStateFor(review: ReviewDecisionV2): TaskStateV2 {
  if (review.stage === 'plan') {
    return review.taskScope === 'task' ? 'plan_approved' : 'integration_approved';
  }
  if (review.stage === 'artifact') return 'artifact_approved';
  return 'integration_approved_stamped';
}

function verifiedReceipt(
  task: TaskV2,
  evidence: TaskTransitionEvidence,
  transition: GateReceipt['transition'],
  fromState: TaskStateV2,
): GateReceipt | null {
  if (!isTrustedProofAuthority(evidence.authority)) return null;
  const parsed = GateReceiptSchema.safeParse(evidence.gateReceipt);
  if (!parsed.success || !evidence.authority.verifyGateReceipt(parsed.data)) return null;
  const receipt = parsed.data;
  if (
    receipt.subjectType !== 'task' ||
    receipt.workflowId !== task.workflowId ||
    receipt.taskId !== task.taskId ||
    receipt.taskScope !== task.scope ||
    receipt.transition !== transition ||
    receipt.fromState !== fromState ||
    receipt.attempt !== task.attempt ||
    (task.scope === 'task'
      ? receipt.integrationAttempt !== undefined
      : receipt.integrationAttempt !== task.integrationAttempt)
  ) {
    return null;
  }
  return receipt;
}

function verifiedStamp(
  task: TaskV2,
  evidence: TaskTransitionEvidence,
  stampType: Stamp['stampType'],
): Stamp | null {
  if (!isTrustedProofAuthority(evidence.authority)) return null;
  const stamp = evidence.stamp;
  if (!stamp || stamp.stampType !== stampType || !evidence.authority.verifyStamp(stamp)) return null;
  if (
    stamp.workflowId !== task.workflowId ||
    stamp.taskId !== task.taskId ||
    stamp.taskScope !== task.scope ||
    stamp.attempt !==
      (task.scope === 'task' ? task.attempt : (task.integrationAttempt ?? 0)) ||
    stamp.status !== 'issued' ||
    !stamp.criteriaPassed
  ) {
    return null;
  }
  return stamp;
}

function transitionProof(
  task: TaskV2,
  evidence: TaskTransitionEvidence | undefined,
  transition: GateReceipt['transition'],
  toState: TaskStateV2,
  stampType: Stamp['stampType'],
): string | null {
  if (!evidence) return `${transition} requires a trusted ${stampType} and matching gate receipt`;
  const stamp = verifiedStamp(task, evidence, stampType);
  if (!stamp) return `${transition} requires a currently valid ${stampType}`;
  const receipt = verifiedReceipt(task, evidence, transition, task.state);
  if (!receipt) return `${transition} requires a trusted gate receipt`;
  if (receipt.toState !== toState) return `${transition} receipt targets ${receipt.toState}, not ${toState}`;
  if (!receipt.stampId || receipt.stampId !== stamp.stampId) {
    return `${transition} receipt does not bind the verified ${stampType}`;
  }
  return null;
}

function reviewProof(
  task: TaskV2,
  review: ReviewDecisionV2,
  evidence: TaskTransitionEvidence | undefined,
): string | null {
  if (!evidence) return 'review application requires a trusted stamp or gate receipt';
  const currentAttempt =
    review.stage === 'integration' ? (task.integrationAttempt ?? 0) : task.attempt;
  const reviewAttempt =
    review.stage === 'integration' ? (review.integrationAttempt ?? 0) : review.attempt;
  if (reviewAttempt !== currentAttempt) {
    return `review attempt ${reviewAttempt} does not match current attempt ${currentAttempt}`;
  }
  const receipt = verifiedReceipt(task, evidence, 'apply_review', task.state);
  if (receipt) {
    if (
      receipt.reviewId !== review.reviewId ||
      receipt.reviewResult !== review.result ||
      receipt.reviewHash !== `sha256:${sha256Hex(review)}` ||
      receipt.actorAgentId !== review.reviewerAgentId
    ) {
      return 'gate receipt does not bind this review result and exact review content';
    }
    if (review.result === 'PASS' && receipt.toState !== passedStateFor(review)) {
      return 'gate receipt does not authorize the PASS transition';
    }
    if (review.result === 'FAIL') return null;
  } else if (review.result === 'FAIL') {
    return 'FAIL review application requires a trusted gate receipt';
  }
  const expectedType =
    review.stage === 'plan'
      ? 'PlanStamp'
      : review.stage === 'artifact'
        ? 'ArtifactStamp'
        : 'IntegrationStamp';
  const stamp = verifiedStamp(task, evidence, expectedType);
  if (!stamp) return `${review.stage} PASS requires a currently valid ${expectedType}`;
  if (receipt && receipt.stampId !== stamp.stampId) {
    return 'PASS gate receipt does not bind the verified stamp';
  }
  if (
    stamp.reviewId !== review.reviewId ||
    stamp.reviewerAgentId !== review.reviewerAgentId ||
    stamp.criteriaHash !== review.criteriaHash ||
    stamp.reviewScope !== review.reviewScope ||
    stamp.taskScope !== task.scope
  ) {
    return 'stamp does not bind the review identity/criteria/scope';
  }
  return null;
}

function applyBudgetExhaustion(
  task: TaskV2,
  previousState: TaskStateV2,
  nextAttempt: number,
  budget: number,
  kind: 'task' | 'integration',
): TaskTransitionResult {
  if (nextAttempt > budget) {
    const blockedTask: TaskV2 = {
      ...clearInterruption(task),
      state: 'blocked',
      blockedReason: `${kind} retry budget exhausted: next attempt ${nextAttempt} > ${budget}`,
    };
    if (kind === 'integration') {
      blockedTask.integrationAttempt = nextAttempt;
    } else {
      blockedTask.attempt = nextAttempt;
    }
    return transitionResult(
      blockedTask,
      previousState,
      true,
      blockedTask.blockedReason ?? 'retry budget exhausted',
      { projectAttentionRequired: 'task_blocked' },
    );
  }

  const nextTask: TaskV2 = {
    ...clearInterruption(task),
    attempt: kind === 'task' ? nextAttempt : task.attempt,
  };
  if (kind === 'integration') {
    nextTask.integrationAttempt = nextAttempt;
  }
  return transitionResult(nextTask, previousState, true, 'rework required');
}

function failPlan(task: TaskV2, budget: number): TaskTransitionResult {
  const previousState = task.state;
  const nextAttempt = task.attempt + 1;
  const budgetResult = applyBudgetExhaustion(task, previousState, nextAttempt, budget, 'task');
  if (budgetResult.blocked) {
    return budgetResult;
  }
  const nextTask: TaskV2 = {
    ...budgetResult.task,
    state: 'plan_drafting',
  };
  return transitionResult(nextTask, previousState, true, 'plan rework required', {
    failedState: 'plan_reviewing',
    reworkState: 'plan_rework_required',
    reworkRequired: true,
  });
}

function failArtifact(task: TaskV2, budget: number): TaskTransitionResult {
  const previousState = task.state;
  const nextAttempt = task.attempt + 1;
  const budgetResult = applyBudgetExhaustion(task, previousState, nextAttempt, budget, 'task');
  if (budgetResult.blocked) {
    return budgetResult;
  }
  const nextTask: TaskV2 = {
    ...budgetResult.task,
    state: 'executing',
  };
  return transitionResult(nextTask, previousState, true, 'artifact rework required', {
    failedState: 'artifact_reviewing',
    reworkState: 'artifact_rework_required',
    reworkRequired: true,
  });
}

function failIntegration(
  task: TaskV2,
  budget: number,
  evidence: TaskTransitionEvidence | undefined,
): TaskTransitionResult {
  const previousState = task.state;
  if ((task.integrationAttempt ?? 1) > 1 && !evidence?.invalidateStampId) {
    return transitionResult(
      task,
      previousState,
      false,
      'integration FAIL after rework must invalidate the prior IntegrationStamp',
    );
  }
  const nextAttempt = (task.integrationAttempt ?? 1) + 1;
  const budgetResult = applyBudgetExhaustion(
    task,
    previousState,
    nextAttempt,
    budget,
    'integration',
  );
  if (budgetResult.blocked) {
    return budgetResult;
  }
  const nextTask: TaskV2 = {
    ...budgetResult.task,
    state: 'integrating',
  };
  return transitionResult(nextTask, previousState, true, 'integration rework required', {
    failedState: 'integration_artifact_reviewing',
    reworkState: 'integration_rework_required',
    reworkRequired: true,
    invalidatedStampIds: evidence?.invalidateStampId
      ? [evidence.invalidateStampId]
      : [],
  });
}

function failIntegrationSource(
  task: TaskV2,
  review: ReviewDecisionV2,
  sourceTask: TaskV2 | undefined,
  integrationBudget: number,
  evidence: TaskTransitionEvidence | undefined,
): TaskTransitionResult {
  const previousState = task.state;
  if ((task.integrationAttempt ?? 1) > 1 && !evidence?.invalidateStampId) {
    return transitionResult(
      task,
      previousState,
      false,
      'source failure after integration rework must invalidate the prior IntegrationStamp',
    );
  }
  const parsedSource = TaskV2Schema.safeParse(sourceTask);
  if (!parsedSource.success || !review.sourceTaskId || !review.sourceAgentId) {
    return transitionResult(
      task,
      previousState,
      false,
      'source failure requires concrete sourceTaskId/sourceAgentId evidence',
    );
  }
  if (
    parsedSource.data.taskId !== review.sourceTaskId ||
    parsedSource.data.agentId !== review.sourceAgentId
  ) {
    return transitionResult(
      task,
      previousState,
      false,
      'source failure ownership does not match the source task evidence',
    );
  }
  const graph = evidence?.integrationInputTasks ?? [];
  const parsedGraph = graph.map((item) => TaskV2Schema.safeParse(item));
  if (
    parsedGraph.some((item) => !item.success) ||
    !parsedGraph.some(
      (item) =>
        item.success &&
        item.data.taskId === parsedSource.data.taskId &&
        item.data.agentId === parsedSource.data.agentId,
    )
  ) {
    return transitionResult(
      task,
      previousState,
      false,
      'source failure evidence is absent from this integration input graph',
    );
  }

  const nextIntegrationAttempt = (task.integrationAttempt ?? 1) + 1;
  const nextSourceAttempt = parsedSource.data.attempt + 1;
  const integrationExhausted = nextIntegrationAttempt > integrationBudget;
  const sourceExhausted = nextSourceAttempt > parsedSource.data.retryBudget;
  const blockedReasonParts = [
    ...(integrationExhausted
      ? [`integration retry budget exhausted: next attempt ${nextIntegrationAttempt} > ${integrationBudget}`]
      : []),
    ...(sourceExhausted
      ? [`source retry budget exhausted: next attempt ${nextSourceAttempt} > ${parsedSource.data.retryBudget}`]
      : []),
  ];

  const sourceReworkState: TaskStateV2 =
    review.failureClass === 'source_contract' ? 'plan_drafting' : 'artifact_rework_required';
  const updatedSource: TaskV2 = sourceExhausted
    ? {
        ...clearInterruption(parsedSource.data),
        state: 'blocked',
        attempt: nextSourceAttempt,
        blockedReason: blockedReasonParts[blockedReasonParts.length - 1]!,
      }
    : {
        ...clearInterruption(parsedSource.data),
        state: sourceReworkState,
        attempt: nextSourceAttempt,
      };
  delete updatedSource.blockedReason;
  if (sourceExhausted) updatedSource.blockedReason = blockedReasonParts[blockedReasonParts.length - 1]!;

  const integrationBlocked = integrationExhausted || sourceExhausted;
  const integrationTask: TaskV2 = {
    ...clearInterruption(task),
    state: integrationBlocked ? 'blocked' : 'source_rework_required',
    integrationAttempt: nextIntegrationAttempt,
    ...(integrationBlocked
      ? { blockedReason: blockedReasonParts.join('; ') }
      : {}),
  };
  if (!integrationBlocked) delete integrationTask.blockedReason;

  return transitionResult(
    integrationTask,
    previousState,
    true,
    integrationBlocked
      ? `source failure blocked the integration: ${blockedReasonParts.join('; ')}`
      : 'source failure consumed both integration and source retry budgets',
    {
      reworkRequired: !integrationBlocked,
      reworkState: 'source_rework_required',
      sourceTask: updatedSource,
      invalidatedStampIds: evidence?.invalidateStampId
        ? [evidence.invalidateStampId]
        : [],
      ...(integrationBlocked ? { projectAttentionRequired: 'task_blocked' as const } : {}),
    },
  );
}

function applyReviewResultV2Internal(
  task: TaskV2,
  reviewInput: ReviewDecisionV2,
  retryBudget?: number,
  sourceTask?: TaskV2,
  evidence?: TaskTransitionEvidence,
): TaskTransitionResult {
  const previousState = task.state;
  const parsedTask = TaskV2Schema.safeParse(task);
  if (!parsedTask.success) {
    return transitionResult(task, previousState, false, 'task failed schema validation');
  }
  const parsedReview = ReviewDecisionV2Schema.safeParse(reviewInput);
  if (!parsedReview.success) {
    return transitionResult(task, previousState, false, 'review decision failed schema validation');
  }
  const review = parsedReview.data;
  if (review.taskId !== task.taskId || review.workflowId !== task.workflowId) {
    return transitionResult(task, previousState, false, 'review does not belong to this task/workflow');
  }
  if (review.taskScope !== task.scope) {
    return transitionResult(task, previousState, false, 'review taskScope does not match the task');
  }
  if (task.exceptionState) {
    return transitionResult(task, previousState, false, 'interrupted tasks require resume and cannot be approved by review');
  }
  const expectedReviewState = reviewingStateFor(review);
  if (!expectedReviewState || task.state !== expectedReviewState) {
    return transitionResult(
      task,
      previousState,
      false,
      `review stage ${review.stage} requires task state ${expectedReviewState ?? 'reviewing'}, received ${task.state}`,
    );
  }
  const currentAttempt =
    review.stage === 'integration' ? (task.integrationAttempt ?? 0) : task.attempt;
  const reviewedAttempt =
    review.stage === 'integration' ? (review.integrationAttempt ?? 0) : review.attempt;
  if (currentAttempt !== reviewedAttempt) {
    return transitionResult(
      task,
      previousState,
      false,
      `review attempt ${reviewedAttempt} does not match current attempt ${currentAttempt}`,
    );
  }
  if (`sha256:${sha256Hex(review.criteria)}` !== review.criteriaHash) {
    return transitionResult(task, previousState, false, 'review criteriaHash does not match its criteria');
  }
  const proofProblem = reviewProof(task, review, evidence);
  if (proofProblem) return transitionResult(task, previousState, false, proofProblem);

  if (review.result === 'PASS') {
    const passState = passedStateFor(review);
    const passedTask: TaskV2 = {
      ...clearInterruption(task),
      state: passState,
    };
    delete passedTask.blockedReason;
    return transitionResult(passedTask, previousState, true, `${review.stage} review passed`);
  }

  const taskBudget = retryBudget ?? task.retryBudget;
  if (review.stage === 'plan') return failPlan(task, taskBudget);
  if (review.stage === 'artifact') return failArtifact(task, taskBudget);
  if (review.failureClass === 'merge_operation') {
    return failIntegration(task, task.integrationRetryBudget ?? taskBudget, evidence);
  }
  if (review.failureClass === 'source_content' || review.failureClass === 'source_contract') {
    return failIntegrationSource(
      task,
      review,
      sourceTask,
      task.integrationRetryBudget ?? taskBudget,
      evidence,
    );
  }
  return transitionResult(task, previousState, false, 'integration FAIL requires a supported failureClass');
}

function transitionTaskV2Internal(
  task: TaskV2,
  event: TaskTransitionEventV2,
  evidence?: TaskTransitionEvidence,
): TaskTransitionResult {
  const previousState = task.state;
  const parsedTask = TaskV2Schema.safeParse(task);
  if (!parsedTask.success) {
    return transitionResult(task, previousState, false, 'task failed schema validation');
  }
  const current = { ...parsedTask.data };

  if (
    event.type === 'request_user' ||
    event.type === 'escalate' ||
    event.type === 'transport_failure'
  ) {
    if (current.exceptionState) {
      return transitionResult(current, previousState, false, 'task is already interrupted', { previousTask: task });
    }
    if (
      (TASK_INTERRUPTION_STATES_V2 as readonly string[]).includes(current.state) ||
      !TASK_INTERRUPTIBLE_STATES.has(current.state)
    ) {
      return transitionResult(
        current,
        previousState,
        false,
        `task in ${current.state} cannot enter an interruption state`,
        { previousTask: task },
      );
    }
    if (event.type === 'request_user' && (!event.actorAgentId || event.actorLevel !== 'commander')) {
      return transitionResult(current, previousState, false, 'waiting_for_user is commander-only', { previousTask: task });
    }
    if (
      event.type === 'escalate' &&
      (!event.actorAgentId ||
        event.actorLevel === 'commander' ||
        (current.agentId !== undefined && current.agentId !== event.actorAgentId))
    ) {
      return transitionResult(
        current,
        previousState,
        false,
        'escalation actor must be the owning non-commander agent',
        { previousTask: task },
      );
    }

    const exceptionState: TaskInterruptionStateV2 =
      event.type === 'request_user'
        ? 'waiting_for_user'
        : event.type === 'escalate'
          ? 'escalated'
          : 'failed_transport';
    return transitionResult(
      { ...current, exceptionState, resumeState: current.state },
      previousState,
      true,
      `${exceptionState} is an independent interruption state`,
      { previousTask: task },
    );
  }

  if (event.type === 'resume') {
    if (!current.exceptionState || !current.resumeState) {
      return transitionResult(current, previousState, false, 'task is not interrupted', { previousTask: task });
    }
    if (!TASK_INTERRUPTIBLE_STATES.has(current.resumeState)) {
      return transitionResult(current, previousState, false, 'task cannot resume from an illegal source state', { previousTask: task });
    }
    return transitionResult(
      { ...clearInterruption(current), state: current.resumeState },
      previousState,
      true,
      'task resumed without consuming budget',
      { previousTask: task },
    );
  }

  if (current.exceptionState) {
    return transitionResult(current, previousState, false, 'interrupted tasks require resume or commander action', {
      previousTask: task,
    });
  }

  if (event.type === 'commander_review') {
    if (current.state !== 'blocked') {
      return transitionResult(
        current,
        previousState,
        false,
        'only a blocked task can enter commander review',
      );
    }
    return transitionResult(
      { ...current, state: 'commander_review' },
      previousState,
      true,
      'blocked task moved to commander review',
    );
  }

  if (event.type === 'reject_plan') {
    return failPlan(current, current.retryBudget);
  }
  if (event.type === 'reject_artifact') {
    return failArtifact(current, current.retryBudget);
  }

  let nextState: TaskStateV2 | null = null;
  switch (event.type) {
    case 'submit_plan':
      if (
        current.state === 'created' ||
        current.state === 'plan_drafting' ||
        current.state === 'plan_rework_required'
      ) {
        nextState = 'plan_reviewing';
      }
      break;
    case 'approve_plan':
      if (current.state === 'plan_reviewing') {
        const problem = transitionProof(current, evidence, 'approve_plan', 'plan_approved', 'PlanStamp');
        if (problem) return transitionResult(current, previousState, false, problem, { previousTask: task });
        nextState = 'plan_approved';
      }
      break;
    case 'start_execution':
      if (current.state === 'plan_approved') {
        nextState = 'executing';
      }
      break;
    case 'submit_artifact':
      if (current.state === 'executing') {
        nextState = 'artifact_reviewing';
      }
      break;
    case 'approve_artifact':
      if (current.state === 'artifact_reviewing') {
        const problem = transitionProof(
          current,
          evidence,
          'approve_artifact',
          'artifact_approved',
          'ArtifactStamp',
        );
        if (problem) return transitionResult(current, previousState, false, problem, { previousTask: task });
        nextState = 'artifact_approved';
      }
      break;
    case 'complete':
      if (current.scope === 'task' && current.state === 'artifact_approved') {
        const problem = transitionProof(current, evidence, 'complete', 'completed', 'ArtifactStamp');
        if (problem) return transitionResult(current, previousState, false, problem, { previousTask: task });
        nextState = 'completed';
      } else if (
        current.scope !== 'task' &&
        current.state === 'integration_approved_stamped'
      ) {
        const problem = transitionProof(current, evidence, 'complete', 'completed', 'IntegrationStamp');
        if (problem) return transitionResult(current, previousState, false, problem, { previousTask: task });
        nextState = 'completed';
      }
      break;
    case 'cancel':
      if (current.state !== 'completed' && current.state !== 'cancelled' && current.state !== 'blocked') {
        nextState = 'cancelled';
      }
      break;
    default:
      break;
  }

  if (!nextState) {
    return transitionResult(
      current,
      previousState,
      false,
      `invalid transition ${current.state} -> ${event.type}`,
    );
  }
  const nextTask: TaskV2 = {
    ...clearInterruption(current),
    state: nextState,
  };
  delete nextTask.blockedReason;
  return transitionResult(nextTask, previousState, true, `transitioned by ${event.type}`);
}

function adjudicateBlockedV2Internal(
  task: TaskV2,
  adjudicationInput: CommanderAdjudication,
  commanderAgentId: string,
  evidence?: TaskTransitionEvidence,
): TaskTransitionResult {
  const previousState = task.state;
  const parsedTask = TaskV2Schema.safeParse(task);
  if (!parsedTask.success) {
    return transitionResult(task, previousState, false, 'task failed schema validation');
  }
  const parsed = CommanderAdjudicationSchema.safeParse(adjudicationInput);
  if (!parsed.success) {
    return transitionResult(task, previousState, false, 'commander adjudication failed schema validation');
  }
  const adjudication = parsed.data;
  if (task.state !== 'commander_review' || task.exceptionState) {
    return transitionResult(task, previousState, false, 'only an uninterrupted commander_review task can be adjudicated');
  }
  if (adjudication.workflowId !== task.workflowId) {
    return transitionResult(task, previousState, false, 'adjudication workflowId does not match the task');
  }
  if (adjudication.taskId !== task.taskId) {
    return transitionResult(task, previousState, false, 'adjudication targets another task');
  }
  if (!commanderAgentId || adjudication.commanderAgentId !== commanderAgentId) {
    return transitionResult(task, previousState, false, 'adjudication commander is not the organization commander');
  }
  const blockedAttempt =
    task.scope === 'task' ? task.attempt : (task.integrationAttempt ?? task.attempt);
  if (adjudication.blockedAfterAttempt !== blockedAttempt) {
    return transitionResult(
      task,
      previousState,
      false,
      'adjudication does not match the blocked stage attempt',
    );
  }
  if (adjudication.decision === 'resume_execution' && task.scope !== 'task') {
    return transitionResult(task, previousState, false, 'resume_execution is valid only for ordinary tasks');
  }
  if (adjudication.decision === 'continue_integration' && task.scope === 'task') {
    return transitionResult(task, previousState, false, 'continue_integration is valid only for integration tasks');
  }
  const receipt = evidence
    ? verifiedReceipt(task, evidence, 'adjudicate', 'commander_review')
    : null;
  if (
    !receipt ||
    receipt.adjudicationId !== adjudication.adjudicationId ||
    receipt.adjudicationHash !== `sha256:${sha256Hex(adjudication)}` ||
    receipt.decision !== adjudication.decision ||
    receipt.toState !== adjudication.nextState ||
    receipt.actorAgentId !== adjudication.commanderAgentId
  ) {
    return transitionResult(task, previousState, false, 'commander adjudication requires a matching trusted gate receipt');
  }

  const nextTask: TaskV2 = {
    ...clearInterruption(task),
    state: adjudication.nextState,
  };
  delete nextTask.blockedReason;
  return transitionResult(
    nextTask,
    previousState,
    true,
    `commander adjudication: ${adjudication.decision}`,
    {
      previousTask: task,
      reworkRequired:
        adjudication.decision === 'return_to_plan' ||
        adjudication.decision === 'resume_execution' ||
        adjudication.decision === 'continue_integration',
      projectAttentionRequired: 'task_unblocked',
    },
  );
}
function projectTransitionResult(
  project: ProjectV2,
  previousState: ProjectStateV2,
  accepted: boolean,
  reason: string,
  previousProject?: ProjectV2,
): ProjectTransitionResult {
  const changed = previousProject
    ? project.state !== previousProject.state ||
      project.exceptionState !== previousProject.exceptionState ||
      project.resumeState !== previousProject.resumeState ||
      project.attentionRequired !== previousProject.attentionRequired
    : project.state !== previousState;
  return {
    project,
    state: project.state,
    previousState,
    nextState: project.state,
    accepted,
    changed,
    reason,
  };
}

function transitionProjectV2Internal(
  project: ProjectV2,
  event: ProjectTransitionEventV2,
  evidence?: ProjectTransitionEvidence,
): ProjectTransitionResult {
  const previousState = project.state;
  const parsedProject = ProjectV2Schema.safeParse(project);
  if (!parsedProject.success) {
    return projectTransitionResult(project, previousState, false, 'project failed schema validation', project);
  }
  const current = { ...parsedProject.data };

  if (event.type === 'task_blocked') {
    if (!event.taskId.trim()) {
      return projectTransitionResult(current, previousState, false, 'task_blocked requires a taskId', project);
    }
    if (current.state === 'done') {
      return projectTransitionResult(current, previousState, false, 'done project cannot receive task_blocked attention', project);
    }
    return projectTransitionResult(
      { ...current, attentionRequired: 'task_blocked', attentionTaskId: event.taskId },
      previousState,
      true,
      'project attentionRequired set to task_blocked',
      project,
    );
  }

  if (event.type === 'task_unblocked') {
    if (!event.taskId.trim()) {
      return projectTransitionResult(current, previousState, false, 'task_unblocked requires a taskId', project);
    }
    if (current.attentionRequired !== 'task_blocked') {
      return projectTransitionResult(current, previousState, false, 'project does not have task_blocked attention', project);
    }
    if (current.attentionTaskId !== event.taskId) {
      return projectTransitionResult(current, previousState, false, 'task_unblocked does not match the blocked task', project);
    }
    const nextProject = { ...current };
    delete nextProject.attentionRequired;
    delete nextProject.attentionTaskId;
    return projectTransitionResult(
      nextProject,
      previousState,
      true,
      'project attentionRequired cleared by task_unblocked',
      project,
    );
  }

  if (
    event.type === 'request_user' ||
    event.type === 'escalate' ||
    event.type === 'transport_failure'
  ) {
    if (current.exceptionState) {
      return projectTransitionResult(current, previousState, false, 'project is already interrupted', project);
    }
    if (current.state === 'done') {
      return projectTransitionResult(current, previousState, false, 'done project cannot be interrupted', project);
    }
    if (event.type === 'request_user' && (!event.actorAgentId || event.actorLevel !== 'commander')) {
      return projectTransitionResult(current, previousState, false, 'waiting_for_user is commander-only', project);
    }
    if (event.type === 'escalate' && (!event.actorAgentId || event.actorLevel === 'commander')) {
      return projectTransitionResult(current, previousState, false, 'project escalation requires a non-commander actor', project);
    }
    const exceptionState: TaskInterruptionStateV2 =
      event.type === 'request_user'
        ? 'waiting_for_user'
        : event.type === 'escalate'
          ? 'escalated'
          : 'failed_transport';
    return projectTransitionResult(
      { ...current, exceptionState, resumeState: current.state },
      previousState,
      true,
      `${exceptionState} is an independent project interruption state`,
      project,
    );
  }

  if (event.type === 'resume') {
    if (!current.exceptionState || !current.resumeState) {
      return projectTransitionResult(current, previousState, false, 'project is not interrupted', project);
    }
    if (current.resumeState === 'done') {
      return projectTransitionResult(current, previousState, false, 'project cannot resume into done', project);
    }
    const resumedProject: ProjectV2 = { ...current, state: current.resumeState };
    delete resumedProject.exceptionState;
    delete resumedProject.resumeState;
    return projectTransitionResult(resumedProject, previousState, true, 'project resumed', project);
  }

  if (current.exceptionState) {
    return projectTransitionResult(current, previousState, false, 'interrupted project requires resume', project);
  }

  if (event.type === 'user_accepted') {
    const parsedAcceptance = UserAcceptanceRecordSchema.safeParse(event.acceptance);
    if (!parsedAcceptance.success) {
      return projectTransitionResult(current, previousState, false, 'user acceptance failed schema validation', project);
    }
    if (
      !evidence ||
      !isTrustedProofAuthority(evidence.authority) ||
      !evidence.authority.verifyUserAcceptance ||
      !evidence.authority.verifyUserAcceptance(parsedAcceptance.data)
    ) {
      return projectTransitionResult(current, previousState, false, 'user acceptance signature is not trusted', project);
    }
    if (
      !parsedAcceptance.data.accepted ||
      parsedAcceptance.data.workflowId !== current.workflowId ||
      !parsedAcceptance.data.evidence.trim()
    ) {
      return projectTransitionResult(current, previousState, false, 'user acceptance is false, empty or for another workflow', project);
    }
    if (
      !evidence.expectedCommanderAgentId ||
      parsedAcceptance.data.commanderAgentId !== evidence.expectedCommanderAgentId
    ) {
      return projectTransitionResult(current, previousState, false, 'user acceptance commander does not match the expected commander', project);
    }
    if (
      !evidence.expectedProjectArtifactHash ||
      parsedAcceptance.data.projectArtifactHash !== evidence.expectedProjectArtifactHash
    ) {
      return projectTransitionResult(current, previousState, false, 'user acceptance does not bind the expected project artifact', project);
    }
  }

  const transitions: Partial<
    Record<ProjectStateV2, Partial<Record<ProjectTransitionEventV2['type'], ProjectStateV2>>>
  > = {
    draft: { start_planning: 'planning' },
    planning: { submit_plan: 'plan_reviewing' },
    plan_reviewing: { approve_plan: 'awaiting_user_approval' },
    awaiting_user_approval: { user_approved: 'dispatching_departments' },
    dispatching_departments: { dispatch_complete: 'collecting_active_departments' },
    collecting_active_departments: {
      departments_complete: 'project_integration_plan_reviewing',
    },
    project_integration_plan_reviewing: { integration_plan_approved: 'project_integrating' },
    project_integrating: { integration_complete: 'project_integration_reviewing' },
    project_integration_reviewing: { integration_approved: 'commander_final_validation' },
    commander_final_validation: { final_validated: 'awaiting_user_acceptance' },
    awaiting_user_acceptance: { user_accepted: 'done' },
  };

  const nextState = transitions[current.state]?.[event.type];
  if (!nextState) {
    return projectTransitionResult(
      current,
      previousState,
      false,
      `invalid project transition ${current.state} -> ${event.type}`,
    );
  }

  const nextProject: ProjectV2 = {
    ...current,
    state: nextState,
  };
  delete nextProject.exceptionState;
  delete nextProject.resumeState;
  return projectTransitionResult(nextProject, previousState, true, `transitioned by ${event.type}`, project);
}

export function applyReviewResultV2(
  task: TaskV2,
  review: ReviewDecisionV2,
  retryBudget?: number,
  sourceTask?: TaskV2,
  evidence?: TaskTransitionEvidence,
): TaskTransitionResult {
  return executeTaskTransition(task, evidence, () =>
    applyReviewResultV2Internal(task, review, retryBudget, sourceTask, evidence),
  );
}

export function transitionTaskV2(
  task: TaskV2,
  event: TaskTransitionEventV2,
  evidence?: TaskTransitionEvidence,
): TaskTransitionResult {
  return executeTaskTransition(task, evidence, () =>
    transitionTaskV2Internal(task, event, evidence),
  );
}

export function adjudicateBlockedV2(
  task: TaskV2,
  adjudication: CommanderAdjudication,
  commanderAgentId: string,
  evidence?: TaskTransitionEvidence,
): TaskTransitionResult {
  return executeTaskTransition(task, evidence, () =>
    adjudicateBlockedV2Internal(task, adjudication, commanderAgentId, evidence),
  );
}

export function transitionProjectV2(
  project: ProjectV2,
  event: ProjectTransitionEventV2,
  evidence?: ProjectTransitionEvidence,
): ProjectTransitionResult {
  return executeProjectTransition(project, evidence, () =>
    transitionProjectV2Internal(project, event, evidence),
  );
}
