import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { StateMcpService } from '../src/service.js';
import { createStateMcpServer } from '../src/server.js';
import { V2StateMcpService } from '../src/v2-service.js';
import {
  makeGovernancePlan,
  makeOrganization,
  TEST_STAMP_ISSUER_KEY_ID,
  TEST_STAMP_SECRET,
} from '../../core/test/support/v2-fixtures.js';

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

  it('registers the V2 governance tool surface', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-v2-server-'));
    const organization = makeOrganization();
    const v2Service = new V2StateMcpService({
      root,
      callerAgentId: 'development.frontend',
      organization,
      governancePlan: makeGovernancePlan(organization),
      authoritySecret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
    });
    const server = createStateMcpServer(new StateMcpService(root), v2Service);
    const client = new Client({ name: 'state-mcp-v2-test', version: '0.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'adjudicate_blocked',
      'check_write_scope',
      'get_gate_status',
      'get_task_packet',
      'publish_peer_message',
      'read_peer_thread',
      'record_evidence',
      'record_integration',
      'record_review',
      'record_user_decision',
      'request_user_decision',
      'resolve_peer_thread',
      'submit_artifact',
      'submit_construction_plan',
      'submit_construction_record',
      'submit_escalation',
      'submit_handoff',
      'validate_stamp',
    ]);

    await client.close();
    await server.close();
  });
});
