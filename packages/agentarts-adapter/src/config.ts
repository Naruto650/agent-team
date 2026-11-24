import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgentArtsConfig } from './types.js';

const requestModes = ['generic', 'workflow'] as const;

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function isValidConfig(value: unknown): value is AgentArtsConfig {
  if (!value || typeof value !== 'object') return false;
  const config = value as Partial<AgentArtsConfig>;
  if (typeof config.baseUrl !== 'string' || config.baseUrl.length === 0) return false;
  if (typeof config.invocationPath !== 'string' || !config.invocationPath.startsWith('/')) return false;
  if (typeof config.apiKeyEnv !== 'string' || config.apiKeyEnv.length === 0) return false;
  if (typeof config.timeoutMs !== 'number' || !Number.isFinite(config.timeoutMs) || config.timeoutMs <= 0) return false;
  if (!requestModes.includes(config.requestMode as (typeof requestModes)[number])) return false;
  if (typeof config.sessionHeader !== 'string' || config.sessionHeader.length === 0) return false;
  if (typeof config.queryInputKey !== 'string' || config.queryInputKey.length === 0) return false;
  if (typeof config.contextInputKey !== 'string' || config.contextInputKey.length === 0) return false;
  if (typeof config.sessionInputKey !== 'string' || config.sessionInputKey.length === 0) return false;
  if (typeof config.maxRetries !== 'number' || !Number.isInteger(config.maxRetries) || config.maxRetries < 0 || config.maxRetries > 3) return false;
  if (typeof config.retryBaseMs !== 'number' || !Number.isFinite(config.retryBaseMs) || config.retryBaseMs < 0 || config.retryBaseMs > 5000) return false;

  let url: URL;
  try {
    url = new URL(config.baseUrl);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && isLocalHost(url.hostname);
}

export async function readAgentArtsConfig(root: string): Promise<AgentArtsConfig> {
  const file = join(root, 'agentarts.json');
  const fileValue: unknown = JSON.parse(await readFile(file, 'utf8'));
  if (!fileValue || typeof fileValue !== 'object' || Array.isArray(fileValue)) {
    throw new Error('invalid agentarts.json');
  }
  const parsed: unknown = {
    requestMode: 'generic',
    sessionHeader: 'x-hw-agentarts-session-id',
    queryInputKey: 'query',
    contextInputKey: 'task_packet_json',
    sessionInputKey: 'session_id',
    maxRetries: 1,
    retryBaseMs: 250,
    ...fileValue,
  };
  if (!isValidConfig(parsed)) {
    throw new Error('invalid agentarts.json');
  }
  return parsed;
}