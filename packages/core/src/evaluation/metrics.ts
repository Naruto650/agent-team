import type { WorkflowRecord } from '../workflow/types.js';

export interface CompetitionMetrics {
  tasks: number;
  completedTasks: number;
  reviews: number;
  failedReviews: number;
  reworks: number;
  integrations: number;
  traceEvidence: number;
  gateCompletion: number;
  durationMs: number;
}

export function calculateCompetitionMetrics(workflow: WorkflowRecord): CompetitionMetrics {
  const passedReviewScopes = new Set(
    workflow.reviews.filter((review) => review.result === 'passed').map((review) => review.scope),
  );
  const completedIntegrationScopes = new Set(
    workflow.integrations.filter((item) => item.result === 'completed').map((item) => item.scope),
  );

  return {
    tasks: workflow.tasks.length,
    completedTasks: workflow.tasks.filter((task) => task.status === 'completed').length,
    reviews: workflow.reviews.length,
    failedReviews: workflow.reviews.filter((review) => review.result === 'failed').length,
    reworks: workflow.tasks.filter((task) => Boolean(task.reworkOf)).length,
    integrations: workflow.integrations.length,
    traceEvidence: workflow.tasks.filter((task) => Boolean(task.handoff?.agentArts?.traceId)).length,
    gateCompletion: Math.min(1, (passedReviewScopes.size + completedIntegrationScopes.size) / 5),
    durationMs: Math.max(0, Date.parse(workflow.updatedAt) - Date.parse(workflow.createdAt)),
  };
}
