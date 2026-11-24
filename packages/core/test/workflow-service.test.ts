import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { JsonProjectStore } from '../src/store/json-store.js';
import { WorkflowService } from '../src/workflow/workflow-service.js';
import type { WorkflowPlan } from '../src/workflow/types.js';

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
    writeScope: ['src/**'],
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

describe('WorkflowService', () => {
  it('blocks completion before approval and reaches done after required gates', async () => {
    const { service } = await makeService();
    await service.createWorkflow('Build a personal site', plan);

    await expect(service.completeWorkflow()).rejects.toThrow('approval');

    await service.approveWorkflow();
    await service.completeTask('T-1', {
      taskId: 'T-1',
      status: 'completed',
      summary: 'homepage done',
      changedFiles: ['src/index.ts'],
      evidence: ['build passed'],
      decisions: [],
      risks: [],
    });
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
    await service.completeTask('T-1', {
      taskId: 'T-1',
      status: 'completed',
      summary: 'done',
      changedFiles: [],
      evidence: [],
      decisions: [],
      risks: [],
    });

    const saved = await store.readWorkflow();
    expect(saved?.tasks[0]?.status).toBe('completed');
    expect(saved?.tasks[0]?.handoff?.summary).toBe('done');
  });

  it('records AgentArts execution metadata and emits a trace event', async () => {
    const { service, store } = await makeService();
    await service.createWorkflow('Build a personal site', plan);
    await service.approveWorkflow();
    await service.completeTask('T-1', {
      taskId: 'T-1',
      status: 'completed',
      summary: 'done',
      changedFiles: ['src/index.ts'],
      evidence: ['test:build'],
      decisions: [],
      risks: [],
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
});
