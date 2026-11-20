import { describe, expect, it } from 'vitest';
import { AppServerClient, type AppServerTransport } from '../src/app-server-client.js';
import { CodexTurnRunner } from '../src/turn-runner.js';

function transport(): AppServerTransport {
  let handler: (line: string) => void = () => undefined;
  return {
    write: (line) => {
      const message = JSON.parse(line);
      const respond = (result: unknown) => queueMicrotask(() => handler(JSON.stringify({ jsonrpc: '2.0', id: message.id, result })));
      if (message.method === 'initialize') respond({});
      if (message.method === 'thread/start') respond({ thread: { id: 't1', projectId: 'p1', cwd: 'F:/project' } });
      if (message.method === 'turn/start') {
        respond({ turn: { id: 'turn1', status: 'inProgress', items: [] } });
        queueMicrotask(() => handler(JSON.stringify({
          jsonrpc: '2.0',
          method: 'turn/completed',
          params: {
            threadId: 't1',
            turn: {
              id: 'turn1',
              status: 'completed',
              items: [{ type: 'agentMessage', id: 'm1', text: 'homepage done', phase: null }],
            },
          },
        })));
      }
    },
    onLine: (next) => {
      handler = next;
    },
    close: async () => undefined,
  };
}

describe('CodexTurnRunner', () => {
  it('starts a thread and returns the final agent message', async () => {
    const client = new AppServerClient({ command: 'fake', args: [], transport: transport() });
    await client.start();
    const runner = new CodexTurnRunner(client, { timeoutMs: 2_000 });
    const result = await runner.runTask({
      taskId: 'T-1',
      prompt: 'Build the homepage',
      cwd: 'F:/project',
      projectId: 'p1',
      writeScope: ['src/**'],
      acceptance: ['build passes'],
    });

    expect(result.status).toBe('completed');
    expect(result.threadId).toBe('t1');
    expect(result.summary).toBe('homepage done');
  });
});
