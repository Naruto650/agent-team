import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { JsonProjectStore } from '../src/store/json-store.js';
import { WorkflowService } from '../src/workflow/workflow-service.js';
import type { TaskHandoff, WorkflowPlan } from '../src/workflow/types.js';

const plan: WorkflowPlan = {
  title: 'Personal Site',
  summary: 'Build a personal site',
  contracts: [],
  departments: [{ id: 'engineering', name: '工程部', tasks: ['T-1'] }],
  tasks: [{
    id: 'T-1',
    department: 'engineering',
    team: '页面队',
    type: 'frontend',
    ownerAgentId: 'frontend-agent',
    goal: 'Build the homepage',
    prompt: 'Build it',
    inputs: ['DESIGN.md'],
    readScope: ['src/**'],
    writeScope: ['src/pages/**'],
    dependencies: [],
    contracts: [],
    deliverable: 'Working page',
    acceptance: ['build passes'],
    evidenceRequired: ['test-result'],
    retryBudget: 2,
    status: 'pending',
  }],
};

async function makeService() {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-workflow-'));
  const store = new JsonProjectStore(root);
  await store.init();
  return { store, service: new WorkflowService(store) };
}

function pendingHandoff(taskId: string): TaskHandoff {
  return {
    taskId,
    status: 'completed',
    summary: 'done',
    changedFiles: ['src/pages/index.ts'],
    evidence: ['test-result:vitest'],
    decisions: [],
    risks: [],
  };
}

function passReview(scope: 'team' | 'department' | 'final', targetId: string, workflowId: string) {
  return {
    reviewId: `RV-${scope}`,
    workflowId,
    taskId: 'T-1',
    scope,
    targetId,
    reviewerAgentId: 'review-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'passed' as const,
    criteria: [{ id: 'acceptance', passed: true, evidence: 'test-result:vitest' }],
    reason: 'all criteria passed',
    attempt: 0,
    createdAt: '2026-11-24T13:00:00+08:00',
  };
}
function failedReview(
  workflowId: string,
  taskId: string,
  reviewId: string,
  attempt: number,
  targetId = taskId,
) {
  return {
    reviewId,
    workflowId,
    taskId,
    scope: 'team' as const,
    targetId,
    reviewerAgentId: 'review-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'failed' as const,
    criteria: [{ id: 'build', passed: false, evidence: 'build failed' }],
    reason: 'build failed',
    reworkOwner: 'rework-agent',
    reworkInstruction: 'Fix routing and build',
    attempt,
    createdAt: '2026-11-24T13:00:00+08:00',
  };
}
function twoTaskPlan(): WorkflowPlan {
  const sharedPlan = structuredClone(plan);
  sharedPlan.tasks!.push({
    ...structuredClone(plan.tasks![0]!),
    id: 'T-2',
    ownerAgentId: 'backend-agent',
  });
  sharedPlan.departments[0]!.tasks.push('T-2');
  return sharedPlan;
}

describe('WorkflowService', () => {
  it('blocks completion before approval and reaches done after required gates', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Build a personal site', plan);

    await expect(service.completeWorkflow()).rejects.toThrow('approval');

    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    });
    await service.recordReview(passReview('final', 'project', workflow.id));

    await service.requestAcceptance();
    const done = await service.acceptWorkflow('accepted', 'user accepted');
    expect(done.status).toBe('done');
    expect(done.reviews).toHaveLength(3);
    expect(done.integrations).toHaveLength(2);
  });

  it('persists task handoffs and updates status', async () => {
    const { service, store } = await makeService();
    await service.createWorkflow('Build a personal site', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    const saved = await store.readWorkflow();
    expect(saved?.tasks[0]?.status).toBe('completed');
    expect(saved?.tasks[0]?.handoff?.summary).toBe('done');
  });

  it('records AgentArts execution metadata and emits a trace event', async () => {
    const { service, store } = await makeService();
    await service.createWorkflow('Build a personal site', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: {
        agentId: 'agent-1',
        runtimeId: 'runtime-1',
        traceId: 'trace-1',
        model: 'model-1',
        usage: { inputTokens: 10, outputTokens: 20 },
      },
    });

    const saved = await store.readWorkflow();
    expect(saved?.tasks[0]?.handoff?.agentArts?.traceId).toBe('trace-1');
    const events = await store.readEvents();
    expect(events.some((event) => event.type === 'agentarts.run.completed' && event.payload.traceId === 'trace-1')).toBe(true);
  });

  it('validates the plan before creating a workflow', async () => {
    const { service } = await makeService();
    const invalidPlan = structuredClone(plan);
    invalidPlan.tasks![0]!.ownerAgentId = '';

    await expect(service.createWorkflow('Invalid build', invalidPlan)).rejects.toThrow('ownerAgentId');
    expect(await service.read()).toBeNull();
  });

  it('persists every task with the generated workflow id', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Generated id build', plan);

    expect(workflow.tasks[0]?.workflowId).toBe(workflow.id);
  });

  it('rejects a task whose dependency is incomplete', async () => {
    const { service } = await makeService();
    const gatedPlan = structuredClone(plan);
    gatedPlan.tasks!.push({
      ...structuredClone(plan.tasks![0]!),
      id: 'T-2',
      ownerAgentId: 'backend-agent',
      dependencies: ['T-1'],
    });
    gatedPlan.departments[0]!.tasks.push('T-2');
    await service.createWorkflow('Gated build', gatedPlan);
    await service.approveWorkflow();
    await expect(service.completeTask('T-2', pendingHandoff('T-2'))).rejects.toThrow('dependency T-1 is not completed');
  });

  it('rejects files outside the task write scope', async () => {
    const { service } = await makeService();
    await service.createWorkflow('Scoped build', plan);
    await service.approveWorkflow();
    await expect(service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      changedFiles: ['src/admin/index.ts'],
    })).rejects.toThrow('outside write scope');
  });

  it('rejects a completed handoff without required evidence', async () => {
    const { service } = await makeService();
    await service.createWorkflow('Evidence build', plan);
    await service.approveWorkflow();
    await expect(service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      evidence: [],
    })).rejects.toThrow('missing evidence test-result');
  });

  it('rejects changed files already owned by another task', async () => {
    const { service } = await makeService();
    await service.createWorkflow('Shared file build', twoTaskPlan());
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    await expect(service.completeTask('T-2', pendingHandoff('T-2'))).rejects.toThrow('file already owned by T-1');
  });

  it.each([
    ['failed', 'failed', 'running'],
    ['blocked', 'blocked', 'blocked'],
  ] as const)(
    'records a %s handoff with empty completed-deliverable evidence',
    async (handoffStatus, taskStatus, workflowStatus) => {
      const { service, store } = await makeService();
      await service.createWorkflow('Failure evidence build', plan);
      await service.approveWorkflow();

      await service.completeTask('T-1', {
        ...pendingHandoff('T-1'),
        status: handoffStatus,
        evidence: [],
      });

      const saved = await store.readWorkflow();
      expect(saved?.tasks[0]?.status).toBe(taskStatus);
      expect(saved?.tasks[0]?.handoff?.status).toBe(handoffStatus);
      expect(saved?.tasks[0]?.handoff?.evidence).toEqual([]);
      expect(saved?.status).toBe(workflowStatus);
    },
  );

  it('blocks a workflow for a blocked handoff without creating rework', async () => {
    const { service, store } = await makeService();
    await service.createWorkflow('Blocked handoff build', plan);
    await service.approveWorkflow();

    const state = await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      status: 'blocked',
      evidence: [],
      risks: ['upstream dependency unavailable'],
    });

    expect(state.status).toBe('blocked');
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0]?.status).toBe('blocked');
    expect(state.reworkRequests).toHaveLength(0);
    const events = await store.readEvents();
    expect(events.some((event) => event.type === 'task.blocked' && event.payload.status === 'blocked')).toBe(true);
    expect(events.some((event) => event.type === 'workflow.blocked' && event.payload.reason === 'handoff blocked')).toBe(true);
  });

  it('serializes concurrent workflow creation', async () => {
    const { service, store } = await makeService();

    const results = await Promise.allSettled([
      service.createWorkflow('First workflow', plan),
      service.createWorkflow('Second workflow', plan),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject({
      message: 'workflow already exists',
    });
    const events = await store.readEvents();
    expect(events.filter((event) => event.type === 'workflow.created')).toHaveLength(1);
  });

  it('serializes concurrent workflow approval', async () => {
    const { service, store } = await makeService();
    await service.createWorkflow('Approval serialization', plan);

    const results = await Promise.allSettled([
      service.approveWorkflow(),
      service.approveWorkflow(),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject({
      message: 'workflow is not awaiting approval',
    });
    const events = await store.readEvents();
    expect(events.filter((event) => event.type === 'workflow.approved')).toHaveLength(1);
  });

  it('serializes concurrent handoffs and rejects duplicate ownership', async () => {
    const { service, store } = await makeService();
    await service.createWorkflow('Concurrent file build', twoTaskPlan());
    await service.approveWorkflow();

    const results = await Promise.allSettled([
      service.completeTask('T-1', pendingHandoff('T-1')),
      service.completeTask('T-2', pendingHandoff('T-2')),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected).toBeDefined();
    expect(String(rejected?.reason)).toContain('file already owned by');

    const saved = await store.readWorkflow();
    expect(saved?.tasks).toHaveLength(2);
    expect(saved?.tasks.filter((task) => task.status === 'completed')).toHaveLength(1);
    expect(saved?.tasks.filter((task) => task.status === 'pending')).toHaveLength(1);
  });

  it('rejects canonical-equivalent changed files owned by another task', async () => {
    const { service } = await makeService();
    await service.createWorkflow('Canonical file build', twoTaskPlan());
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    await expect(service.completeTask('T-2', {
      ...pendingHandoff('T-2'),
      changedFiles: ['src\\pages\\index.ts'],
    })).rejects.toThrow('file already owned by T-1');
  });
  it('rejects a review written by the task producer', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Review independence', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });

    await expect(service.recordReview({
      reviewId: 'RV-1',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'frontend-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'passed',
      criteria: [{ id: 'build', passed: true, evidence: 'test-result:vitest' }],
      reason: 'looks good',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    })).rejects.toThrow('reviewer cannot be a producer');
  });

  it('rejects a malformed passed review before mutating workflow state', async () => {
    const { service, store } = await makeService();
    const workflow = await service.createWorkflow('Review validation', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));
    const before = await store.readWorkflow();

    await expect(service.recordReview({
      ...passReview('team', 'T-1', workflow.id),
      criteria: [{ id: 'build', passed: false, evidence: 'test-result:failed' }],
    })).rejects.toThrow('passed review requires all criteria to pass');

    expect(await store.readWorkflow()).toEqual(before);
  });
  it('rejects a failed review without rework fields before mutating workflow state', async () => {
    const { service, store } = await makeService();
    const workflow = await service.createWorkflow('Review validation', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));
    const before = await store.readWorkflow();
    const invalidReview = { ...failedReview(workflow.id, 'T-1', 'RV-invalid-rework', 0) };
    delete (invalidReview as { reworkOwner?: string }).reworkOwner;
    delete (invalidReview as { reworkInstruction?: string }).reworkInstruction;

    await expect(service.recordReview(invalidReview)).rejects.toThrow('invalid review decision');

    expect(await store.readWorkflow()).toEqual(before);
  });
  it('creates a rework task after a failed review', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Rework path', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    const state = await service.recordReview({
      reviewId: 'RV-1',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'build', passed: false, evidence: 'build failed' }],
      reason: 'build failed',
      reworkOwner: 'frontend',
      reworkInstruction: 'Fix the build',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    });

    expect(state.tasks.map((task) => task.id)).toContain('T-1-R1');
    expect(state.tasks.find((task) => task.id === 'T-1-R1')?.reworkOf).toBe('T-1');
    expect(state.status).toBe('running');
  });

  it('requires user acceptance before done', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Acceptance', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    });
    await service.recordReview(passReview('final', 'project', workflow.id));

    await expect(service.completeWorkflow()).rejects.toThrow('user acceptance required');
    await expect(service.requestAcceptance()).resolves.toMatchObject({ status: 'awaiting_user_acceptance' });
    const accepted = await service.acceptWorkflow('accepted', 'competition demo accepted');
    expect(accepted.status).toBe('done');
    expect(accepted.acceptedAt).toBeTruthy();
  });  it('blocks a workflow when a failed review exceeds the retry budget', async () => {
    const { service, store } = await makeService();
    const noRetryPlan = structuredClone(plan);
    noRetryPlan.tasks![0]!.retryBudget = 0;
    const workflow = await service.createWorkflow('Retry budget', noRetryPlan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    const state = await service.recordReview({
      reviewId: 'RV-1',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'build', passed: false, evidence: 'build failed' }],
      reason: 'build failed',
      reworkOwner: 'frontend',
      reworkInstruction: 'Fix the build',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    });

    expect(state.status).toBe('blocked');
    expect(state.tasks).toHaveLength(1);
    const events = await store.readEvents();
    expect(events.some((event) => event.type === 'workflow.blocked' && event.payload.reason === 'retry budget exhausted')).toBe(true);
  });

  it('allows a rework task to own the original changed files', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Rework completion', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));
    await service.recordReview({
      reviewId: 'RV-1',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'build', passed: false, evidence: 'build failed' }],
      reason: 'build failed',
      reworkOwner: 'frontend',
      reworkInstruction: 'Fix the build',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    });

    const state = await service.completeTask('T-1-R1', pendingHandoff('T-1-R1'));
    expect(state.tasks.find((task) => task.id === 'T-1-R1')?.status).toBe('completed');
    expect(state.status).toBe('reviewing');
  });

  it('rejects a requested acceptance when gates are incomplete', async () => {
    const { service } = await makeService();
    await service.createWorkflow('Acceptance gates', plan);
    await service.approveWorkflow();

    await expect(service.requestAcceptance()).rejects.toThrow('all active tasks must be completed');
    const saved = await service.read();
    expect(saved?.status).toBe('running');
  });

  it('blocks user-rejected workflows', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Acceptance rejection', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    });
    await service.recordReview(passReview('final', 'project', workflow.id));
    await service.requestAcceptance();

    const rejected = await service.acceptWorkflow('rejected', 'not accepted');
    expect(rejected.status).toBe('blocked');
    expect(rejected.acceptedAt).toBeUndefined();
  });

  it('persists structured review and integration records', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Structured records', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    const review = await service.recordReview(passReview('team', 'T-1', workflow.id));
    const integration = await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });

    expect(review.reviews[0]).toMatchObject({
      id: 'RV-team',
      criteria: [{ id: 'acceptance', passed: true, evidence: 'test-result:vitest' }],
      reviewerAgentId: 'review-agent',
    });
    expect(review.reworkRequests[0]?.workflowId).toBe(workflow.id);
    expect(integration.integrations[0]).toMatchObject({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
      result: 'completed',
    });
  });  it('does not reopen a blocked workflow for acceptance', async () => {
    const { service } = await makeService();
    const noRetryPlan = structuredClone(plan);
    noRetryPlan.tasks![0]!.retryBudget = 0;
    const workflow = await service.createWorkflow('Blocked acceptance', noRetryPlan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    });
    await service.recordReview(passReview('final', 'project', workflow.id));
    await service.recordReview(failedReview(workflow.id, 'T-1', 'RV-block', 0, 'project'));

    await expect(service.requestAcceptance()).rejects.toThrow('workflow is blocked');
    await expect(service.acceptWorkflow('accepted', 'reopen blocked workflow')).rejects.toThrow('workflow is not awaiting acceptance');
    const saved = await service.read();
    expect(saved?.status).toBe('blocked');
    expect(saved?.acceptedAt).toBeUndefined();
  });

  it('does not reopen a completed workflow for acceptance', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Done acceptance', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    });
    await service.recordReview(passReview('final', 'project', workflow.id));
    await service.requestAcceptance();
    await service.acceptWorkflow('accepted', 'user accepted');

    await expect(service.requestAcceptance()).rejects.toThrow('workflow is done');
    await expect(service.acceptWorkflow('accepted', 'reopen done workflow')).rejects.toThrow('workflow is not awaiting acceptance');
    const saved = await service.read();
    expect(saved?.status).toBe('done');
  });

  it('routes rework to the declared owner and instruction', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Rework routing', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    const state = await service.recordReview(failedReview(workflow.id, 'T-1', 'RV-rework', 0));
    const rework = state.tasks.find((task) => task.id === 'T-1-R1');

    expect(rework?.ownerAgentId).toBe('rework-agent');
    expect(rework?.prompt).toContain('Fix routing and build');
    expect(rework?.deliverable).toContain('Fix routing and build');
    expect(rework?.acceptance).toContain('Fix routing and build');
  });

  it('rejects duplicate, historical, and stale failed reviews', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Review routing', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));

    const first = await service.recordReview(failedReview(workflow.id, 'T-1', 'RV-1', 0));
    expect(first.tasks.map((task) => task.id)).toEqual(['T-1', 'T-1-R1']);

    await expect(service.recordReview(failedReview(workflow.id, 'T-1', 'RV-1', 0)))
      .rejects.toThrow('duplicate review id: RV-1');
    await expect(service.recordReview(failedReview(workflow.id, 'T-1', 'RV-2', 0)))
      .rejects.toThrow('failed review must target an active leaf task: T-1');
    await expect(service.recordReview(failedReview(workflow.id, 'T-1-R1', 'RV-3', 0)))
      .rejects.toThrow('review attempt does not match task attempt');

    const second = await service.recordReview(failedReview(workflow.id, 'T-1-R1', 'RV-4', 1));
    expect(second.tasks.map((task) => task.id)).toEqual(['T-1', 'T-1-R1', 'T-1-R1-R2']);
    expect(second.tasks.find((task) => task.id === 'T-1-R1-R2')?.attempt).toBe(2);
    expect(second.tasks.find((task) => task.id === 'T-1-R1-R2')?.reworkOf).toBe('T-1-R1');
    expect(second.tasks.filter((task) => task.id === 'T-1-R1')).toHaveLength(1);
  });
  it('prevents the blocked-to-done integration bypass', async () => {
    const { service } = await makeService();
    const noRetryPlan = structuredClone(plan);
    noRetryPlan.tasks![0]!.retryBudget = 0;
    const workflow = await service.createWorkflow('Blocked integration bypass', noRetryPlan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordReview(passReview('final', 'project', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordReview(failedReview(workflow.id, 'T-1', 'RV-block', 0, 'project'));

    await expect(service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    })).rejects.toThrow('workflow is blocked');
    await expect(service.requestAcceptance()).rejects.toThrow('workflow is blocked');
    await expect(service.acceptWorkflow('accepted', 'reopen blocked workflow')).rejects.toThrow('workflow is not awaiting acceptance');
    await expect(service.recordReview(passReview('team', 'T-1', workflow.id))).rejects.toThrow('workflow is blocked');

    const saved = await service.read();
    expect(saved?.status).toBe('blocked');
    expect(saved?.integrations).toHaveLength(1);
    expect(saved?.acceptedAt).toBeUndefined();
  });

  it('rejects review and integration mutations after completion', async () => {
    const { service } = await makeService();
    const workflow = await service.createWorkflow('Done mutation guard', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      ...pendingHandoff('T-1'),
      agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
    });
    await service.recordReview(passReview('team', 'T-1', workflow.id));
    await service.recordReview(passReview('department', 'engineering', workflow.id));
    await service.recordIntegration({
      scope: 'department',
      targetId: 'engineering',
      inputs: ['T-1'],
      conflicts: [],
      evidence: ['test-result:department'],
      notes: 'department merged',
    });
    await service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'project merged',
    });
    await service.recordReview(passReview('final', 'project', workflow.id));
    await service.requestAcceptance();
    await service.acceptWorkflow('accepted', 'user accepted');

    await expect(service.recordIntegration({
      scope: 'project',
      targetId: 'all',
      inputs: ['engineering'],
      conflicts: [],
      evidence: ['test-result:project'],
      notes: 'post-completion integration',
    })).rejects.toThrow('workflow is done');
    await expect(service.recordReview(passReview('team', 'T-1', workflow.id))).rejects.toThrow('workflow is done');

    const saved = await service.read();
    expect(saved?.status).toBe('done');
    expect(saved?.reviews).toHaveLength(3);
    expect(saved?.integrations).toHaveLength(2);
  });
});
