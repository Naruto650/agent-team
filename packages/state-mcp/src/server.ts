import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TaskV2Schema, type TaskHandoff, type V2GovernancePlan } from '@agent-team/core';
import {
  ArtifactSchema,
  CommanderAdjudicationSchema,
  ConstructionPlanSchema,
  ConstructionRecordSchema,
  DecisionRecordSchema,
  DecisionRequestSchema,
  EscalationSchema,
  GateReceiptSchema,
  IntegrationRecordV2Schema,
  OrganizationV2Schema,
  PeerMessageSchema,
  PeerParticipantSchema,
  ReviewDecisionV2Schema,
  StampSchema,
  TaskStateTokenSchema,
  HandoffSchema,
  type Handoff,
} from '@agent-team/shared';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import type { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { StateMcpService, type EvidenceInput } from './service.js';
import { V2StateMcpService } from './v2-service.js';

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

function registerV2Tools(server: McpServer, service: V2StateMcpService): void {
  const register = (name: string, description: string, inputSchema: z.ZodType, handler: (input: unknown) => Promise<unknown>) => {
    server.registerTool(name, { title: name, description, inputSchema }, async (input) => toolResult(await handler(input)));
  };

  register(
    'submit_construction_plan',
    'Persist an immutable V2 construction plan for the authenticated producer agent.',
    z.object({ plan: ConstructionPlanSchema }),
    (input) => service.submitConstructionPlan((input as { plan: unknown }).plan),
  );
  register(
    'submit_construction_record',
    'Persist an immutable V2 construction record for the authenticated producer agent.',
    z.object({ record: ConstructionRecordSchema }),
    (input) => service.submitConstructionRecord((input as { record: unknown }).record),
  );
  register(
    'submit_artifact',
    'Persist an immutable V2 artifact for the authenticated producer agent.',
    z.object({ artifact: z.record(z.string(), z.unknown()) }),
    (input) => service.submitArtifact((input as { artifact: unknown }).artifact),
  );
  register(
    'validate_stamp',
    'Recompute the stamp evidence chain and current lifecycle state.',
    z.object({ stampId: z.string().min(1) }),
    (input) => service.validateStamp((input as { stampId: string }).stampId),
  );
  register(
    'record_review',
    'Persist a review; PASS reviews require the signed matching stamp.',
    z.object({ review: ReviewDecisionV2Schema, stamp: StampSchema.optional() }),
    (input) => {
      const value = input as { review: unknown; stamp?: unknown };
      return service.recordReview(value.review, value.stamp);
    },
  );
  register(
    'record_integration',
    'Persist an immutable integration record for the authenticated integrator.',
    z.object({ integration: IntegrationRecordV2Schema }),
    (input) => service.recordIntegration((input as { integration: unknown }).integration),
  );
  register(
    'publish_peer_message',
    'Publish a same-level peer message through the V2 Peer Hub.',
    z.object({
      workflowId: z.string().min(1),
      topic: z.string().min(1),
      message: PeerMessageSchema,
      participants: z.array(PeerParticipantSchema).optional(),
    }),
    (input) => service.publishPeerMessage(input as never),
  );
  register(
    'read_peer_thread',
    'Read a peer thread visible to the authenticated participant or commander.',
    z.object({ communicationId: z.string().min(1) }),
    (input) => service.readPeerThread((input as { communicationId: string }).communicationId),
  );
  register(
    'resolve_peer_thread',
    'Resolve a peer thread as an authenticated participant.',
    z.object({ communicationId: z.string().min(1) }),
    (input) => service.resolvePeerThread((input as { communicationId: string }).communicationId),
  );
  register(
    'submit_escalation',
    'Submit an escalation from the authenticated non-commander agent.',
    z.object({ escalation: EscalationSchema }),
    (input) => service.submitEscalation((input as { escalation: unknown }).escalation),
  );
  register(
    'request_user_decision',
    'Persist a commander-only user decision request.',
    z.object({ request: DecisionRequestSchema }),
    (input) => service.requestUserDecision((input as { request: unknown }).request),
  );
  register(
    'record_user_decision',
    'Persist the commander-authorized decision record for an existing request.',
    z.object({ decisionRequestId: z.string().min(1), record: DecisionRecordSchema }),
    (input) => {
      const value = input as { decisionRequestId: string; record: unknown };
      return service.recordUserDecision(value.record, value.decisionRequestId);
    },
  );
  register(
    'adjudicate_blocked',
    'Apply a commander adjudication with a signed state token and gate receipt.',
    z.object({
      task: TaskV2Schema,
      adjudication: CommanderAdjudicationSchema,
      stateToken: TaskStateTokenSchema,
      gateReceipt: GateReceiptSchema,
      invalidateStampId: z.string().min(1).optional(),
      integrationInputTasks: z.array(TaskV2Schema).optional(),
    }),
    (input) => service.adjudicateBlocked(input as never),
  );
}

export function createStateMcpServer(service: StateMcpService, v2Service?: V2StateMcpService): McpServer {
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

  if (v2Service) registerV2Tools(server, v2Service);

  return server;
}

export interface StateMcpAppOptions {
  host?: string;
  path?: string;
  v2Service?: V2StateMcpService;
}

export function createStateMcpApp(
  service: StateMcpService,
  options: StateMcpAppOptions = {},
): Express {
  const host = options.host ?? DEFAULT_HOST;
  const mcpPath = normalizePath(options.path ?? DEFAULT_PATH);
  const app = createMcpExpressApp({ host });

  app.post(mcpPath, async (request: Request, response: Response) => {
    const server = createStateMcpServer(service, options.v2Service);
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
  v2Service?: V2StateMcpService;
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
  const v2Service = options.v2Service ?? (await createV2ServiceFromEnv(projectRoot, process.env));
  const app = createStateMcpApp(service, {
    host,
    path: mcpPath,
    ...(v2Service ? { v2Service } : {}),
  });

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

async function createV2ServiceFromEnv(
  projectRoot: string,
  env: NodeJS.ProcessEnv,
): Promise<V2StateMcpService | undefined> {
  const organizationPath = env.AGENT_TEAM_V2_ORGANIZATION_PATH;
  const governancePlanPath = env.AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH;
  const callerAgentId = env.AGENT_TEAM_AGENT_ID;
  const authoritySecret = env.AGENT_TEAM_AUTHORITY_SECRET;
  const issuerKeyId = env.AGENT_TEAM_AUTHORITY_KEY_ID;
  if (!organizationPath && !governancePlanPath && !callerAgentId && !authoritySecret && !issuerKeyId) {
    return undefined;
  }
  if (!organizationPath || !governancePlanPath || !callerAgentId || !authoritySecret || !issuerKeyId) {
    throw new Error(
      'V2 MCP requires AGENT_TEAM_V2_ORGANIZATION_PATH, AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH, AGENT_TEAM_AGENT_ID, AGENT_TEAM_AUTHORITY_SECRET and AGENT_TEAM_AUTHORITY_KEY_ID',
    );
  }
  const organization = OrganizationV2Schema.parse(
    JSON.parse(await readFile(resolve(organizationPath), 'utf8')) as unknown,
  );
  const governancePlan = JSON.parse(
    await readFile(resolve(governancePlanPath), 'utf8'),
  ) as V2GovernancePlan;
  return new V2StateMcpService({
    root: projectRoot,
    callerAgentId,
    organization,
    governancePlan,
    authoritySecret,
    issuerKeyId,
  });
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
