import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgentArtsConfig } from './types.js';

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
  const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
  if (!isValidConfig(parsed)) {
    throw new Error('invalid agentarts.json');
  }
  return parsed;
}