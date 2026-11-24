import type { WorkflowRecord, WorkflowTask } from './types.js';

export function leafTasks(workflow: WorkflowRecord): WorkflowTask[] {
  const parentIds = new Set(
    workflow.tasks
      .map((task) => task.reworkOf)
      .filter((reworkOf): reworkOf is string => Boolean(reworkOf)),
  );
  return workflow.tasks.filter((task) => !parentIds.has(task.id));
}

export function assertCanComplete(workflow: WorkflowRecord): void {
  const leaves = leafTasks(workflow);
  if (leaves.length === 0 || leaves.some((task) => task.status !== 'completed')) {
    throw new Error('all active tasks must be completed');
  }
  const reviews = new Set(
    workflow.reviews
      .filter((review) => review.result === 'passed')
      .map((review) => review.scope),
  );
  if (!reviews.has('team') || !reviews.has('department') || !reviews.has('final')) {
    throw new Error('workflow requires team, department and final review');
  }
  const integrations = new Set(
    workflow.integrations
      .filter((item) => item.result === 'completed')
      .map((item) => item.scope),
  );
  if (!integrations.has('department') || !integrations.has('project')) {
    throw new Error('workflow requires department and project integration');
  }
  if (!workflow.acceptedAt) {
    throw new Error('user acceptance required');
  }
}