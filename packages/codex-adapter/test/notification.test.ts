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

describe('AppServerClient notifications', () => {
  it('dispatches notifications and resolves waitForNotification', async () => {
    const client = new AppServerClient({
      command: 'fake',
      args: [],
      transport: fakeTransport(),
    });
    const waiting = client.waitForNotification(
      'turn/completed',
      (params) => (params as { threadId: string }).threadId === 't1',
      2_000,
    );

    client.handleLine(JSON.stringify({
      jsonrpc: '2.0',
      method: 'turn/completed',
      params: { threadId: 't1', turn: { id: 'turn1' } },
    }));

    await expect(waiting).resolves.toMatchObject({ threadId: 't1' });
  });
});

describe('AppServerClient non-JSON output', () => {
  it('ignores log lines before JSON', () => {
    const client = new AppServerClient({
      command: 'fake',
      args: [],
      transport: fakeTransport(),
    });

    expect(() => client.handleLine('Runner startup log line')).not.toThrow();
  });
});
