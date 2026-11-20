import { describe, expect, it } from 'vitest';
import { AppServerClient, type AppServerTransport } from '../src/app-server-client.js';

function fakeTransport(onWrite?: (message: any) => void): AppServerTransport {
  let handler: (line: string) => void = () => undefined;

  return {
    write: (line) => {
      const message = JSON.parse(line);
      onWrite?.(message);
      if (message.method === 'initialize') {
        queueMicrotask(() => handler(JSON.stringify({ jsonrpc: '2.0', id: message.id, result: {} })));
      }
    },
    onLine: (next) => {
      handler = next;
    },
    close: async () => undefined,
  };
}

describe('AppServerClient', () => {
  it('performs initialize and initialized handshake', async () => {
    const sent: any[] = [];
    const client = new AppServerClient({
      command: 'fake',
      args: [],
      transport: fakeTransport((message) => sent.push(message)),
    });

    await client.start();

    expect(sent[0]?.method).toBe('initialize');
    expect(sent[1]?.method).toBe('initialized');
  });

  it('resolves a request by id', async () => {
    const client = new AppServerClient({
      command: 'fake',
      args: [],
      transport: fakeTransport(),
    });

    const pending = client.request('thread/read', { threadId: 't1' });
    client.handleLine(JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      result: { thread: { id: 't1', projectId: 'p1', cwd: 'F:/workspace/project' } },
    }));

    await expect(pending).resolves.toMatchObject({ thread: { id: 't1' } });
  });
});
