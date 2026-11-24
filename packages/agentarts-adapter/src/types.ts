export interface AgentArtsConfig {
  baseUrl: string;
  invocationPath: string;
  apiKeyEnv: string;
  timeoutMs: number;
  requestMode: 'generic' | 'workflow';
  sessionHeader: string;
  queryInputKey: string;
  contextInputKey: string;
  sessionInputKey: string;
  maxRetries: number;
  retryBaseMs: number;
}

export interface AgentArtsTrace {
  agentId?: string;
  runtimeId?: string;
  traceId?: string;
  model?: string;
  usage?: Record<string, number>;
}

export interface AgentArtsRunnerOptions {
  env?: NodeJS.ProcessEnv;
  fetch?: typeof fetch;
}

export interface AgentArtsTaskResponse {
  taskId: string;
  status: 'completed' | 'failed' | 'blocked';
  summary: string;
  changedFiles?: string[];
  evidence?: string[];
  decisions?: string[];
  risks?: string[];
  agentArts?: AgentArtsTrace;
  threadId?: string;
}