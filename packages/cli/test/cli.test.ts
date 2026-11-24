import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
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
      workflowId: 'WF-DEMO',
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
      evidenceRequired: ['test-result'],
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

    const state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    expect(state.status).toBe('done');
    expect(state.tasks[0].status).toBe('completed');
    expect(output.join('\n')).toContain('workflow done');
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
          evidence: ['test:build'],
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
