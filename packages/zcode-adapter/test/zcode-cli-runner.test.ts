import { describe, expect, it } from 'vitest';
import { ZCodeCliRunner, type CommandExecutor } from '../src/zcode-cli-runner.js';

const task = {
  taskId: 'T-1',
  prompt: 'Create hello.txt',
  cwd: 'F:/workspace',
  projectId: 'p1',
  writeScope: ['hello.txt'],
  acceptance: ['hello.txt exists'],
};

describe('ZCodeCliRunner', () => {
  it('parses JSON after a log preamble', async () => {
    const exec: CommandExecutor = async () => ({
      exitCode: 0,
      stderr: '',
      stdout: [
        'ZCode Built-in stale revision=43 source=CDN',
        JSON.stringify({
          sessionId: 'sess_1',
          turnId: 'turn_1',
          response: 'created hello.txt',
          usage: { totalTokens: 12 },
        }),
      ].join('\n'),
    });
    const runner = new ZCodeCliRunner({ exe: 'ZCode.exe', cjs: 'zcode.cjs', exec });
    const result = await runner.runTask(task);

    expect(result.status).toBe('completed');
    expect(result.summary).toBe('created hello.txt');
    expect(result.threadId).toBe('sess_1');
    expect(result.evidence).toContain('zcode-session:sess_1');
  });

  it('throws on a failed ZCode process', async () => {
    const exec: CommandExecutor = async () => ({ exitCode: 1, stdout: '', stderr: 'provider missing' });
    const runner = new ZCodeCliRunner({ exe: 'ZCode.exe', cjs: 'zcode.cjs', exec });

    await expect(runner.runTask(task)).rejects.toThrow('provider missing');
  });
});
