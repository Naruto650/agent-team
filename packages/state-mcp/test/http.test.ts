import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StateMcpService } from '../src/service.js';
import {
  createStateMcpApp,
  startStateMcpServer,
  type RunningStateMcpServer,
} from '../src/server.js';

let httpServer: Server | undefined;
let runtime: RunningStateMcpServer | undefined;
const clients: Client[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.allSettled(clients.map((client) => client.close()));
  clients.length = 0;

  if (httpServer?.listening) {
    await new Promise<void>((resolveClose) => httpServer?.close(() => resolveClose()));
  }
  httpServer = undefined;

  if (runtime) {
    await runtime.close();
    runtime = undefined;
  }
});

async function listen(root: string): Promise<URL> {
  const app = createStateMcpApp(new StateMcpService(root), { host: '127.0.0.1' });
  app.set('env', 'production');
  const server = createServer(app);
  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  httpServer = server;
  const address = server.address() as AddressInfo;
  return new URL(`http://127.0.0.1:${address.port}/mcp`);
}

async function connect(url: URL): Promise<Client> {
  const client = new Client({ name: 'state-mcp-http-test', version: '0.0.0' });
  const transport = new StreamableHTTPClientTransport(url);
  clients.push(client);
  await client.connect(transport);
  return client;
}

function readToolJson(result: Awaited<ReturnType<Client['callTool']>>): unknown {
  if (typeof result !== 'object' || result === null || !('content' in result)) {
    throw new Error('expected tool result content');
  }
  const content = Array.isArray(result.content) ? result.content[0] : undefined;
  if (
    typeof content !== 'object' ||
    content === null ||
    !('type' in content) ||
    content.type !== 'text' ||
    !('text' in content) ||
    typeof content.text !== 'string'
  ) {
    throw new Error('expected text tool content');
  }
  return JSON.parse(content.text) as unknown;
}

describe('state MCP HTTP contract', () => {
  it('serves stateless requests and invokes write-scope and state tools', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-http-'));
    const url = await listen(root);

    const firstClient = await connect(url);
    const tools = await firstClient.listTools();
    expect(tools.tools.map((tool) => tool.name).sort()).toEqual([
      'check_write_scope',
      'get_gate_status',
      'get_task_packet',
      'record_evidence',
      'submit_handoff',
    ]);

    const scope = readToolJson(
      await firstClient.callTool({
        name: 'check_write_scope',
        arguments: { files: ['src/pages/index.ts'], writeScope: ['src/pages/**'] },
      }),
    );
    expect(scope).toEqual({ allowed: true, rejected: [] });

    const gates = readToolJson(
      await firstClient.callTool({ name: 'get_gate_status', arguments: {} }),
    );
    expect(gates).toMatchObject({
      teamReview: false,
      departmentReview: false,
      finalReview: false,
      departmentIntegration: false,
      projectIntegration: false,
      accepted: false,
    });

    await firstClient.close();
    clients.length = 0;

    const secondClient = await connect(url);
    const repeatedGates = readToolJson(
      await secondClient.callTool({ name: 'get_gate_status', arguments: {} }),
    );
    expect(repeatedGates).toEqual(gates);
  });

  it('appends two evidence records with distinct IDs and two JSONL lines over HTTP', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-evidence-http-'));
    const url = await listen(root);

    for (const taskId of ['T-HTTP-1', 'T-HTTP-2']) {
      const client = await connect(url);
      const response = readToolJson(
        await client.callTool({
          name: 'record_evidence',
          arguments: {
            workflowId: 'WF-HTTP',
            taskId,
            kind: 'test',
            reference: `test-result:${taskId}`,
            summary: 'HTTP evidence append',
          },
        }),
      );
      expect(response).toMatchObject({ workflowId: 'WF-HTTP', taskId });
      await client.close();
      clients.splice(clients.indexOf(client), 1);
    }

    const content = await readFile(join(root, '.team', 'evidence.jsonl'), 'utf8');
    const lines = content.trim().split(/\r?\n/);
    expect(lines).toHaveLength(2);
    const records = lines.map((line) => JSON.parse(line) as { evidenceId: string; taskId: string });
    expect(records.map((record) => record.taskId)).toEqual(['T-HTTP-1', 'T-HTTP-2']);
    expect(new Set(records.map((record) => record.evidenceId)).size).toBe(2);
  });

  it('returns a generic parse error and never logs a malformed body containing TOPSECRET', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-malformed-'));
    const url = await listen(root);
    const stderrWrites: string[] = [];
    const consoleErrorWrites: string[] = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
      stderrWrites.push(String(chunk));
      return true;
    });
    // Express/finalhandler logs this path through console.error, which targets stderr in production.
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      consoleErrorWrites.push(args.map((arg) => String(arg)).join(' '));
    });

    const malformedBody = 'TOPSECRET: {"jsonrpc":"2.0","id":1,"method":"initialize"}';
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        accept: 'application/json, text/event-stream',
        'content-type': 'application/json',
      },
      body: malformedBody,
    });

    expect(response.status).toBe(400);
    await new Promise((resolveWait) => setTimeout(resolveWait, 25));

    const logs = [...stderrWrites, ...consoleErrorWrites].join('\n');
    expect(logs).not.toContain('TOPSECRET');
    expect(logs).not.toContain(malformedBody);
    await expect(response.json()).resolves.toEqual({
      jsonrpc: '2.0',
      error: { code: -32700, message: 'Parse error' },
      id: null,
    });
  });

  it('waits for the listener and reports the actual ephemeral port', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-startup-'));
    runtime = await startStateMcpServer({
      projectRoot: root,
      host: '127.0.0.1',
      port: 0,
    });

    expect(runtime.port).toBeGreaterThan(0);
    const response = await fetch(`http://127.0.0.1:${runtime.port}/mcp`, { method: 'GET' });
    expect(response.status).toBe(405);
  });

  it('rejects startup when the requested port is already in use', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-port-conflict-'));
    const blocker = createServer();
    await new Promise<void>((resolveListen) => blocker.listen(0, '127.0.0.1', resolveListen));
    const address = blocker.address() as AddressInfo;

    try {
      await expect(
        startStateMcpServer({ projectRoot: root, host: '127.0.0.1', port: address.port }),
      ).rejects.toMatchObject({ code: 'EADDRINUSE' });
    } finally {
      await new Promise<void>((resolveClose) => blocker.close(() => resolveClose()));
    }
  });
});
