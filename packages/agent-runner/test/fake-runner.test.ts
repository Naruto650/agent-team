import { describe, expect, it } from 'vitest';
import { FakeAgentRunner } from '../src/fake-runner.js';

describe('FakeAgentRunner', () => {
  it('returns deterministic regression evidence and not AgentArts evidence', async () => {
    const runner = new FakeAgentRunner();
    const result = await runner.runTask({
      taskId: 'T-1',
      prompt: 'Build homepage',
      cwd: 'F:/project',
      projectId: 'p1',
      writeScope: ['src/**'],
      acceptance: ['build passes'],
    });

    expect(result.status).toBe('completed');
    expect(result.taskId).toBe('T-1');
    expect(result.summary).toContain('Deterministic regression');
    expect(result.changedFiles).toEqual(['src/**']);
    expect(result.evidence).toEqual(['deterministic-regression:build passes']);
    expect(result.decisions.join(' ')).toContain('not real AgentArts execution evidence');
  });
});
