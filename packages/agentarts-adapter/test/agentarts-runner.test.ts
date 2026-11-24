import { createServer } from 'node:http';
import { once } from 'node:events';
import { describe, expect, it } from 'vitest';
import { AgentArtsRunner } from '../src/agentarts-runner.js';
import type { AgentArtsConfig } from '../src/types.js';

const task = {
  taskId: 'T-1',
  prompt: 'Build the homepage',
  cwd: 'F:/project',
  projectId: 'p1',
  writeScope: ['src/pages'],
  acceptance: ['build passes'],
};

const completedBody = {
  taskId: 'T-1',
  status: 'completed',
  summary: 'done',
  changedFiles: ['src/pages/index.ts'],
};

interface CapturedRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  authorization?: string;
  body: unknown;
}

async function withServer(
  handler: (request: CapturedRequest) => Promise<{ status: number; body: unknown; delayMs?: number }>,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = createServer(async (request, response) => {
    let raw = '';
    request.setEncoding('utf8');
    request.on('data', (chunk: string) => { raw += chunk; });
    await once(request, 'end');
    const result = await handler({
      ...(request.method ? { method: request.method } : {}),
      ...(request.url ? { url: request.url } : {}),
      headers: request.headers,
      ...(request.headers.authorization ? { authorization: request.headers.authorization } : {}),
      body: raw ? JSON.parse(raw) : null,
    });
    if (result.delayMs) await new Promise((resolve) => setTimeout(resolve, result.delayMs));
    response.writeHead(result.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(result.body));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('server address unavailable');
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

function config(baseUrl: string): AgentArtsConfig {
  return {
    baseUrl,
    invocationPath: '/v1/agents/agent-1/invocations',
    apiKeyEnv: 'AGENTARTS_API_KEY',
    timeoutMs: 2_000,
    requestMode: 'generic',
    sessionHeader: 'x-hw-agentarts-session-id',
    queryInputKey: 'query',
    contextInputKey: 'task_packet_json',
    sessionInputKey: 'session_id',
    maxRetries: 1,
    retryBaseMs: 1,
  };
}

function runner(baseUrl: string, timeoutMs = 2_000, env: NodeJS.ProcessEnv = { AGENTARTS_API_KEY: 'secret-key' }): AgentArtsRunner {
  return new AgentArtsRunner({ ...config(baseUrl), timeoutMs }, { env });
}

function workflowRunner(baseUrl: string, overrides: Partial<AgentArtsConfig> = {}): AgentArtsRunner {
  return new AgentArtsRunner({
    ...config(baseUrl),
    invocationPath: '/workflow',
    requestMode: 'workflow',
    maxRetries: 0,
    ...overrides,
  }, { env: { AGENTARTS_API_KEY: 'secret-key' } });
}

describe('AgentArtsRunner', () => {
  it('sends the task to AgentArts and normalizes the execution evidence', async () => {
    await withServer(async (request) => {
      expect(request.method).toBe('POST');
      expect(request.url).toBe('/v1/agents/agent-1/invocations');
      expect(request.authorization).toBe('Bearer secret-key');
      expect(request.body).toMatchObject(task);
      return {
        status: 200,
        body: {
          ...completedBody,
          summary: 'Homepage implemented',
          evidence: ['test:build'],
          decisions: ['Used shared design tokens'],
          risks: [],
          agentArts: {
            agentId: 'agent-1',
            runtimeId: 'runtime-1',
            traceId: 'trace-1',
            model: 'model-1',
            usage: { inputTokens: 10, outputTokens: 20 },
          },
        },
      };
    }, async (baseUrl) => {
      const result = await runner(baseUrl).runTask(task);

      expect(result).toMatchObject({
        taskId: 'T-1',
        status: 'completed',
        summary: 'Homepage implemented',
        changedFiles: ['src/pages/index.ts'],
        agentArts: {
          agentId: 'agent-1',
          runtimeId: 'runtime-1',
          traceId: 'trace-1',
          model: 'model-1',
        },
      });
      expect(result.evidence).toContain('agentarts-trace:trace-1');
    });
  });

  it('maps a task to the AgentArts workflow inputs envelope with session identity', async () => {
    await withServer(async (request) => {
      expect(request.headers['x-hw-agentarts-session-id']).toBe('WF-1');
      expect(request.body).toMatchObject({
        inputs: {
          query: 'Build the homepage',
          task_packet_json: expect.stringContaining('"taskId":"T-1"'),
          session_id: 'WF-1',
        },
      });
      return {
        status: 200,
        body: {
          ...completedBody,
          evidence: ['test-result:vitest'],
          agentArts: { traceId: 'trace-1' },
        },
      };
    }, async (baseUrl) => {
      await workflowRunner(baseUrl).runTask({ ...task, workflowId: 'WF-1' });
    });
  });

  it('rejects workflow mode without a workflowId before invoking the endpoint', async () => {
    let calls = 0;
    await withServer(async () => {
      calls += 1;
      return { status: 200, body: completedBody };
    }, async (baseUrl) => {
      await expect(workflowRunner(baseUrl).runTask(task)).rejects.toThrow('workflowId');
      expect(calls).toBe(0);
    });
  });

  it('unwraps a workflow response from an outputs envelope', async () => {
    await withServer(async () => ({ status: 200, body: { outputs: completedBody } }), async (baseUrl) => {
      await expect(workflowRunner(baseUrl).runTask({ ...task, workflowId: 'WF-1' })).resolves.toMatchObject({
        taskId: 'T-1',
        status: 'completed',
        summary: 'done',
      });
    });
  });

  it('unwraps a workflow response from an object result', async () => {
    await withServer(async () => ({ status: 200, body: { result: completedBody } }), async (baseUrl) => {
      await expect(workflowRunner(baseUrl).runTask({ ...task, workflowId: 'WF-1' })).resolves.toMatchObject({
        taskId: 'T-1',
        status: 'completed',
        summary: 'done',
      });
    });
  });

  it('unwraps a workflow response from a JSON string result', async () => {
    await withServer(async () => ({ status: 200, body: { result: JSON.stringify(completedBody) } }), async (baseUrl) => {
      await expect(workflowRunner(baseUrl).runTask({ ...task, workflowId: 'WF-1' })).resolves.toMatchObject({
        taskId: 'T-1',
        status: 'completed',
        summary: 'done',
      });
    });
  });

  it('retries a retryable HTTP failure once', async () => {
    let calls = 0;
    await withServer(async () => {
      calls += 1;
      return calls === 1
        ? { status: 503, body: { error: 'unavailable' } }
        : { status: 200, body: completedBody };
    }, async (baseUrl) => {
      const retryRunner = runner(baseUrl);
      await expect(retryRunner.runTask(task)).resolves.toMatchObject({ taskId: 'T-1' });
      expect(calls).toBe(2);
    });
  });

  it('retries transport failures with linear backoff', async () => {
    const callTimes: number[] = [];
    const fetchImpl: typeof fetch = async () => {
      callTimes.push(Date.now());
      if (callTimes.length < 3) throw new TypeError('network unavailable');
      return new Response(JSON.stringify(completedBody), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const transportRunner = new AgentArtsRunner({
      ...config('http://127.0.0.1:1'),
      maxRetries: 2,
      retryBaseMs: 20,
    }, { env: { AGENTARTS_API_KEY: 'secret-key' }, fetch: fetchImpl });

    await expect(transportRunner.runTask(task)).resolves.toMatchObject({ taskId: 'T-1' });
    expect(callTimes).toHaveLength(3);
    const first = callTimes[0] ?? 0;
    const second = callTimes[1] ?? 0;
    const third = callTimes[2] ?? 0;
    expect(second - first).toBeGreaterThanOrEqual(15);
    expect(third - second).toBeGreaterThanOrEqual(30);
  });

  it('does not retry a non-retryable HTTP failure', async () => {
    let calls = 0;
    await withServer(async () => {
      calls += 1;
      return { status: 400, body: { error: 'bad request' } };
    }, async (baseUrl) => {
      const error = await runner(baseUrl).runTask(task).catch((value: unknown) => value);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('HTTP 400');
      expect(calls).toBe(1);
    });
  });

  it('rejects a response that changes files outside the task scope', async () => {
    await withServer(async () => ({
      status: 200,
      body: { ...completedBody, changedFiles: ['src/admin/index.ts'] },
    }), async (baseUrl) => {
      await expect(runner(baseUrl).runTask(task)).rejects.toThrow('outside write scope');
    });
  });

  it('rejects malformed changedFiles instead of discarding them', async () => {
    await withServer(async () => ({
      status: 200,
      body: { ...completedBody, changedFiles: [''] },
    }), async (baseUrl) => {
      await expect(runner(baseUrl).runTask(task)).rejects.toThrow('invalid changed files');
    });
  });

  it('rejects when the API key environment variable is missing', async () => {
    const error = await runner('http://127.0.0.1:1', 100, {}).runTask(task).catch((value: unknown) => value);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('AGENTARTS_API_KEY');
  });

  it('times out a stalled invocation without retrying', async () => {
    let calls = 0;
    await withServer(async () => {
      calls += 1;
      return { status: 200, body: {}, delayMs: 200 };
    }, async (baseUrl) => {
      const error = await runner(baseUrl, 20).runTask(task).catch((value: unknown) => value);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('timed out after 20ms');
      expect(calls).toBe(1);
    });
  });
});