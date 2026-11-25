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
  | { type: 'request_user' }
  | { type: 'escalate' }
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
  | { type: 'request_user' }
  | { type: 'escalate' }
  | { type: 'transport_failure' }
  | { type: 'resume' };

function transitionResult(
  task: TaskV2,
  previousState: TaskStateV2,
  accepted: boolean,
  reason: string,
  options: {
    failedState?: TaskStateV2;
    reworkState?: TaskStateV2;
    reworkRequired?: boolean;
  } = {},
): TaskTransitionResult {
  return {
    task,
    state: task.state,
    previousState,
    nextState: task.state,
    accepted,
    changed: task.state !== previousState,
    blocked: task.state === 'blocked',
    reworkRequired: options.reworkRequired ?? false,
    reason,
    failedState: options.failedState,
    reworkState: options.reworkState,
    blockedReason: task.blockedReason,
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
    reworkState:
      task.scope === 'project_integration'
        ? 'integration_rework_required'
        : 'source_rework_required',
    reworkRequired: true,
  });
}

export function applyReviewResultV2(
  task: TaskV2,
  review: ReviewDecisionV2,
  retryBudget?: number,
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
  if (review.attempt !== task.attempt) {
    return transitionResult(
      task,
      previousState,
      false,
      `review attempt ${review.attempt} does not match task attempt ${task.attempt}`,
    );
  }

  const taskBudget = retryBudget ?? task.retryBudget;
  if (review.result === 'FAIL') {
    if (review.stage === 'plan') {
      return failPlan(task, taskBudget);
    }
    if (review.stage === 'artifact') {
      return failArtifact(task, taskBudget);
    }
    return failIntegration(task, task.integrationRetryBudget ?? taskBudget);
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
    const exceptionState: TaskInterruptionStateV2 =
      event.type === 'request_user'
        ? 'waiting_for_user'
        : event.type === 'escalate'
          ? 'escalated'
          : 'failed_transport';
    const interruptedTask: TaskV2 = {
      ...current,
      exceptionState,
      resumeState: current.resumeState ?? current.state,
    };
    return transitionResult(
      interruptedTask,
      previousState,
      true,
      `${exceptionState} is an independent interruption state`,
    );
  }

  if (event.type === 'resume') {
    if (!current.exceptionState) {
      return transitionResult(current, previousState, false, 'task is not interrupted');
    }
    const resumedTask: TaskV2 = {
      ...clearInterruption(current),
      state: current.resumeState ?? current.state,
    };
    return transitionResult(resumedTask, previousState, true, 'task resumed without consuming budget');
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
      nextState = 'cancelled';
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
): TaskTransitionResult {
  const previousState = task.state;
  if (task.state !== 'blocked') {
    return transitionResult(task, previousState, false, 'only blocked tasks can be adjudicated');
  }
  if (adjudication.taskId !== task.taskId) {
    return transitionResult(task, previousState, false, 'adjudication targets another task');
  }
  if (adjudication.blockedAfterAttempt !== task.attempt) {
    return transitionResult(
      task,
      previousState,
      false,
      'adjudication does not match the blocked attempt',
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
): ProjectTransitionResult {
  return {
    project,
    state: project.state,
    previousState,
    nextState: project.state,
    accepted,
    changed: project.state !== previousState,
    reason,
  };
}

export function transitionProjectV2(
  project: ProjectV2,
  event: ProjectTransitionEventV2,
): ProjectTransitionResult {
  const previousState = project.state;
  const current = { ...project };

  if (
    event.type === 'request_user' ||
    event.type === 'escalate' ||
    event.type === 'transport_failure'
  ) {
    const exceptionState: TaskInterruptionStateV2 =
      event.type === 'request_user'
        ? 'waiting_for_user'
        : event.type === 'escalate'
          ? 'escalated'
          : 'failed_transport';
    return projectTransitionResult(
      {
        ...current,
        exceptionState,
        resumeState: current.resumeState ?? current.state,
      },
      previousState,
      true,
      `${exceptionState} is an independent project interruption state`,
    );
  }

  if (event.type === 'resume') {
    if (!current.exceptionState) {
      return projectTransitionResult(current, previousState, false, 'project is not interrupted');
    }
    const resumedProject: ProjectV2 = {
      ...current,
      state: current.resumeState ?? current.state,
    };
    delete resumedProject.exceptionState;
    delete resumedProject.resumeState;
    return projectTransitionResult(resumedProject, previousState, true, 'project resumed');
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
  delete nextProject.attentionRequired;
  return projectTransitionResult(nextProject, previousState, true, `transitioned by ${event.type}`);
}

