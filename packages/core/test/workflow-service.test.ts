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
    workflowId: 'WF-DEMO',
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
    await service.createWorkflow('Build a personal site', plan);

    await expect(service.completeWorkflow()).rejects.toThrow('approval');

    await service.approveWorkflow();
    await service.completeTask('T-1', pendingHandoff('T-1'));
    await service.recordReview('team', 'T-1', 'passed', 'self-check');
    await service.recordReview('department', 'engineering', 'passed', 'department review');
    await service.recordIntegration('department', 'engineering', 'department merged');
    await service.recordIntegration('project', 'all', 'project merged');
    await service.recordReview('final', 'project', 'passed', 'final review');

    const done = await service.completeWorkflow();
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

  it.each(['failed', 'blocked'] as const)(
    'records a %s handoff with empty completed-deliverable evidence',
    async (status) => {
      const { service, store } = await makeService();
      await service.createWorkflow('Failure evidence build', plan);
      await service.approveWorkflow();

      await service.completeTask('T-1', {
        ...pendingHandoff('T-1'),
        status,
        evidence: [],
      });

      const saved = await store.readWorkflow();
      expect(saved?.tasks[0]?.status).toBe('failed');
      expect(saved?.tasks[0]?.handoff?.status).toBe(status);
      expect(saved?.tasks[0]?.handoff?.evidence).toEqual([]);
    },
  );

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
});
