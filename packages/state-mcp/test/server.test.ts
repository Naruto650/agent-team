import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { StateMcpService } from '../src/service.js';
import { createStateMcpServer } from '../src/server.js';

describe('StateMcpServer', () => {
  it('registers the state and evidence tools', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-server-'));
    const service = new StateMcpService(root);
    const server = createStateMcpServer(service);
    const client = new Client({ name: 'state-mcp-test', version: '0.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'check_write_scope',
      'get_gate_status',
      'get_task_packet',
      'record_evidence',
      'submit_handoff',
    ]);
    expect(tools.find((tool) => tool.name === 'get_task_packet')?.inputSchema.required).toEqual([
      'taskId',
    ]);

    const response = await client.callTool({
      name: 'check_write_scope',
      arguments: {
        files: ['src/pages/index.ts'],
        writeScope: ['src/pages/**'],
      },
    });
    expect(response.content).toEqual([
      { type: 'text', text: JSON.stringify({ allowed: true, rejected: [] }) },
    ]);

    await client.close();
    await server.close();
  });
});
