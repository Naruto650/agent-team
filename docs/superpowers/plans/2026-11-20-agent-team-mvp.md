# Agent Team MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Deliver the first usable Agent Team MVP: persistent workflow engine, task and handoff storage, Codex agent runner, CLI, plugin instruction path, and optional read-only dashboard.

**Architecture:** Extend `packages/core` with a workflow service and JSON store. Add `packages/agent-runner` for fake and Codex runners. Add `packages/cli` for user commands. Upgrade the event server and dashboard to expose workflow snapshots and tasks. Keep the plugin as the Codex entry point and keep the dashboard optional.

**Tech Stack:** TypeScript, Node 24, pnpm, Zod, Vitest, JSON/JSONL, Codex app-server JSON-RPC.

**Spec:** `docs/策划案.md`

## Global Constraints

- Project-local `.team/` storage only.
- Plugin path must work without the dashboard.
- No automatic external publish or destructive operation.
- All task changes are test-first.
- ProjectGuard must run before any child thread is dispatched.
- Real agent execution must be opt-in; fake runner remains the default for tests.
- No cloud dependencies.

---

### Task 1: Workflow Store

**Files:**
- Create: `packages/core/src/store/json-store.ts`
- Create: `packages/core/src/workflow/types.ts`
- Create: `packages/core/test/workflow-store.test.ts`

**Interfaces:**
- `WorkflowStatus = 'draft' | 'planning' | 'awaiting_approval' | 'running' | 'reviewing' | 'integrating' | 'done' | 'blocked'`
- `WorkflowRecord { id, goal, status, plan, departments, tasks, createdAt, updatedAt }`
- `JsonProjectStore` with `init()`, `readWorkflow()`, `writeWorkflow()`, `appendEvent()`.

- [x] Write tests for init, write/read round-trip, and event persistence.
- [x] Run tests and watch them fail.
- [x] Implement atomic JSON writes (temp file + rename) and JSONL append.
- [x] Run tests and commit.

### Task 2: Workflow Service

**Files:**
- Create: `packages/core/src/workflow/workflow-service.ts`
- Create: `packages/core/test/workflow-service.test.ts`

**Interfaces:**
- `createWorkflow(goal, plan)`
- `approveWorkflow()`
- `startWorkflow()`
- `completeTask(taskId, handoff)`
- `reviewDepartment(departmentId, result)`
- `integrateDepartment(departmentId)`
- `integrateProject()`
- `finalReview(result)`

- [x] Write tests for the two-integration, three-review happy path.
- [x] Write tests proving execution cannot start before approval.
- [x] Implement the state transitions.
- [x] Run tests and commit.

### Task 3: Agent Runner Interface and Fake Runner

**Files:**
- Create: `packages/agent-runner/package.json`
- Create: `packages/agent-runner/src/types.ts`
- Create: `packages/agent-runner/src/fake-runner.ts`
- Create: `packages/agent-runner/test/fake-runner.test.ts`

**Interfaces:**
- `AgentTask { taskId, prompt, cwd, projectId, writeScope, acceptance }`
- `AgentResult { taskId, status, summary, changedFiles, evidence }`
- `AgentRunner.runTask(task): Promise<AgentResult>`

- [x] Write tests for deterministic fake results.
- [x] Implement the fake runner.
- [x] Run tests and commit.

### Task 4: Codex Turn Runner

**Files:**
- Modify: `packages/codex-adapter/src/app-server-client.ts`
- Create: `packages/codex-adapter/src/turn-runner.ts`
- Create: `packages/codex-adapter/test/turn-runner.test.ts`

**Interfaces:**
- Extend `AppServerClient` with notification subscription and `waitForNotification`.
- `CodexTurnRunner implements AgentRunner`.
- `runTask` creates a durable thread with project context, starts a turn, waits for `turn/completed`, and extracts final `agentMessage` text.

- [x] Write tests with a fake app-server transport for turn completion and agent message extraction.
- [x] Implement notification handling.
- [x] Implement the runner.
- [x] Run tests and commit.

### Task 5: CLI

**Files:**
- Create: `packages/cli/package.json`
- Create: `packages/cli/src/index.ts`
- Create: `packages/cli/src/commands.ts`
- Create: `packages/cli/test/cli.test.ts`
- Modify: `package.json`

**Commands:**
- `init --root <path>`
- `plan --file <path>`
- `approve`
- `run --runner fake|codex`
- `status`
- `dashboard`
- `verify`

- [x] Write command parser and service integration tests.
- [x] Implement commands against the workflow service.
- [x] Run tests and commit.

### Task 6: Dashboard Snapshot API and Read-only Team UI

**Files:**
- Modify: `packages/core/src/server/local-event-server.ts`
- Modify: `apps/dashboard/index.html`
- Modify: `apps/dashboard/src/main.js`
- Modify: `apps/dashboard/src/styles.css`
- Create: `apps/dashboard/test/snapshot-api.test.ts`

**Interfaces:**
- `GET /snapshot?workflowId=...` returns workflow, tasks, handoffs, and events.
- Dashboard renders workflow status, task cards, and event timeline.
- SSE remains live; reconnect remains supported.

- [x] Write snapshot API test.
- [x] Implement snapshot endpoint and dashboard rendering.
- [x] Run tests and commit.

### Task 7: Plugin Skill Integration

**Files:**
- Modify: `packages/codex-plugin/skills/agent-team/SKILL.md`
- Create: `packages/codex-plugin/skills/agent-team/reference.md`
- Modify: `packages/codex-plugin/test/plugin-manifest.test.ts`

**Behavior:**
- Skill instructs Codex to use CLI workflow commands.
- Skill requires a full intake and one approval.
- Skill prevents ordinary execution questions.
- Skill requires ProjectGuard and logs.

- [x] Write manifest/skill content tests.
- [x] Update skill instructions.
- [x] Run tests and commit.

### Task 8: First End-to-End MVP Acceptance

**Files:**
- Create: `examples/personal-site/plan.json`
- Create: `scripts/mvp-smoke.ts`
- Create: `docs/mvp-acceptance.md`

- [x] Run fake runner end-to-end from plan to done.
- [x] Verify `.team/` workflow, tasks, handoffs, reviews, integrations, and events exist.
- [x] Verify dashboard snapshot contains the completed project.
- [x] Run the full suite and typecheck.
- [x] Commit and merge to main.

### Verification

```bash
pnpm test
pnpm typecheck
pnpm tsx scripts/mvp-smoke.ts
```

