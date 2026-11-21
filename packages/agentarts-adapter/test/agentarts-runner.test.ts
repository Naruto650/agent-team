import { createServer } from 'node:http';
import { once } from 'node:events';
import { describe, expect, it } from 'vitest';
import { AgentArtsRunner } from '../src/agentarts-runner.js';

const task = {
  taskId: 'T-1',
  prompt: 'Build the homepage',
  cwd: 'F:/project',
  projectId: 'p1',
  writeScope: ['src/pages'],
  acceptance: ['build passes'],
};

interface CapturedRequest {
  method?: string;
  url?: string;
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

function runner(baseUrl: string, timeoutMs = 2_000, env: NodeJS.ProcessEnv = { AGENTARTS_API_KEY: 'secret-key' }): AgentArtsRunner {
  return new AgentArtsRunner(
    {
      baseUrl,
      invocationPath: '/v1/agents/agent-1/invocations',
      apiKeyEnv: 'AGENTARTS_API_KEY',
      timeoutMs,
    },
    { env },
  );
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
          taskId: 'T-1',
          status: 'completed',
          summary: 'Homepage implemented',
          changedFiles: ['src/pages/index.ts'],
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

  it('rejects when the API key environment variable is missing', async () => {
    const error = await runner('http://127.0.0.1:1', 100, {}).runTask(task).catch((value: unknown) => value);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('AGENTARTS_API_KEY');
  });

  it('reports an HTTP failure without exposing the API key', async () => {
    await withServer(async () => ({ status: 503, body: { error: 'unavailable' } }), async (baseUrl) => {
      const error = await runner(baseUrl).runTask(task).catch((value: unknown) => value);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('HTTP 503');
      expect((error as Error).message).not.toContain('secret-key');
    });
  });

  it('times out a stalled invocation', async () => {
    await withServer(async () => ({ status: 200, body: {}, delayMs: 200 }), async (baseUrl) => {
      const error = await runner(baseUrl, 20).runTask(task).catch((value: unknown) => value);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('timed out after 20ms');
    });
  });
});