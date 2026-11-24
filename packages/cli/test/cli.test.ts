import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { JsonProjectStore, WorkflowService } from '@agent-team/core';
import { runCli } from '../src/commands.js';

const plan = {
  goal: 'Build a personal site',
  plan: {
    title: 'Personal Site',
    summary: 'Build a one-page site',
    contracts: [],
    departments: [{ id: 'engineering', name: '工程部', tasks: ['T-1'] }],
    tasks: [{
      id: 'T-1',
        department: 'engineering',
      team: '页面队',
      type: 'frontend',
      ownerAgentId: 'frontend-agent',
      goal: 'Build homepage',
      prompt: 'Build the homepage',
      inputs: ['DESIGN.md'],
      readScope: ['src/**'],
      writeScope: ['src/**'],
      dependencies: [],
      contracts: [],
      deliverable: 'Working page',
      acceptance: ['build passes'],
      evidenceRequired: ['fake'],
      retryBudget: 2,
      status: 'pending',
    }],
  },
};

describe('agent-team CLI', () => {
  it('initializes, plans, approves and runs the fake workflow', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-cli-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    const awaiting = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    expect(awaiting.status).toBe('awaiting_user_acceptance');
    expect(awaiting.tasks[0].status).toBe('completed');
    expect(output.join('\n')).toContain('awaiting user acceptance');

    const store = new JsonProjectStore(root);
    const service = new WorkflowService(store);
    const done = await service.acceptWorkflow('accepted', 'CLI test user accepted');
    expect(done.status).toBe('done');
    expect(done.acceptedAt).toBeTruthy();
  });

  it('runs rework tasks with the current attempt and unique review IDs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-cli-rework-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);

    const store = new JsonProjectStore(root);
    const service = new WorkflowService(store);
    const workflow = await service.read();
    if (!workflow) throw new Error('workflow not found');
    await service.completeTask('T-1', {
      taskId: 'T-1',
      status: 'completed',
      summary: 'initial work completed',
      changedFiles: ['src/pages/index.ts'],
      evidence: ['fake:build passes'],
      decisions: [],
      risks: [],
    });
    await service.recordReview({
      reviewId: 'RV-T-1-A0-failed',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'build', passed: false, evidence: 'fake:build failed' }],
      reason: 'fake build failed',
      reworkOwner: 'rework-agent',
      reworkInstruction: 'Fix routing and build',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    });

    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    const state = await service.read();
    if (!state) throw new Error('workflow not found');
    expect(state.status).toBe('awaiting_user_acceptance');
    expect(state.tasks.find((task) => task.id === 'T-1-R1')?.status).toBe('completed');
    expect(state.reviews.some((review) => review.id === 'RV-T-1-R1-A1-T-1-R1')).toBe(true);
    expect(state.reworkRequests[0]?.reworkInstruction).toBe('Fix routing and build');
    const done = await service.acceptWorkflow('accepted', 'CLI rework test user accepted');
    expect(done.status).toBe('done');
  });
  it('validates AgentArts configuration without exposing the API key', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-agentarts-'));
    await writeFile(join(root, 'agentarts.json'), JSON.stringify({
      baseUrl: 'https://agentarts.example.com',
      invocationPath: '/v1/agents/agent-1/invocations',
      apiKeyEnv: 'AGENTARTS_API_KEY',
      timeoutMs: 120000,
    }), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };
    const previous = process.env.AGENTARTS_API_KEY;

    try {
      delete process.env.AGENTARTS_API_KEY;
      expect(await runCli(['agentarts', 'check', '--root', root], io)).toBe(1);
      expect(output.join('\n')).toContain('AGENTARTS_API_KEY');

      process.env.AGENTARTS_API_KEY = 'secret-key';
      output.length = 0;
      expect(await runCli(['agentarts', 'check', '--root', root], io)).toBe(0);
      expect(output.join('\n')).toContain('AgentArts config valid');
      expect(output.join('\n')).not.toContain('secret-key');
    } finally {
      if (previous === undefined) delete process.env.AGENTARTS_API_KEY;
      else process.env.AGENTARTS_API_KEY = previous;
    }
  });

  it('preserves AgentArts trace metadata from a runner', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-agentarts-run-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };
    const runner = {
      async runTask(task: { taskId: string }) {
        return {
          taskId: task.taskId,
          status: 'completed' as const,
          summary: 'implemented',
          changedFiles: ['src/index.ts'],
          evidence: ['fake:trace'],
          decisions: [],
          risks: [],
          agentArts: {
            agentId: 'agent-1',
            runtimeId: 'runtime-1',
            traceId: 'trace-cli',
            model: 'model-1',
          },
        };
      },
    };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'custom'], { ...io, runner })).toBe(0);

    const events = (await readFile(join(root, '.team', 'events.jsonl'), 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(events.some((event) => event.type === 'agentarts.run.completed' && event.payload.traceId === 'trace-cli')).toBe(true);
  });
});
