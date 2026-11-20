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
    departments: [{ id: 'engineering', name: '工程部', tasks: ['T-1'] }],
    tasks: [{
      id: 'T-1',
      department: 'engineering',
      team: '页面队',
      goal: 'Build homepage',
      prompt: 'Build the homepage',
      writeScope: ['src/**'],
      acceptance: ['build passes'],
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
});
