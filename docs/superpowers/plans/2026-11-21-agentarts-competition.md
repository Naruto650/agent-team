# AgentArts Competition Edition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert Agent Team from a local Codex/ZCode plugin into a competition-ready, AgentArts-hosted multi-agent software project governance platform for Huawei ICT Competition Innovation Track, Topic 2.

**Architecture:** AgentArts owns agent construction, orchestration, runtime, models, tools, knowledge, MCP/Skills, traces and evaluation. Agent Team owns project-level governance: task packets, department/team assignment, three review gates, two integrations, construction records, consistency contracts, and the mission-control website. The recommended final shape is a hybrid application: AgentArts-native agents and workflows with a thin Agent Team web/control service.

**Tech Stack:** Huawei Cloud AgentArts, Huawei Cloud MaaS, AgentArts MCP/Skills, TypeScript, Node.js, Zod, local HTTP/SSE dashboard, JSONL evidence logs.

**Spec:** `docs/策划案.md`

## Global Constraints

- Competition: 11th Huawei ICT Competition, Innovation Track, 2026-11-21 rules snapshot.
- Track: Topic 2, “基于华为云 AgentArts 智能体开发平台的 Agent 设计和应用”.
- Direction: innovation exploration first, efficiency improvement second.
- Team: 3 students and 1 same-school advisor; registration closes 2026-11-30 23:59:59.
- Initial round: 2026-12; China final: 2027-03; global final: 2027-05.
- Core agents must be built, orchestrated and deployed on AgentArts; the dashboard may be an external web application.
- Dashboard remains optional and read-only; the governance service must be usable without it.
- Never expose API keys, tokens, raw hidden reasoning, or private data in logs or UI.
- Do not claim a real AgentArts deployment until a live endpoint has been verified.
- Preserve historical acceptance documents and do not rewrite observed test results.

---

### Task 1: Establish the competition specification

**Files:**
- Create: `docs/competition/COMPETITION_RULES.md`
- Create: `docs/competition/roadmap.md`
- Create: `docs/competition/submission-checklist.md`

**Interfaces:**
- Consumes: official 11th Innovation Track page and track 2 material requirements.
- Produces: one canonical rules snapshot, one dated milestone plan, and one submission checklist.

- [ ] **Step 1: Write the rules snapshot**

Record dates, topic choices, topic 2 directions, team rules, review gates, scoring, required materials, and award counts. Mark the document as a snapshot taken on 2026-11-21 and link the official page.

- [ ] **Step 2: Write the roadmap**

Include registration, initial submission, China final, global final, and a weekly work sequence. Separate facts from assumptions.

- [ ] **Step 3: Write the submission checklist**

Include initial-round Word/PPT/video/demo files, China-final deployed demo URL, Agent design document, Skill/MCP description, and community share post evidence.

- [ ] **Step 4: Verify the documents**

Run: `rg -n "2026-11-30|2027-03|2027-05|赛题 2|60%|40%" docs/competition`

Expected: every required date and scoring rule appears in the snapshot.

- [ ] **Step 5: Commit**

```bash
git add docs/competition
git commit -m "docs: add competition rules and roadmap"
```

### Task 2: Replace the canonical product plan with the AgentArts edition

**Files:**
- Modify: `docs/策划案.md`
- Modify: `PRODUCT.md`
- Modify: `README.md`
- Keep: `docs/legacy/策划案-v0.1.md` as historical context.

**Interfaces:**
- Consumes: Task 1 rules snapshot and the agreed hybrid architecture.
- Produces: a single competition-edition specification that later code tasks cite.

- [ ] **Step 1: Rewrite `docs/策划案.md`**

Define the product as “AgentArts 上的多智能体软件项目治理与可视化指挥平台”. Add the AgentArts role, external dashboard role, three-level organization, adaptive dispatch, three reviews, two integrations, consistency contracts, evidence records, and final deliverables.

- [ ] **Step 2: Update `PRODUCT.md`**

Replace Codex-plugin-only stack language with AgentArts + governance service + optional web dashboard language. Preserve the product-schema comment used by the design checker.

- [ ] **Step 3: Update `README.md`**

Make the AgentArts path the mainline. Keep Codex and ZCode sections under a clearly labeled “legacy/local adapters” section.

- [ ] **Step 4: Check for stale mainline claims**

Run: `rg -n "Codex plugin and local orchestration core|插件必需|ZCode version|Codex 插件" README.md PRODUCT.md docs/策划案.md`

Expected: any remaining mention is explicitly historical or secondary, not the primary product description.

- [ ] **Step 5: Commit**

```bash
git add README.md PRODUCT.md docs/策划案.md
git commit -m "docs: convert product plan to AgentArts competition edition"
```

### Task 3: Define the AgentArts integration contract

**Files:**
- Create: `packages/agentarts-adapter/src/types.ts`
- Create: `packages/agentarts-adapter/src/config.ts`
- Create: `packages/agentarts-adapter/src/agentarts-runner.ts`
- Create: `packages/agentarts-adapter/src/index.ts`
- Create: `packages/agentarts-adapter/package.json`
- Create: `packages/agentarts-adapter/tsconfig.json`
- Create: `docs/protocol/agentarts.md`

**Interfaces:**
- Consumes: `AgentTask` and `AgentResult` from `@agent-team/agent-runner`.
- Produces: `AgentArtsRunner implements AgentRunner`, plus `AgentArtsConfig` and `AgentArtsRunRecord`.

- [ ] **Step 1: Write the failing contract test**

Create `packages/agentarts-adapter/test/agentarts-runner.test.ts` with a local HTTP server. The first test asserts that a POST is sent to the configured invocation path with a JSON body containing `taskId`, `prompt`, `cwd`, `writeScope`, and `acceptance`.

- [ ] **Step 2: Run the test and confirm failure**

Run: `pnpm vitest run packages/agentarts-adapter/test/agentarts-runner.test.ts`

Expected: FAIL because the adapter package and runner do not exist.

- [ ] **Step 3: Implement the typed adapter**

Use `fetch` and an explicit configuration object. Support:

```ts
export interface AgentArtsConfig {
  baseUrl: string;
  invocationPath: string;
  apiKeyEnv?: string;
  timeoutMs: number;
}

export class AgentArtsRunner implements AgentRunner {
  constructor(config: AgentArtsConfig, fetchImpl?: typeof fetch);
  runTask(task: AgentTask): Promise<AgentResult>;
}
```

The runner must:

- Read the API key from the configured environment variable or reject before sending.
- Send a bounded request with a timeout.
- Accept a documented response shape and normalize it to `AgentResult`.
- Map HTTP and transport failures to `status: "failed"` without leaking the API key.
- Preserve `threadId` or trace identifier in the result.

- [ ] **Step 4: Write success, HTTP-error, timeout and malformed-response tests**

Run: `pnpm vitest run packages/agentarts-adapter/test/agentarts-runner.test.ts`

Expected: PASS.

- [ ] **Step 5: Document the contract**

Document configuration, request/response examples, authentication, timeout behavior, trace links, and secret handling in `docs/protocol/agentarts.md`.

- [ ] **Step 6: Commit**

```bash
git add packages/agentarts-adapter docs/protocol/agentarts.md
git commit -m "feat: add AgentArts runner adapter"
```

### Task 4: Add AgentArts configuration initialization and CLI checks

**Files:**
- Create: `packages/agentarts-adapter/src/config-file.ts`
- Modify: `packages/cli/src/commands.ts`
- Modify: `packages/cli/test/cli.test.ts`
- Create: `docs/agentarts/config.example.json`

**Interfaces:**
- Consumes: `AgentArtsConfig` from Task 3.
- Produces: `agent-team agentarts check --root <project-root>` and `--runner agentarts`.

- [ ] **Step 1: Write the failing CLI test**

Assert that `agent-team agentarts check --root <temp>` reads `<root>/agentarts.json`, rejects a missing key, and reports a non-sensitive endpoint summary.

- [ ] **Step 2: Implement config loading**

Use `agentarts.json` with this shape:

```json
{
  "baseUrl": "https://<agentarts-endpoint>",
  "invocationPath": "/v1/agents/<agent-id>/invocations",
  "apiKeyEnv": "AGENTARTS_API_KEY",
  "timeoutMs": 120000
}
```

Do not store the secret in the file.

- [ ] **Step 3: Wire `--runner agentarts`**

Create `AgentArtsRunner` only after config validation. Emit a clear error when configuration or credentials are missing.

- [ ] **Step 4: Run tests**

Run: `pnpm vitest run packages/cli/test/cli.test.ts packages/agentarts-adapter/test/*.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/agentarts-adapter packages/cli docs/agentarts
git commit -m "feat: wire AgentArts runner into the CLI"
```

### Task 5: Add project governance metadata for AgentArts traces

**Files:**
- Modify: `packages/shared/src/domain.ts`
- Modify: `packages/core/src/workflow/types.ts`
- Modify: `packages/core/src/workflow/workflow-service.ts`
- Modify: `packages/agent-runner/src/types.ts`
- Add tests in `packages/core/test/workflow-service.test.ts` and `packages/shared/test/domain.test.ts`

**Interfaces:**
- Consumes: `AgentResult` and `TaskHandoff`.
- Produces: optional `agentArtsTraceId`, `agentId`, `runtimeId`, `model`, `tokenUsage`, and `evidenceLinks` fields without breaking existing workflows.

- [ ] **Step 1: Write failing domain tests**

Assert that legacy handoffs still parse and that AgentArts metadata is accepted when present.

- [ ] **Step 2: Add optional schema fields**

Add optional fields only; do not change the existing required fields.

- [ ] **Step 3: Persist trace links through `completeTask`**

Copy trace metadata into the task handoff and emit an `agentarts.run.completed` event.

- [ ] **Step 4: Run tests**

Run: `pnpm vitest run packages/shared/test/domain.test.ts packages/core/test/workflow-service.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared packages/core packages/agent-runner
git commit -m "feat: preserve AgentArts execution evidence"
```

### Task 6: Add the AgentArts-aware mission-control view

**Files:**
- Modify: `apps/dashboard/index.html`
- Modify: `apps/dashboard/src/main.js`
- Modify: `apps/dashboard/src/styles.css`
- Modify: `apps/dashboard/test/dashboard.test.ts`
- Modify: `apps/dashboard/test/layout.test.ts`

**Interfaces:**
- Consumes: workflow handoff trace metadata from Task 5.
- Produces: a visible “AgentArts 运行证据” panel with agent, runtime, trace, model and usage fields when available.

- [ ] **Step 1: Write failing UI contract tests**

Assert that the page contains `AgentArts 运行证据`, handles absent legacy metadata gracefully, and never renders a raw API key.

- [ ] **Step 2: Add the evidence block**

Show:

- Agent name and AgentArts agent ID
- Runtime deployment ID
- Trace or invocation ID
- Model name
- Token/cost summary when supplied
- Link or copied reference to the AgentArts trace

Keep the layout readable on mobile and do not expose secrets.

- [ ] **Step 3: Run tests**

Run: `pnpm vitest run apps/dashboard/test`

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/dashboard
git commit -m "feat: show AgentArts execution evidence"
```

### Task 7: Add a deterministic AgentArts mock workflow

**Files:**
- Create: `examples/agentarts/personal-site.plan.json`
- Create: `examples/agentarts/agentarts.config.example.json`
- Create: `scripts/run-agentarts-sim.ts`
- Add tests in `packages/agentarts-adapter/test/agentarts-workflow.test.ts`

**Interfaces:**
- Consumes: `AgentArtsRunner` and the existing `WorkflowService`.
- Produces: a reproducible end-to-end workflow with mock AgentArts responses.

- [ ] **Step 1: Write the failing workflow test**

Start a local mock invocation server and run a plan through the CLI with `--runner agentarts`. Assert the workflow ends `done`.

- [ ] **Step 2: Implement the mock server and fixture**

Return a normalized `AgentResult` containing trace metadata, one changed file, evidence, decisions, and no secrets.

- [ ] **Step 3: Run the test**

Run: `pnpm vitest run packages/agentarts-adapter/test/agentarts-workflow.test.ts`

Expected: PASS.

- [ ] **Step 4: Run the end-to-end script**

Run: `pnpm tsx scripts/run-agentarts-sim.ts`

Expected: nine or more events and a completed workflow.

- [ ] **Step 5: Commit**

```bash
git add examples/agentarts scripts/run-agentarts-sim.ts packages/agentarts-adapter/test
git commit -m "test: add AgentArts mock workflow"
```

### Task 8: Write the live-agent setup and competition demo guide

**Files:**
- Create: `docs/competition/agentarts-deployment.md`
- Create: `docs/competition/demo-script.md`
- Create: `docs/competition/evaluation.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: all prior code and contract tasks.
- Produces: a repeatable live setup guide and a 5-minute demo narrative.

- [ ] **Step 1: Write the deployment guide**

Cover Huawei Cloud account, AgentArts activation, model access, agent publishing, API endpoint, API key environment variable, external web deployment, and AgentOps trace verification.

- [ ] **Step 2: Write the demo script**

Use this exact scenario:

> A non-technical user asks for a personal website. The commander interviews the user, creates a plan, dispatches design/frontend/content/review teams, runs three reviews and two integrations, and delivers a working site.

Include what the presenter clicks, what appears on the dashboard, and what evidence is shown.

- [ ] **Step 3: Write the evaluation plan**

Define baseline single-agent vs Agent Team metrics:

- time to first working draft
- total completion time
- user intervention count
- review pass rate
- rework count
- cross-team style/interface consistency score
- token and cost usage
- reproducibility rate

- [ ] **Step 4: Run documentation checks**

Run: `pnpm test && pnpm typecheck && pnpm build`

Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add README.md docs/competition
git commit -m "docs: add AgentArts deployment and demo guide"
```

## Self-Review

- [ ] The specification now makes AgentArts the primary agent runtime and platform.
- [ ] The dashboard remains an optional external web control surface.
- [ ] The three-level organization and the three-review/two-integration model remain intact.
- [ ] Every AgentArts integration claim has a test or a documented live-verification gate.
- [ ] No task claims a live AgentArts deployment without an endpoint and trace evidence.
- [ ] Historical ZCode and Codex acceptance documents remain available as legacy evidence.
