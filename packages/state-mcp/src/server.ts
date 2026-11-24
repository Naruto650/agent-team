import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TaskHandoff } from '@agent-team/core';
import { HandoffSchema, type Handoff } from '@agent-team/shared';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import type { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { StateMcpService, type EvidenceInput } from './service.js';

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 8000;
const DEFAULT_PATH = '/mcp';

const evidenceInputSchema = z.object({
  workflowId: z.string().min(1),
  taskId: z.string().min(1),
  kind: z.enum(['changed-files', 'test', 'build', 'screenshot', 'trace', 'decision']),
  reference: z.string().min(1),
  summary: z.string().min(1),
});

const submitHandoffInputSchema = z.object({
  taskId: z.string().min(1),
  handoff: HandoffSchema,
});

const checkWriteScopeInputSchema = z.object({
  files: z.array(z.string().min(1)),
  writeScope: z.array(z.string().min(1)),
});

function toolResult(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value) }],
  };
}

function toTaskHandoff(handoff: Handoff): TaskHandoff {
  const agentArts = handoff.agentArts;
  const normalizedAgentArts =
    agentArts === undefined
      ? undefined
      : {
          ...(agentArts.agentId === undefined ? {} : { agentId: agentArts.agentId }),
          ...(agentArts.runtimeId === undefined ? {} : { runtimeId: agentArts.runtimeId }),
          ...(agentArts.traceId === undefined ? {} : { traceId: agentArts.traceId }),
          ...(agentArts.model === undefined ? {} : { model: agentArts.model }),
          ...(agentArts.usage === undefined ? {} : { usage: agentArts.usage }),
        };

  return {
    taskId: handoff.taskId,
    status: handoff.status,
    summary: handoff.summary,
    changedFiles: [...handoff.changedFiles],
    evidence: [...handoff.evidence],
    decisions: [...handoff.decisions],
    risks: [...handoff.risks],
    ...(normalizedAgentArts === undefined ? {} : { agentArts: normalizedAgentArts }),
  };
}

export function createStateMcpServer(service: StateMcpService): McpServer {
  const server = new McpServer(
    { name: 'agent-team-state-evidence', version: '0.1.0' },
    { instructions: 'Read project state, submit handoffs, record evidence, and check governance gates.' },
  );

  server.registerTool(
    'get_task_packet',
    {
      title: 'Get task packet',
      description: 'Read a task packet from the shared project workflow state.',
      inputSchema: z.object({ taskId: z.string().min(1) }),
    },
    async ({ taskId }) => toolResult(await service.getTaskPacket(taskId)),
  );

  server.registerTool(
    'submit_handoff',
    {
      title: 'Submit handoff',
      description: 'Submit a task handoff through the shared workflow service.',
      inputSchema: submitHandoffInputSchema,
    },
    async ({ taskId, handoff }) => toolResult(await service.submitHandoff(taskId, toTaskHandoff(handoff))),
  );

  server.registerTool(
    'record_evidence',
    {
      title: 'Record evidence',
      description: 'Append a deterministic evidence record to the project evidence log.',
      inputSchema: evidenceInputSchema,
    },
    async (input) => toolResult(await service.recordEvidence(input as EvidenceInput)),
  );

  server.registerTool(
    'check_write_scope',
    {
      title: 'Check write scope',
      description: 'Check changed files against a task write scope without modifying state.',
      inputSchema: checkWriteScopeInputSchema,
    },
    async ({ files, writeScope }) => toolResult(service.checkWriteScope(files, writeScope)),
  );

  server.registerTool(
    'get_gate_status',
    {
      title: 'Get gate status',
      description: 'Read review, integration, and acceptance gates from shared workflow state.',
      inputSchema: z.object({}),
    },
    async () => toolResult(await service.getGateStatus()),
  );

  return server;
}

export interface StateMcpAppOptions {
  host?: string;
  path?: string;
}

export function createStateMcpApp(
  service: StateMcpService,
  options: StateMcpAppOptions = {},
): Express {
  const host = options.host ?? DEFAULT_HOST;
  const mcpPath = normalizePath(options.path ?? DEFAULT_PATH);
  const app = createMcpExpressApp({ host });

  app.post(mcpPath, async (request: Request, response: Response) => {
    const server = createStateMcpServer(service);
    // Omitting sessionIdGenerator keeps the Streamable HTTP transport stateless.
    const transport = new StreamableHTTPServerTransport({ enableJsonResponse: true });

    response.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch {
      if (!response.headersSent) {
        response.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal server error' },
          id: null,
        });
      } else {
        response.end();
      }
    }
  });

  app.all(mcpPath, (_request: Request, response: Response) => {
    response.setHeader('Allow', 'POST');
    response.status(405).json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Method not allowed' },
      id: null,
    });
  });

  app.use((_error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (response.headersSent) {
      response.end();
      return;
    }

    response.status(400).json({
      jsonrpc: '2.0',
      error: { code: -32700, message: 'Parse error' },
      id: null,
    });
  });

  return app;
}

export interface StartStateMcpServerOptions {
  projectRoot?: string;
  host?: string;
  port?: number;
  path?: string;
}

export interface RunningStateMcpServer {
  host: string;
  port: number;
  path: string;
  close(): Promise<void>;
}

export async function startStateMcpServer(
  options: StartStateMcpServerOptions = {},
): Promise<RunningStateMcpServer> {
  const projectRoot = options.projectRoot ?? readProjectRoot();
  const host = options.host ?? DEFAULT_HOST;
  const port = options.port ?? DEFAULT_PORT;
  const mcpPath = normalizePath(options.path ?? DEFAULT_PATH);
  const service = new StateMcpService(projectRoot);
  const app = createStateMcpApp(service, { host, path: mcpPath });

  const httpServer = createServer(app);
  await new Promise<void>((resolveListen, rejectListen) => {
    const onError = (error: Error) => {
      rejectListen(error);
    };

    httpServer.once('error', onError);
    httpServer.listen(port, host, () => {
      httpServer.off('error', onError);
      resolveListen();
    });
  });

  const address = httpServer.address();
  const actualPort = typeof address === 'object' && address !== null ? address.port : port;

  return {
    host,
    port: actualPort,
    path: mcpPath,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        httpServer.close((error?: Error) => {
          if (error) rejectClose(error);
          else resolveClose();
        });
      }),
  };
}

export function readProjectRoot(env: NodeJS.ProcessEnv = process.env): string {
  const projectRoot = env.AGENT_TEAM_PROJECT_ROOT;
  if (!projectRoot) throw new Error('AGENT_TEAM_PROJECT_ROOT is required');
  return resolve(projectRoot);
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

function isEntrypoint(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url);
}

if (isEntrypoint()) {
  try {
    const runtime = await startStateMcpServer();
    console.info(
      `State and evidence MCP server listening on ${runtime.host}:${runtime.port}${runtime.path}`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Failed to start state and evidence MCP server');
    process.exitCode = 1;
  }
}
