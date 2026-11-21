import type { AgentResult, AgentRunner, AgentTask } from '@agent-team/agent-runner';
import type { AgentArtsConfig, AgentArtsRunnerOptions, AgentArtsTaskResponse } from './types.js';

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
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
    const apiKey = this.env[this.config.apiKeyEnv];
    if (!apiKey) {
      throw new Error(`AgentArts API key is missing from ${this.config.apiKeyEnv}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await this.fetchImpl(new URL(this.config.invocationPath, this.config.baseUrl), {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          taskId: task.taskId,
          prompt: task.prompt,
          cwd: task.cwd,
          projectId: task.projectId,
          writeScope: task.writeScope,
          acceptance: task.acceptance,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`AgentArts invocation failed with HTTP ${response.status}`);
      }

      let payload: AgentArtsTaskResponse;
      try {
        payload = (await response.json()) as AgentArtsTaskResponse;
      } catch {
        throw new Error('AgentArts returned invalid JSON');
      }

      if (!payload || !['completed', 'failed', 'blocked'].includes(payload.status)) {
        throw new Error('AgentArts returned an invalid task status');
      }
      if (typeof payload.summary !== 'string') {
        throw new Error('AgentArts returned an invalid task summary');
      }

      return normalizeResponse(task.taskId, payload);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`AgentArts invocation timed out after ${this.config.timeoutMs}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}