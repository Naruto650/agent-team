import { assertWriteScopePaths, normalizePath } from '@agent-team/shared';
import type { JsonProjectStore } from '../store/json-store.js';
import { validateWorkflowPlan } from './plan-validator.js';
import type {
  IntegrationRecord,
  ReviewRecord,
  TaskHandoff,
  WorkflowPlan,
  WorkflowRecord,
} from './types.js';

let sequence = 0;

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
    for (const other of workflow.tasks) {
      if (other.id === taskId) continue;
      const overlap = (other.handoff?.changedFiles ?? []).find((file) => ownedFiles.has(normalizePath(file)));
      if (overlap) throw new Error(`file already owned by ${other.id}: ${normalizePath(overlap)}`);
    }

    task.status = handoff.status === 'completed' ? 'completed' : 'failed';
    task.handoff = handoff;
    task.completedAt = now();
    workflow.updatedAt = now();

    if (workflow.tasks.every((item) => item.status === 'completed')) {
      workflow.status = 'reviewing';
    }

    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'task.completed', { taskId, status: handoff.status });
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

  async recordReview(
    scope: ReviewRecord['scope'],
    targetId: string,
    result: ReviewRecord['result'],
    notes: string,
  ): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    const review: ReviewRecord = {
      id: nextId('RV'),
      scope,
      targetId,
      result,
      notes,
      createdAt: now(),
    };
    workflow.reviews.push(review);
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, result === 'passed' ? 'review.passed' : 'review.failed', {
      scope,
      targetId,
      notes,
    });
    return workflow;
  }

  async recordIntegration(
    scope: IntegrationRecord['scope'],
    targetId: string,
    notes: string,
  ): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    const integration: IntegrationRecord = {
      id: nextId('IG'),
      scope,
      targetId,
      result: 'completed',
      notes,
      createdAt: now(),
    };
    workflow.integrations.push(integration);
    workflow.status = scope === 'project' ? 'integrating' : workflow.status;
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'integration.completed', { scope, targetId, notes });
    return workflow;
  }

  async completeWorkflow(): Promise<WorkflowRecord> {
    const workflow = await this.requireWorkflow();
    if (workflow.status === 'draft' || workflow.status === 'awaiting_approval') {
      throw new Error('workflow requires approval before completion');
    }
    if (!workflow.tasks.every((task) => task.status === 'completed')) {
      throw new Error('all tasks must be completed');
    }

    const reviewScopes = new Set(workflow.reviews.filter((review) => review.result === 'passed').map((review) => review.scope));
    const integrationScopes = new Set(workflow.integrations.filter((item) => item.result === 'completed').map((item) => item.scope));
    if (!reviewScopes.has('team') || !reviewScopes.has('department') || !reviewScopes.has('final')) {
      throw new Error('workflow requires team, department and final review');
    }
    if (!integrationScopes.has('department') || !integrationScopes.has('project')) {
      throw new Error('workflow requires department and project integration');
    }

    workflow.status = 'done';
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.completed');
    return workflow;
  }

  async read(): Promise<WorkflowRecord | null> {
    return this.store.readWorkflow();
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