import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readAgentArtsConfig } from '../src/config.js';

async function writeConfig(value: unknown): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'agentarts-config-'));
  await writeFile(join(root, 'agentarts.json'), JSON.stringify(value), 'utf8');
  return root;
}

const valid = {
  baseUrl: 'https://agentarts.example.com',
  invocationPath: '/v1/agents/agent-1/invocations',
  apiKeyEnv: 'AGENTARTS_API_KEY',
  timeoutMs: 120000,
};

describe('readAgentArtsConfig', () => {
  it('loads an AgentArts configuration file', async () => {
    const root = await writeConfig(valid);
    await expect(readAgentArtsConfig(root)).resolves.toMatchObject(valid);
  });

  it('applies workflow-mode defaults', async () => {
    const root = await writeConfig(valid);
    expect(await readAgentArtsConfig(root)).toMatchObject({
      requestMode: 'generic',
      sessionHeader: 'x-hw-agentarts-session-id',
      queryInputKey: 'query',
      contextInputKey: 'task_packet_json',
      sessionInputKey: 'session_id',
      maxRetries: 1,
      retryBaseMs: 250,
    });
  });

  it('accepts explicit workflow mode', async () => {
    const root = await writeConfig({ ...valid, requestMode: 'workflow', maxRetries: 0 });
    expect((await readAgentArtsConfig(root)).requestMode).toBe('workflow');
  });

  it('accepts a custom workflow session input key', async () => {
    const root = await writeConfig({ ...valid, requestMode: 'workflow', sessionInputKey: 'sessionId' });
    expect((await readAgentArtsConfig(root)).sessionInputKey).toBe('sessionId');
  });

  it('rejects a configuration without a base URL', async () => {
    const root = await writeConfig({ ...valid, baseUrl: undefined });
    await expect(readAgentArtsConfig(root)).rejects.toThrow('invalid agentarts.json');
  });

  it('rejects an invocation path without a leading slash', async () => {
    const root = await writeConfig({ ...valid, invocationPath: 'v1/agents/a/invocations' });
    await expect(readAgentArtsConfig(root)).rejects.toThrow('invalid agentarts.json');
  });

  it('rejects a missing API key environment variable', async () => {
    const root = await writeConfig({ ...valid, apiKeyEnv: '' });
    await expect(readAgentArtsConfig(root)).rejects.toThrow('invalid agentarts.json');
  });

  it('rejects insecure remote HTTP endpoints', async () => {
    const root = await writeConfig({ ...valid, baseUrl: 'http://agentarts.example.com' });
    await expect(readAgentArtsConfig(root)).rejects.toThrow('invalid agentarts.json');
  });

  it('allows HTTP for a local mock server', async () => {
    const root = await writeConfig({ ...valid, baseUrl: 'http://127.0.0.1:8080' });
    await expect(readAgentArtsConfig(root)).resolves.toMatchObject({ ...valid, baseUrl: 'http://127.0.0.1:8080' });
  });
});