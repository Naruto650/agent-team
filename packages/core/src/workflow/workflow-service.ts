import { assertWriteScopePaths, normalizePath } from '@agent-team/shared';
import { ReviewDecisionSchema, type ReviewDecision } from '@agent-team/shared';
import type { JsonProjectStore } from '../store/json-store.js';
import { assertCanComplete, leafTasks } from './gates.js';
import { validateWorkflowPlan } from './plan-validator.js';
import type {
  IntegrationInput,
  IntegrationRecord,
  ReviewRecord,
  TaskHandoff,
  WorkflowPlan,
  WorkflowRecord,
  WorkflowTask,
} from './types.js';

let sequence = 0;

function assertValidReviewDecision(decision: ReviewDecision): void {
  const parsed = ReviewDecisionSchema.safeParse(decision);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const location = issue?.path.length ? `${issue.path.join('.')}: ` : '';
    throw new Error(`invalid review decision: ${location}${issue?.message ?? 'invalid input'}`);
  }
}

function now(): string {
  return new Date().toISOString();
}

function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${String(sequence).padStart(4, '0')}`;
}

export class WorkflowService {
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(private readonly store: JsonProjectStore) {}

  async createWorkflow(goal: string, plan: WorkflowPlan): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.createWorkflowLocked(goal, plan));
  }

  private async createWorkflowLocked(goal: string, plan: WorkflowPlan): Promise<WorkflowRecord> {
    validateWorkflowPlan(plan);
    await this.store.init();
    const existing = await this.store.readWorkflow();
    if (existing) {
      throw new Error('workflow already exists');
    }

    const createdAt = now();
    const workflowId = nextId('WF');
    const workflow: WorkflowRecord = {
      id: workflowId,
      goal,
      status: 'awaiting_approval',
      plan: {
        ...plan,
        tasks: plan.tasks ?? [],
      },
      tasks: (plan.tasks ?? []).map((task) => ({
        ...task,
        workflowId,
        status: 'pending',
      })),
      contracts: plan.contracts,
      reviews: [],
      reworkRequests: [],
      integrations: [],
      createdAt,
      updatedAt: createdAt,
    };

    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.created', { goal });
    return workflow;
  }

  async approveWorkflow(): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.approveWorkflowLocked());
  }

  private async approveWorkflowLocked(): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    if (workflow.status !== 'awaiting_approval') {
      throw new Error('workflow is not awaiting approval');
    }

    workflow.status = 'running';
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.approved');
    return workflow;
  }

  async completeTask(taskId: string, handoff: TaskHandoff): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.completeTaskLocked(taskId, handoff));
  }

  private async completeTaskLocked(taskId: string, handoff: TaskHandoff): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    if (workflow.status !== 'running' && workflow.status !== 'reviewing') {
      throw new Error('workflow is not running');
    }

    const task = workflow.tasks.find((item) => item.id === taskId);
    if (!task) {
      throw new Error(`task not found: ${taskId}`);
    }

    for (const dependency of task.dependencies) {
      const upstream = workflow.tasks.find((item) => item.id === dependency);
      if (!upstream || upstream.status !== 'completed') {
        throw new Error(`dependency ${dependency} is not completed`);
      }
    }

    if (handoff.taskId !== taskId) throw new Error('handoff taskId does not match task');
    assertWriteScopePaths(handoff.changedFiles, task.writeScope);

    if (handoff.status === 'completed') {
      for (const required of task.evidenceRequired) {
        const present = required === 'agentArtsTraceId'
          ? Boolean(handoff.agentArts?.traceId)
          : handoff.evidence.some((item) => item.startsWith(`${required}:`));
        if (!present) throw new Error(`missing evidence ${required}`);
      }
    }

    const ownedFiles = new Set(handoff.changedFiles.map((file) => normalizePath(file)));
    for (const other of leafTasks(workflow)) {
      if (other.id === taskId) continue;
      const overlap = (other.handoff?.changedFiles ?? []).find((file) => ownedFiles.has(normalizePath(file)));
      if (overlap) throw new Error(`file already owned by ${other.id}: ${normalizePath(overlap)}`);
    }

    if (handoff.status === 'completed') task.status = 'completed';
    else if (handoff.status === 'blocked') task.status = 'blocked';
    else task.status = 'failed';
    task.handoff = handoff;
    task.completedAt = now();
    workflow.updatedAt = now();

    if (handoff.status === 'blocked') {
      workflow.status = 'blocked';
    } else if (workflow.tasks.every((item) => item.status === 'completed')) {
      workflow.status = 'reviewing';
    }

    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, handoff.status === 'blocked' ? 'task.blocked' : 'task.completed', {
      taskId,
      status: handoff.status,
    });
    if (handoff.status === 'blocked') {
      await this.emit(workflow, 'workflow.blocked', { reason: 'handoff blocked', taskId });
    }
    if (handoff.agentArts) {
      await this.emit(workflow, 'agentarts.run.completed', {
        taskId,
        agentId: handoff.agentArts.agentId,
        runtimeId: handoff.agentArts.runtimeId,
        traceId: handoff.agentArts.traceId,
        model: handoff.agentArts.model,
      });
    }
    return workflow;
  }

  async recordReview(decision: ReviewDecision): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.recordReviewLocked(decision));
  }

  private async recordReviewLocked(decision: ReviewDecision): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    this.assertMutable(workflow);
    assertValidReviewDecision(decision);
    if (decision.workflowId !== workflow.id) {
      throw new Error('review workflowId does not match workflow');
    }

    if (workflow.reviews.some((review) => review.id === decision.reviewId)) {
      throw new Error(`duplicate review id: ${decision.reviewId}`);
    }

    const task = workflow.tasks.find((item) => item.id === decision.taskId);
    if (!task) throw new Error(`task not found: ${decision.taskId}`);
    const currentAttempt = task.attempt ?? 0;
    if (decision.attempt !== currentAttempt) {
      throw new Error(`review attempt does not match task attempt: ${decision.attempt}`);
    }
    if (decision.result === 'failed' && !leafTasks(workflow).some((item) => item.id === task.id)) {
      throw new Error(`failed review must target an active leaf task: ${task.id}`);
    }
    const producers = new Set([
      task.ownerAgentId,
      ...(task.handoff?.agentArts?.agentId ? [task.handoff.agentArts.agentId] : []),
      ...decision.producerAgentIds,
    ]);
    if (producers.has(decision.reviewerAgentId)) {
      throw new Error('reviewer cannot be a producer');
    }

    const review: ReviewRecord = {
      id: decision.reviewId,
      scope: decision.scope,
      targetId: decision.targetId,
      result: decision.result,
      notes: decision.reason,
      criteria: decision.criteria,
      reviewerAgentId: decision.reviewerAgentId,
      createdAt: decision.createdAt,
    };
    workflow.reviews.push(review);
    workflow.reworkRequests.push(decision);

    if (decision.result === 'failed') {
      if (!decision.reworkOwner || !decision.reworkInstruction) {
        throw new Error('failed review requires rework owner and instruction');
      }
      const nextAttempt = currentAttempt + 1;
      if (nextAttempt > task.retryBudget) {
        workflow.status = 'blocked';
      } else {
        const rework: WorkflowTask = {
          ...task,
          id: `${task.id}-R${nextAttempt}`,
          ownerAgentId: decision.reworkOwner,
          prompt: `${task.prompt}\n\nRework instruction: ${decision.reworkInstruction}`,
          deliverable: `${task.deliverable}\n\nRework instruction: ${decision.reworkInstruction}`,
          acceptance: [...task.acceptance, decision.reworkInstruction],
          attempt: nextAttempt,
          reworkOf: task.id,
          status: 'pending',
        };
        delete rework.handoff;
        delete rework.completedAt;
        workflow.tasks.push(rework);
        workflow.status = 'running';
      }
    }

    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);

    if (decision.result === 'failed') {
      const nextAttempt = currentAttempt + 1;
      if (nextAttempt > task.retryBudget) {
        await this.emit(workflow, 'workflow.blocked', {
          reason: 'retry budget exhausted',
          taskId: task.id,
        });
      } else {
        await this.emit(workflow, 'task.rework_created', {
          taskId: task.id,
          reworkTaskId: `${task.id}-R${nextAttempt}`,
        });
      }
    }
    await this.emit(
      workflow,
      decision.result === 'passed' ? 'review.passed' : 'review.failed',
      {
        scope: decision.scope,
        targetId: decision.targetId,
        reviewId: decision.reviewId,
      },
    );
    return workflow;
  }

  async recordIntegration(input: IntegrationInput): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.recordIntegrationLocked(input));
  }

  private async recordIntegrationLocked(input: IntegrationInput): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    this.assertMutable(workflow);
    const integration: IntegrationRecord = {
      ...input,
      id: nextId('IG'),
      result: 'completed',
      createdAt: now(),
    };
    workflow.integrations.push(integration);
    workflow.status = input.scope === 'project' ? 'integrating' : workflow.status;
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'integration.completed', {
      scope: input.scope,
      targetId: input.targetId,
      notes: input.notes,
    });
    return workflow;
  }

  async requestAcceptance(): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.requestAcceptanceLocked());
  }

  private async requestAcceptanceLocked(): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    this.assertMutable(workflow);
    assertCanComplete({ ...workflow, acceptedAt: 'pending' });
    workflow.status = 'awaiting_user_acceptance';
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.acceptance_requested');
    return workflow;
  }

  async acceptWorkflow(result: 'accepted' | 'rejected', notes: string): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.acceptWorkflowLocked(result, notes));
  }

  private async acceptWorkflowLocked(
    result: 'accepted' | 'rejected',
    notes: string,
  ): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    if (workflow.status !== 'awaiting_user_acceptance') {
      throw new Error('workflow is not awaiting acceptance');
    }
    if (result === 'rejected') {
      workflow.status = 'blocked';
      workflow.updatedAt = now();
      await this.store.writeWorkflow(workflow);
      await this.emit(workflow, 'workflow.acceptance_rejected', { notes });
      return workflow;
    }

    workflow.acceptedAt = now();
    workflow.status = 'done';
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.completed', { notes });
    return workflow;
  }

  async completeWorkflow(): Promise<WorkflowRecord> {
    return this.enqueueMutation(() => this.completeWorkflowLocked());
  }

  private async completeWorkflowLocked(): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    this.assertMutable(workflow);
    if (workflow.status === 'draft' || workflow.status === 'awaiting_approval') {
      throw new Error('workflow requires approval before completion');
    }
    assertCanComplete(workflow);

    workflow.status = 'done';
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.completed');
    return workflow;
  }
  async read(): Promise<WorkflowRecord | null> {
    return this.store.readWorkflow();
  }

  private assertMutable(workflow: WorkflowRecord): void {
    if (workflow.status === 'blocked') throw new Error('workflow is blocked');
    if (workflow.status === 'done') throw new Error('workflow is done');
  }
  private enqueueMutation<T>(mutation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(() => mutation());
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async requireWorkflow(): Promise<WorkflowRecord> {
    const workflow = await this.store.readWorkflow();
    if (!workflow) {
      throw new Error('workflow not found');
    }
    return workflow;
  }

  private async emit(
    workflow: WorkflowRecord,
    type: string,
    payload: Record<string, unknown> = {},
  ): Promise<void> {
    const events = await this.store.readEvents();
    await this.store.appendEvent({
      eventId: `EV-${String(events.length + 1).padStart(4, '0')}`,
      type,
      ts: now(),
      workflowId: workflow.id,
      payload,
    });
  }
}
