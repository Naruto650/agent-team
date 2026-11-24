import { assertWriteScopePaths } from '@agent-team/shared';
import type { AgentResult, AgentRunner, AgentTask } from '@agent-team/agent-runner';
import type { AgentArtsConfig, AgentArtsRunnerOptions, AgentArtsTaskResponse } from './types.js';

const retryableStatuses = new Set([429, 500, 502, 503, 504]);

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function isNonEmptyStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string' && item.trim().length > 0);
}

function normalizeResponse(taskId: string, payload: AgentArtsTaskResponse): AgentResult {
  const trace = payload.agentArts;
  return {
    taskId: payload.taskId || taskId,
    status: payload.status,
    summary: payload.summary,
    changedFiles: stringArray(payload.changedFiles),
    evidence: [
      ...stringArray(payload.evidence),
      ...(trace?.traceId ? [`agentarts-trace:${trace.traceId}`] : []),
    ],
    decisions: stringArray(payload.decisions),
    risks: stringArray(payload.risks),
    ...(payload.threadId ? { threadId: payload.threadId } : {}),
    ...(trace ? { agentArts: trace } : {}),
  };
}

function buildBody(task: AgentTask, config: AgentArtsConfig): unknown {
  const taskPacket = {
    taskId: task.taskId,
    workflowId: task.workflowId,
    ownerAgentId: task.ownerAgentId,
    writeScope: task.writeScope,
    acceptance: task.acceptance,
    contracts: task.contracts ?? [],
    evidenceRequirements: task.evidenceRequirements ?? [],
  };
  if (config.requestMode === 'workflow') {
    return {
      inputs: {
        [config.queryInputKey]: task.prompt,
        [config.contextInputKey]: JSON.stringify(taskPacket),
        [config.sessionInputKey]: task.workflowId,
      },
    };
  }
  return { ...task, taskPacket };
}

function unwrapResponse(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  const record = payload as Record<string, unknown>;
  if (typeof record.status === 'string') return record;
  if (record.outputs && typeof record.outputs === 'object') return record.outputs;
  if (record.result && typeof record.result === 'object') return record.result;
  if (typeof record.result === 'string') {
    try { return JSON.parse(record.result) as unknown; } catch { return record; }
  }
  return record;
}

function isRetryableStatus(status: number): boolean {
  return retryableStatuses.has(status);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AgentArtsRunner implements AgentRunner {
  private readonly env: NodeJS.ProcessEnv;
  private readonly fetchImpl: typeof fetch;

  constructor(
    private readonly config: AgentArtsConfig,
    options: AgentArtsRunnerOptions = {},
  ) {
    this.env = options.env ?? process.env;
    this.fetchImpl = options.fetch ?? fetch;
  }

  async runTask(task: AgentTask): Promise<AgentResult> {
    if (this.config.requestMode === 'workflow' && (!task.workflowId || task.workflowId.trim().length === 0)) {
      throw new Error('AgentArts workflow mode requires a non-empty task.workflowId');
    }

    const apiKey = this.env[this.config.apiKeyEnv];
    if (!apiKey) {
      throw new Error(`AgentArts API key is missing from ${this.config.apiKeyEnv}`);
    }

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt += 1) {
      if (attempt > 0) await wait(this.config.retryBaseMs * attempt);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
      try {
        let response: Response;
        try {
          const headers: Record<string, string> = {
            authorization: `Bearer ${apiKey}`,
            'content-type': 'application/json',
          };
          if (this.config.requestMode === 'workflow') {
            headers[this.config.sessionHeader] = task.workflowId as string;
          } else if (task.workflowId) {
            headers[this.config.sessionHeader] = task.workflowId;
          }
          response = await this.fetchImpl(new URL(this.config.invocationPath, this.config.baseUrl), {
            method: 'POST',
            headers,
            body: JSON.stringify(buildBody(task, this.config)),
            signal: controller.signal,
          });
        } catch (error) {
          if (isAbortError(error)) {
            throw new Error(`AgentArts invocation timed out after ${this.config.timeoutMs}ms`);
          }
          if (attempt < this.config.maxRetries) continue;
          throw error;
        }

        if (!response.ok) {
          if (isRetryableStatus(response.status) && attempt < this.config.maxRetries) continue;
          throw new Error(`AgentArts invocation failed with HTTP ${response.status}`);
        }

        let payload: unknown;
        try {
          payload = await response.json() as unknown;
        } catch (error) {
          if (isAbortError(error)) {
            throw new Error(`AgentArts invocation timed out after ${this.config.timeoutMs}ms`);
          }
          throw new Error('AgentArts returned invalid JSON');
        }

        const normalized = unwrapResponse(payload);
        if (!normalized || typeof normalized !== 'object' || Array.isArray(normalized)) {
          throw new Error('AgentArts returned an invalid task status');
        }
        const record = normalized as Record<string, unknown>;
        if (!['completed', 'failed', 'blocked'].includes(record.status as string)) {
          throw new Error('AgentArts returned an invalid task status');
        }
        if (typeof record.summary !== 'string') {
          throw new Error('AgentArts returned an invalid task summary');
        }
        if (record.changedFiles !== undefined && !isNonEmptyStringArray(record.changedFiles)) {
          throw new Error('AgentArts returned invalid changed files');
        }

        const result = normalizeResponse(task.taskId, record as unknown as AgentArtsTaskResponse);
        assertWriteScopePaths(result.changedFiles, task.writeScope);
        return result;
      } finally {
        clearTimeout(timer);
      }
    }

    throw new Error('AgentArts invocation failed after retries');
  }
}