import type {
  CommanderAdjudication,
  ReviewDecisionV2,
} from '@agent-team/shared';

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
}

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
  projectAttentionRequired?: 'task_blocked' | undefined;
}

export interface ProjectTransitionResult {
  project: ProjectV2;
  state: ProjectStateV2;
  previousState: ProjectStateV2;
  nextState: ProjectStateV2;
  accepted: boolean;
  changed: boolean;
  reason: string;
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
  | { type: 'user_accepted' }
  | { type: 'request_user'; actorAgentId: string; actorLevel: 'commander' | 'department' | 'team' }
  | { type: 'escalate'; actorAgentId: string; actorLevel: 'commander' | 'department' | 'team' }
  | { type: 'transport_failure' }
  | { type: 'resume' }
  | { type: 'task_blocked'; taskId: string };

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
    projectAttentionRequired?: 'task_blocked';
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
    projectAttentionRequired: options.projectAttentionRequired,
  };
}

function clearInterruption(task: TaskV2): TaskV2 {
  const next = { ...task };
  delete next.exceptionState;
  delete next.resumeState;
  return next;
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

function failIntegration(task: TaskV2, budget: number): TaskTransitionResult {
  const previousState = task.state;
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
  });
}

function failIntegrationSource(
  task: TaskV2,
  review: ReviewDecisionV2,
  sourceTask: TaskV2 | undefined,
): TaskTransitionResult {
  const previousState = task.state;
  if (
    !sourceTask ||
    !review.sourceTaskId ||
    sourceTask.taskId !== review.sourceTaskId ||
    (sourceTask.agentId && review.sourceAgentId && sourceTask.agentId !== review.sourceAgentId)
  ) {
    return transitionResult(
      task,
      previousState,
      false,
      'source failure requires the concrete source task and matching source owner evidence',
    );
  }

  const nextAttempt = sourceTask.attempt + 1;
  const sourceBudget = sourceTask.retryBudget;
  const updatedSource: TaskV2 =
    nextAttempt > sourceBudget
      ? {
          ...clearInterruption(sourceTask),
          state: 'blocked',
          attempt: nextAttempt,
          blockedReason: `source retry budget exhausted: next attempt ${nextAttempt} > ${sourceBudget}`,
        }
      : {
          ...clearInterruption(sourceTask),
          state: 'artifact_rework_required',
          attempt: nextAttempt,
        };
  delete updatedSource.blockedReason;
  if (updatedSource.state === 'blocked') {
    updatedSource.blockedReason = `source retry budget exhausted: next attempt ${nextAttempt} > ${sourceBudget}`;
  }

  const integrationTask: TaskV2 = {
    ...clearInterruption(task),
    state: 'source_rework_required',
  };
  delete integrationTask.blockedReason;
  return transitionResult(
    integrationTask,
    previousState,
    true,
    'source failure returned to the source agent and consumed source retry budget',
    {
      reworkRequired: true,
      reworkState: 'source_rework_required',
      sourceTask: updatedSource,
      ...(updatedSource.state === 'blocked'
        ? { projectAttentionRequired: 'task_blocked' as const }
        : {}),
    },
  );
}

export function applyReviewResultV2(
  task: TaskV2,
  review: ReviewDecisionV2,
  retryBudget?: number,
  sourceTask?: TaskV2,
): TaskTransitionResult {
  const previousState = task.state;
  if (review.taskId !== task.taskId || review.workflowId !== task.workflowId) {
    return transitionResult(task, previousState, false, 'review does not belong to this task');
  }
  if (task.state === 'blocked') {
    return transitionResult(
      task,
      previousState,
      false,
      'blocked tasks require commander review and cannot be changed by review output',
    );
  }
  const reviewedAttempt =
    review.stage === 'integration' ? review.integrationAttempt : review.attempt;
  const currentAttempt =
    review.stage === 'integration' ? task.integrationAttempt : task.attempt;
  if (reviewedAttempt !== currentAttempt) {
    return transitionResult(
      task,
      previousState,
      false,
      `review attempt ${reviewedAttempt ?? 'missing'} does not match task attempt ${currentAttempt ?? 'missing'}`,
    );
  }
  if (
    review.stage === 'integration' &&
    review.taskScope !==
      (task.scope === 'department_integration'
        ? 'department_integration'
        : task.scope === 'project_integration'
          ? 'project_integration'
          : 'task')
  ) {
    return transitionResult(task, previousState, false, 'integration review task scope does not match task scope');
  }

  const taskBudget = retryBudget ?? task.retryBudget;
  if (review.result === 'FAIL') {
    if (review.stage === 'plan') {
      return failPlan(task, taskBudget);
    }
    if (review.stage === 'artifact') {
      return failArtifact(task, taskBudget);
    }
    if (review.failureClass === 'merge_operation') {
      return failIntegration(task, task.integrationRetryBudget ?? taskBudget);
    }
    if (review.failureClass === 'source_content' || review.failureClass === 'source_contract') {
      return failIntegrationSource(task, review, sourceTask);
    }
    return transitionResult(task, previousState, false, 'integration FAIL requires a supported failureClass');
  }

  const passState: TaskStateV2 =
    review.stage === 'plan'
      ? 'plan_approved'
      : review.stage === 'artifact'
        ? 'artifact_approved'
        : 'integration_approved_stamped';
  const passedTask: TaskV2 = {
    ...clearInterruption(task),
    state: passState,
  };
  delete passedTask.blockedReason;
  return transitionResult(passedTask, previousState, true, `${review.stage} review passed`);
}

export function transitionTaskV2(
  task: TaskV2,
  event: TaskTransitionEventV2,
): TaskTransitionResult {
  const previousState = task.state;
  const current = { ...task };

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
        nextState = 'artifact_approved';
      }
      break;
    case 'complete':
      if (
        current.state === 'artifact_approved' ||
        current.state === 'integration_approved_stamped'
      ) {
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

export function adjudicateBlockedV2(
  task: TaskV2,
  adjudication: CommanderAdjudication,
  commanderAgentId: string,
): TaskTransitionResult {
  const previousState = task.state;
  if (task.state !== 'commander_review') {
    return transitionResult(task, previousState, false, 'only commander_review tasks can be adjudicated');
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

export function transitionProjectV2(
  project: ProjectV2,
  event: ProjectTransitionEventV2,
): ProjectTransitionResult {
  const previousState = project.state;
  const current = { ...project };

  if (event.type === 'task_blocked') {
    if (!event.taskId.trim()) {
      return projectTransitionResult(current, previousState, false, 'task_blocked requires a taskId', project);
    }
    return projectTransitionResult(
      { ...current, attentionRequired: 'task_blocked' },
      previousState,
      true,
      'project attentionRequired set to task_blocked',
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

