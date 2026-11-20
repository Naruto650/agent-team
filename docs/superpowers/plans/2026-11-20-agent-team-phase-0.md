# Agent Team Phase 0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 建立 Agent Team 的可运行工程骨架，并完成 ProjectGuard、事件流、Codex app-server 适配、插件骨架和“插件单独闭环”的第一轮技术验证。

**Architecture:** 使用 pnpm monorepo。`packages/core` 保存工作流、组织、任务、ProjectGuard、日志和本地事件服务；`packages/codex-adapter` 封装 Codex app-server；`packages/codex-plugin` 保存插件入口和 Skill；`apps/dashboard` 先提供最小只读监控页。第一阶段不接入云服务，不引入原生数据库依赖。

**Tech Stack:** TypeScript, Node.js 24, pnpm workspace, Vitest, Zod, React + Vite（监控台后续任务启用）, JSON/JSONL file store, Codex app-server JSON-RPC.

**Spec:** `docs/策划案.md`

## Global Constraints

- 只支持 Codex 作为第一版宿主。
- 插件必须单独可用，监控台完全可选。
- 所有状态存储必须项目本地化，默认放在 `.team/`。
- 不允许默认写入项目外路径。
- 不允许自动执行不可逆、支付、发布、权限和隐私操作。
- 所有功能代码必须测试先行。
- 每个任务独立可测试、独立提交。
- 第一版不使用 SQLite 或原生数据库模块。
- 本地 HTTP 服务只监听 `127.0.0.1`，需要访问令牌。
- 所有日志不得包含密钥、Token 或隐私数据。
- 任何新建子线程都必须经过 ProjectGuard 校验。
- 未通过 ProjectGuard 的工作流必须停止，不允许降级继续。

---

### Task 1: Monorepo 工程骨架

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `vitest.config.ts`
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/src/index.ts`
- Create: `packages/core/test/smoke.test.ts`
- Create: `.editorconfig`
- Create: `.prettierrc.json`

**Interfaces:**
- Consumes: none
- Produces: `@agent-team/core` package and `pnpm test` command.

- [x] **Step 1: Write the failing smoke test**

```ts
import { describe, expect, it } from 'vitest';
import { CORE_VERSION } from '../src/index';

describe('core package', () => {
  it('exports a version', () => {
    expect(CORE_VERSION).toBe('0.0.0');
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/core/test/smoke.test.ts`

Expected: FAIL because `@agent-team/core` or `CORE_VERSION` does not exist.

- [x] **Step 3: Create workspace configuration and minimal export**

`package.json` must define scripts:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --build",
    "lint": "eslint ."
  }
}
```

`packages/core/src/index.ts`:

```ts
export const CORE_VERSION = '0.0.0';
```

- [x] **Step 4: Run the test and verify it passes**

Run: `pnpm install`

Run: `pnpm test -- --run packages/core/test/smoke.test.ts`

Expected: PASS, 1 test.

- [x] **Step 5: Commit**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json vitest.config.ts .editorconfig .prettierrc.json packages/core
git commit -m "chore: scaffold pnpm workspace"
```

---

### Task 2: 共享领域模型与校验

**Files:**
- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `packages/shared/src/domain.ts`
- Create: `packages/shared/src/index.ts`
- Create: `packages/shared/test/domain.test.ts`
- Modify: `pnpm-workspace.yaml`

**Interfaces:**
- Produces: `ProjectContextSchema`, `ThreadRecordSchema`, `TaskPacketSchema`, `HandoffSchema`, `WorkflowEventSchema` and matching TypeScript types.
- Consumes: `zod`.

- [x] **Step 1: Write failing validation tests**

```ts
import { describe, expect, it } from 'vitest';
import {
  ProjectContextSchema,
  ThreadRecordSchema,
  TaskPacketSchema,
} from '../src/domain';

describe('domain schemas', () => {
  it('accepts a valid project context', () => {
    expect(ProjectContextSchema.parse({
      projectId: 'p1',
      projectRoot: 'F:/workspace/project',
      anchorThreadId: 't-root',
    }).projectId).toBe('p1');
  });

  it('rejects a thread without projectId', () => {
    expect(() => ThreadRecordSchema.parse({
      threadId: 't-child',
      parentThreadId: 't-root',
      cwd: 'F:/workspace/project',
      projectId: null,
      role: 'team',
      status: 'active',
    })).toThrow();
  });

  it('requires an explicit acceptance list', () => {
    expect(() => TaskPacketSchema.parse({
      taskId: 'T-1',
      goal: 'do work',
      writeScope: ['src/**'],
    })).toThrow();
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/shared/test/domain.test.ts`

Expected: FAIL because schemas are not implemented.

- [x] **Step 3: Implement schemas**

```ts
export const ProjectContextSchema = z.object({
  projectId: z.string().min(1),
  projectRoot: z.string().min(1),
  anchorThreadId: z.string().min(1),
});

export const ThreadRecordSchema = z.object({
  threadId: z.string().min(1),
  parentThreadId: z.string().min(1).nullable(),
  cwd: z.string().min(1),
  projectId: z.string().min(1),
  role: z.enum(['command', 'department', 'team']),
  status: z.enum(['created', 'verified', 'working', 'review', 'done', 'blocked', 'orphaned']),
});

export const TaskPacketSchema = z.object({
  taskId: z.string().min(1),
  goal: z.string().min(1),
  writeScope: z.array(z.string().min(1)).min(1),
  acceptance: z.array(z.string().min(1)).min(1),
});
```

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --run packages/shared/test/domain.test.ts`

Expected: PASS, 3 tests.

- [x] **Step 5: Commit**

```bash
git add pnpm-workspace.yaml packages/shared
git commit -m "feat: add shared domain schemas"
```

---

### Task 3: ProjectGuard 项目归属校验

**Files:**
- Create: `packages/core/src/project-guard/types.ts`
- Create: `packages/core/src/project-guard/project-guard.ts`
- Create: `packages/core/src/project-guard/index.ts`
- Create: `packages/core/test/project-guard.test.ts`

**Interfaces:**
- Consumes: `ProjectContext`, `ThreadRecord`
- Produces:
  - `type ThreadMetadata = { threadId: string; projectId: string | null; cwd: string }`
  - `interface ThreadProjectRepairer { reassignProject(threadId: string, projectId: string): Promise<ThreadMetadata>; }`
  - `verifyProjectMembership(context, metadata, repairer): Promise<{ status: 'verified' | 'repaired'; metadata: ThreadMetadata }>`
  - Throws `ProjectGuardError` for mismatches that cannot be repaired.

- [x] **Step 1: Write failing tests**

```ts
import { describe, expect, it, vi } from 'vitest';
import { verifyProjectMembership } from '../src/project-guard';

const context = {
  projectId: 'p1',
  projectRoot: 'F:/workspace/project',
  anchorThreadId: 't-root',
};

describe('ProjectGuard', () => {
  it('accepts a matching project and cwd', async () => {
    const result = await verifyProjectMembership(context, {
      threadId: 't1',
      projectId: 'p1',
      cwd: 'F:/workspace/project/src',
    }, { reassignProject: vi.fn() });

    expect(result.status).toBe('verified');
  });

  it('repairs a missing project id', async () => {
    const reassignProject = vi.fn().mockResolvedValue({
      threadId: 't1',
      projectId: 'p1',
      cwd: 'F:/workspace/project/src',
    });

    const result = await verifyProjectMembership(context, {
      threadId: 't1',
      projectId: null,
      cwd: 'F:/workspace/project/src',
    }, { reassignProject });

    expect(result.status).toBe('repaired');
    expect(reassignProject).toHaveBeenCalledWith('t1', 'p1');
  });

  it('rejects a thread outside the project root', async () => {
    await expect(verifyProjectMembership(context, {
      threadId: 't1',
      projectId: 'p1',
      cwd: 'F:/other/project',
    }, { reassignProject: vi.fn() })).rejects.toThrow('outside project root');
  });

  it('fails if repair still returns a wrong project', async () => {
    await expect(verifyProjectMembership(context, {
      threadId: 't1',
      projectId: null,
      cwd: 'F:/workspace/project/src',
    }, {
      reassignProject: vi.fn().mockResolvedValue({
        threadId: 't1',
        projectId: 'p2',
        cwd: 'F:/workspace/project/src',
      }),
    })).rejects.toThrow('repair failed');
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/core/test/project-guard.test.ts`

Expected: FAIL because `verifyProjectMembership` does not exist.

- [x] **Step 3: Implement minimal ProjectGuard**

Use `path.resolve` and `path.relative` to check that `cwd` is inside `projectRoot`. Normalize Windows paths. Do not use string `startsWith` alone.

Algorithm:

1. If `projectId === context.projectId` and cwd is inside root, return `verified`.
2. If projectId differs and cwd is outside root, throw `ProjectGuardError('outside project root')`.
3. Call `repairer.reassignProject`.
4. Re-read returned metadata.
5. If repaired metadata matches, return `repaired`.
6. Otherwise throw `ProjectGuardError('repair failed')`.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --run packages/core/test/project-guard.test.ts`

Expected: PASS, 4 tests.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/project-guard packages/core/test/project-guard.test.ts
git commit -m "feat: add project guard membership verification"
```

---

### Task 4: 事件日志 JSONL

**Files:**
- Create: `packages/core/src/events/event-log.ts`
- Create: `packages/core/src/events/index.ts`
- Create: `packages/core/test/event-log.test.ts`

**Interfaces:**
- Produces:
  - `interface WorkflowEvent { eventId: string; type: string; ts: string; workflowId: string; payload: Record<string, unknown>; }`
  - `class EventLog { constructor(filePath: string); append(event: WorkflowEvent): Promise<void>; readAll(): Promise<WorkflowEvent[]>; readAfter(lastEventId?: string): Promise<WorkflowEvent[]>; }`

- [x] **Step 1: Write failing tests**

```ts
import { mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { EventLog } from '../src/events';

async function makeLog() {
  const dir = await mkdtemp(join(tmpdir(), 'agent-team-events-'));
  return { dir, file: join(dir, 'events.jsonl'), log: new EventLog(join(dir, 'events.jsonl')) };
}

describe('EventLog', () => {
  it('appends JSONL events and reads them back', async () => {
    const { file, log } = await makeLog();
    await log.append({ eventId: 'EV-1', type: 'workflow.started', ts: '2026-11-20T00:00:00Z', workflowId: 'WF-1', payload: {} });

    expect(await log.readAll()).toHaveLength(1);
    expect((await readFile(file, 'utf8')).trim().split('\n')).toHaveLength(1);
  });

  it('reads events after a given event id', async () => {
    const { log } = await makeLog();
    await log.append({ eventId: 'EV-1', type: 'a', ts: 't1', workflowId: 'WF-1', payload: {} });
    await log.append({ eventId: 'EV-2', type: 'b', ts: 't2', workflowId: 'WF-1', payload: {} });

    expect((await log.readAfter('EV-1')).map(e => e.eventId)).toEqual(['EV-2']);
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/core/test/event-log.test.ts`

Expected: FAIL because `EventLog` does not exist.

- [x] **Step 3: Implement EventLog**

Use `fs.appendFile` with one JSON object per line. Ensure the directory exists once. `readAll` parses non-empty lines and throws a clear error for invalid JSON. `readAfter` returns events after the matching event ID; if the ID is absent, return all events.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --run packages/core/test/event-log.test.ts`

Expected: PASS, 2 tests.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/events packages/core/test/event-log.test.ts
git commit -m "feat: add append-only workflow event log"
```

---

### Task 5: 本地事件服务与 SSE

**Files:**
- Create: `packages/core/src/server/local-event-server.ts`
- Create: `packages/core/test/local-event-server.test.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: `EventLog`
- Produces:
  - `startEventServer({ eventLog, token }): Promise<{ port: number; url: string; close(): Promise<void>; }>`
  - `GET /health`
  - `GET /events?workflowId=...` returns JSON snapshot.
  - `GET /events/stream?workflowId=...` returns `text/event-stream`.
  - All endpoints require `Authorization: Bearer <token>`.

- [x] **Step 1: Write failing server test**

```ts
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { EventLog } from '../src/events';
import { startEventServer } from '../src/server/local-event-server';

describe('local event server', () => {
  it('requires a token and returns a snapshot', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-server-'));
    const log = new EventLog(join(dir, 'events.jsonl'));
    await log.append({ eventId: 'EV-1', type: 'workflow.started', ts: 't1', workflowId: 'WF-1', payload: {} });
    const server = await startEventServer({ eventLog: log, token: 'secret' });

    try {
      const unauthorized = await fetch(`${server.url}/events?workflowId=WF-1`);
      expect(unauthorized.status).toBe(401);

      const response = await fetch(`${server.url}/events?workflowId=WF-1`, {
        headers: { authorization: 'Bearer secret' },
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ events: [{ eventId: 'EV-1' }] });
    } finally {
      await server.close();
    }
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/core/test/local-event-server.test.ts`

Expected: FAIL because `startEventServer` does not exist.

- [x] **Step 3: Implement server**

Use `node:http`. Bind to `127.0.0.1` on port `0`. Implement `/health`, `/events`, and `/events/stream`. Snapshot endpoint filters by `workflowId`. SSE sends `id: <eventId>` and `data: <json>\n\n`. Keep the first implementation polling the event log every 250ms; later replace with an in-process event bus.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --run packages/core/test/local-event-server.test.ts`

Expected: PASS, 1 test.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/server packages/core/test/local-event-server.test.ts packages/core/src/index.ts
git commit -m "feat: add local event server"
```

---

### Task 6: Codex App Server 客户端与 ProjectGuard 适配

**Files:**
- Create: `packages/codex-adapter/package.json`
- Create: `packages/codex-adapter/tsconfig.json`
- Create: `packages/codex-adapter/src/app-server-client.ts`
- Create: `packages/codex-adapter/src/project-repairer.ts`
- Create: `packages/codex-adapter/src/index.ts`
- Create: `packages/codex-adapter/test/app-server-client.test.ts`
- Create: `scripts/spike-thread-project.ts`
- Modify: `package.json`

**Interfaces:**
- Produces:
  - `class AppServerClient { constructor(options: { command: string; args: string[] }); start(): Promise<void>; request<T>(method: string, params: unknown): Promise<T>; notify(method: string, params?: unknown): Promise<void>; close(): Promise<void>; }`
  - `createCodexProjectRepairer(client: AppServerClient): ThreadProjectRepairer`
  - `readThreadMetadata(client, threadId): Promise<ThreadMetadata>`
- Consumes: `ThreadProjectRepairer` from `@agent-team/core`.

- [x] **Step 1: Write failing client tests with a fake transport**

```ts
import { describe, expect, it } from 'vitest';
import { AppServerClient } from '../src/app-server-client';

describe('AppServerClient', () => {
  it('performs initialize and initialized handshake', async () => {
    const sent: string[] = [];
    const client = new AppServerClient({
      command: 'fake',
      args: [],
      transport: {
        write: (line) => sent.push(line),
        onLine: () => {},
        close: async () => {},
      },
    });

    await client.start();

    expect(sent[0]).toContain('"method":"initialize"');
    expect(sent[1]).toContain('"method":"initialized"');
  });

  it('resolves a request by id', async () => {
    const client = new AppServerClient({
      command: 'fake',
      args: [],
      transport: {
        write: () => {},
        onLine: () => {},
        close: async () => {},
      },
    });

    const pending = client.request('thread/read', { threadId: 't1' });
    client.handleLine(JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      result: { thread: { id: 't1', projectId: 'p1', cwd: 'F:/workspace/project' } },
    }));

    await expect(pending).resolves.toMatchObject({ thread: { id: 't1' } });
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/codex-adapter/test/app-server-client.test.ts`

Expected: FAIL because `AppServerClient` is not implemented.

- [x] **Step 3: Implement minimal JSON-RPC client**

Handshake request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "clientInfo": {
      "name": "agent-team",
      "title": "Agent Team",
      "version": "0.1.0"
    },
    "capabilities": null
  }
}
```

Then send:

```json
{ "jsonrpc": "2.0", "method": "initialized" }
```

The client must:

- Spawn `codex` with args `app-server --listen stdio://`.
- Read newline-delimited JSON.
- Match responses by numeric ID.
- Keep notifications separate.
- Reject pending requests on close.
- Use a 30-second request timeout.

- [x] **Step 4: Implement project repairer**

`createCodexProjectRepairer(client)` must call `thread/metadata/update` with `{ threadId, projectId }`, then call `thread/read` and return `{ threadId, projectId, cwd }`.

- [x] **Step 5: Implement manual spike script**

`scripts/spike-thread-project.ts` must:

1. Read `CODEX_PROJECT_ID` and `CODEX_PROJECT_ROOT` from env.
2. Start app-server.
3. Create two child threads using `thread/start` with `{ projectId, cwd }`.
4. Read each thread with `thread/read`.
5. Run `verifyProjectMembership` on each.
6. Print a JSON report.
7. Exit non-zero if verification fails.

- [x] **Step 6: Run tests and spike**

Run: `pnpm test -- --run packages/codex-adapter/test/app-server-client.test.ts`

Expected: PASS, 2 tests.

Manual spike command:

```bash
CODEX_PROJECT_ID=<project-id> CODEX_PROJECT_ROOT="F:/codex project/team" pnpm tsx scripts/spike-thread-project.ts
```

Expected: both child threads show `verified` or `repaired`, and their `cwd` stays inside the project root.

- [x] **Step 7: Commit**

```bash
git add packages/codex-adapter scripts/spike-thread-project.ts package.json
git commit -m "feat: add codex app-server adapter spike"
```

---

### Task 7: Codex 插件骨架

**Files:**
- Create: `packages/codex-plugin/.codex-plugin/plugin.json`
- Create: `packages/codex-plugin/.codex-plugin/assets/logo.svg`
- Create: `packages/codex-plugin/skills/agent-team/SKILL.md`
- Create: `packages/codex-plugin/test/plugin-manifest.test.ts`
- Create: `packages/codex-plugin/package.json`
- Create: `packages/codex-plugin/tsconfig.json`

**Interfaces:**
- Produces: a Codex plugin with one Skill and a valid manifest.
- Consumes: none.

- [x] **Step 1: Write failing manifest test**

```ts
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('plugin manifest', () => {
  it('contains required fields and skill directory', async () => {
    const manifest = JSON.parse(await readFile(join(__dirname, '../.codex-plugin/plugin.json'), 'utf8'));

    expect(manifest.name).toBe('agent-team');
    expect(manifest.skills).toBe('./skills/');
    expect(manifest.interface.displayName).toBe('Agent Team');
    expect(manifest.license).toBeTruthy();
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/codex-plugin/test/plugin-manifest.test.ts`

Expected: FAIL because manifest does not exist.

- [x] **Step 3: Create plugin manifest**

Use the same structural pattern as installed Codex plugins. Required fields:

- `name`
- `description`
- `skills`
- `license`
- `version`
- `repository`
- `interface.displayName`
- `interface.shortDescription`
- `interface.category`
- `interface.capabilities`

- [x] **Step 4: Create Skill entry**

`SKILL.md` must state:

- Agent Team starts only on explicit user request.
- In normal conversation, do not invoke the workflow.
- Before implementation, ask all blocking requirements.
- After user approval, do not ask ordinary progress questions.
- All sub-thread creation must call the core ProjectGuard.
- All tasks require logs and handoffs.

- [x] **Step 5: Run test to verify it passes**

Run: `pnpm test -- --run packages/codex-plugin/test/plugin-manifest.test.ts`

Expected: PASS, 1 test.

- [x] **Step 6: Commit**

```bash
git add packages/codex-plugin
git commit -m "feat: add codex plugin skeleton"
```

---

### Task 8: 最小只读监控页

**Files:**
- Create: `apps/dashboard/package.json`
- Create: `apps/dashboard/index.html`
- Create: `apps/dashboard/src/main.ts`
- Create: `apps/dashboard/src/styles.css`
- Create: `apps/dashboard/test/dashboard.test.ts`
- Modify: `packages/core/src/server/local-event-server.ts`
- Modify: `pnpm-workspace.yaml`

**Interfaces:**
- Consumes: local event server.
- Produces: read-only page showing workflow events and reconnect state.

- [x] **Step 1: Write failing UI content test**

```ts
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('dashboard shell', () => {
  it('contains team status panels', async () => {
    const html = await readFile(join(__dirname, '../index.html'), 'utf8');
    expect(html).toContain('Agent Team');
    expect(html).toContain('团队状态');
    expect(html).toContain('施工事件');
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run apps/dashboard/test/dashboard.test.ts`

Expected: FAIL because dashboard files do not exist.

- [x] **Step 3: Implement minimal read-only page**

The page must:

- Show `Agent Team` title.
- Show a status area.
- Show an event list.
- Connect to `/events/stream?workflowId=...`.
- Use EventSource.
- Display `连接中 / 已连接 / 已断开`.
- Reconnect automatically.
- Never send control commands.

- [x] **Step 4: Serve dashboard from core**

Add static serving to `local-event-server` for `/dashboard`. Token must still be required for API; static assets can be served without token for local development, but API remains protected.

- [x] **Step 5: Run test to verify it passes**

Run: `pnpm test -- --run apps/dashboard/test/dashboard.test.ts`

Expected: PASS, 1 test.

- [x] **Step 6: Commit**

```bash
git add apps/dashboard packages/core/src/server/local-event-server.ts pnpm-workspace.yaml
git commit -m "feat: add minimal read-only dashboard"
```

---

### Task 9: 模拟插件单独闭环

**Files:**
- Create: `packages/core/src/simulation/fake-workflow.ts`
- Create: `packages/core/test/fake-workflow.test.ts`
- Create: `scripts/run-phase-0-sim.ts`

**Interfaces:**
- Produces:
  - `runFakeWorkflow({ storeDir }): Promise<{ status: 'done'; events: WorkflowEvent[]; handoffs: number; reviews: number; integrations: number; }>`
- This is a simulation only. It must not call real models.

- [x] **Step 1: Write failing end-to-end test**

```ts
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { runFakeWorkflow } from '../src/simulation/fake-workflow';

describe('fake plugin-only workflow', () => {
  it('completes two integrations and three reviews', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-flow-'));
    const result = await runFakeWorkflow({ storeDir: dir });

    expect(result.status).toBe('done');
    expect(result.handoffs).toBe(3);
    expect(result.reviews).toBe(3);
    expect(result.integrations).toBe(2);
    expect(result.events.some(e => e.type === 'workflow.completed')).toBe(true);
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --run packages/core/test/fake-workflow.test.ts`

Expected: FAIL because `runFakeWorkflow` does not exist.

- [x] **Step 3: Implement fake workflow**

Simulate:

```text
intake
→ plan
→ approval
→ three team handoffs
→ team self-check
→ department review
→ department integration
→ project integration
→ final review
→ done
```

Write all events to `EventLog`. Do not call real agents, network, or external commands.

- [x] **Step 4: Implement CLI spike**

`scripts/run-phase-0-sim.ts` runs the fake workflow in a temporary directory and prints the event summary.

- [x] **Step 5: Run test and CLI**

Run: `pnpm test -- --run packages/core/test/fake-workflow.test.ts`

Expected: PASS, 1 test.

Run: `pnpm tsx scripts/run-phase-0-sim.ts`

Expected: prints `status: done`, `handoffs: 3`, `reviews: 3`, `integrations: 2`.

- [x] **Step 6: Commit**

```bash
git add packages/core/src/simulation packages/core/test/fake-workflow.test.ts scripts/run-phase-0-sim.ts
git commit -m "test: add plugin-only workflow simulation"
```

---

### Task 10: Phase 0 验收报告与全量验证

**Files:**
- Create: `docs/phase-0-report.md`
- Create: `docs/protocol/workflow.md`
- Create: `docs/protocol/events.md`
- Create: `docs/protocol/security.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: all previous tasks.
- Produces: Phase 0 exit report and developer onboarding docs.

- [x] **Step 1: Write documentation checks**

Create `tests/phase-0-docs.test.ts` that verifies required docs exist and have content.

- [x] **Step 2: Run check to verify it fails**

Run: `pnpm test -- --run tests/phase-0-docs.test.ts`

Expected: FAIL because docs do not exist.

- [x] **Step 3: Write docs**

`phase-0-report.md` must include:

- Spike A result: ProjectGuard
- Spike B result: plugin and dashboard communication
- Spike C result: plugin-only simulated workflow
- Spike D result: autonomy policy acceptance
- Remaining risks
- Go/no-go decision for Phase 1

- [x] **Step 4: Run full verification**

Run:

```bash
pnpm typecheck
pnpm test
pnpm tsx scripts/run-phase-0-sim.ts
```

Expected: all pass.

- [x] **Step 5: Commit**

```bash
git add docs README.md tests
git commit -m "docs: complete phase 0 verification baseline"
```

---

## Self-Review Checklist

- [x] 每个任务都有独立测试周期。
- [x] 所有生产代码都有先行失败测试。
- [x] ProjectGuard 同时校验 projectId 和 cwd。
- [x] 插件单独模式不依赖监控台。
- [x] 事件服务只监听本地地址并校验 token。
- [x] 模拟工作流包含三次审查和两次整合。
- [x] Codex app-server 适配有真实手工 spike。
- [x] 所有日志不包含密钥。
- [x] 文档覆盖工作流、事件、安全。
- [x] Phase 0 报告明确 Go/No-Go。

## Execution Note

本计划只覆盖 Phase 0。Phase 0 通过后，再为 Phase 1 核心引擎编写新的实施计划，不能把完整 MVP 塞进一个计划里。


