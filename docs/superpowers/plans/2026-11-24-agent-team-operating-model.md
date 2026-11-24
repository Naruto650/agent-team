# Agent Team Operating Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the current workflow MVP into deterministic team governance that can run real Huawei Cloud AgentArts agents and produce reviewable competition evidence.

**Architecture:** Shared schemas define task packets, reviews, contracts and evidence. The core validates the plan, enforces write scopes and dependency order, routes failed reviews to rework, and requires independent review plus user acceptance. The AgentArts adapter maps tasks onto a real workflow endpoint, while the CLI and Mission Control expose the same evidence chain.

**Tech Stack:** TypeScript 5.9, Node.js 22+, pnpm 11, Vitest 3, Zod 4, static HTML/CSS/JavaScript, Huawei Cloud AgentArts workflow API and MCP runtime.

**Spec:** `docs/superpowers/specs/2026-11-24-agent-team-operating-model-design.md`

## Global Constraints

- All workspaces use `type: module`, NodeNext resolution, `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- Use TDD: write the failing test, run it, implement the minimum, run it again, then commit.
- Run `pnpm test`, `pnpm typecheck` and `pnpm build` before reporting a task group complete.
- API keys are read from environment variables and never appear in source, request fixtures, events, dashboard HTML or error messages.
- A task cannot complete without a handoff, evidence and changed-file scope compliance.
- The producer of an artifact cannot approve the same artifact.
- The workflow cannot enter `done` without team, department and final review, department and project integration, and user acceptance.
- Real AgentArts evidence must contain an AgentArts trace ID; local fake-runner output is regression evidence, not deployment evidence.
- Do not push to a remote unless the user explicitly requests it.

## File Map

### Shared contracts

- Modify `packages/shared/src/domain.ts`: task, handoff, contract, review, integration and evidence schemas.
- Create `packages/shared/src/scope.ts`: normalized write-scope checks.
- Modify `packages/shared/src/index.ts`: export the new scope helpers.
- Modify `packages/shared/test/domain.test.ts`: schema tests.
- Create `packages/shared/test/scope.test.ts`: path-scope tests.

### Core governance

- Modify `packages/core/src/workflow/types.ts`: workflow task, review, integration and acceptance types.
- Create `packages/core/src/workflow/plan-validator.ts`: DAG, contract and packet validation.
- Create `packages/core/src/workflow/gates.ts`: completion and review gate checks.
- Modify `packages/core/src/workflow/workflow-service.ts`: enforce gates and rework routing.
- Modify `packages/core/src/workflow/index.ts`: export validators and gate helpers.
- Create `packages/core/src/evaluation/metrics.ts`: competition metrics.
- Modify `packages/core/src/index.ts` and `packages/core/src/evaluation/index.ts`: exports.
- Modify `packages/core/test/workflow-service.test.ts`: complete gate tests.
- Create `packages/core/test/plan-validator.test.ts`: plan validation tests.
- Create `packages/core/test/gates.test.ts`: gate and rework tests.
- Create `packages/core/test/metrics.test.ts`: metric tests.

### AgentArts transport

- Modify `packages/agent-runner/src/types.ts`: workflow context and contract fields.
- Modify `packages/agentarts-adapter/src/types.ts`: workflow-mode configuration and response envelope.
- Modify `packages/agentarts-adapter/src/config.ts`: defaults and validation.
- Modify `packages/agentarts-adapter/src/agentarts-runner.ts`: AgentArts request mapping, retry and scope validation.
- Modify `packages/agentarts-adapter/test/config.test.ts`: configuration tests.
- Modify `packages/agentarts-adapter/test/agentarts-runner.test.ts`: request, retry, timeout and scope tests.
- Modify `docs/agentarts/config.example.json`: documented configuration.

### CLI and demo

- Modify `packages/cli/src/commands.ts`: gate commands, stop conditions, metrics and demo.
- Modify `packages/cli/test/cli.test.ts`: end-to-end command tests.
- Create `examples/agentarts/requirements.json`: requirement-analysis output fixture.
- Create `examples/agentarts/review-pass.json`: passed review fixture.
- Create `examples/agentarts/review-fail.json`: failed review fixture.
- Create `examples/competition/demo-plan.json`: complete competition demo plan.
- Create `scripts/run-competition-demo.ts`: reproducible local demo entry point.

### State and evidence MCP

- Create `packages/state-mcp/package.json`: MCP package metadata.
- Create `packages/state-mcp/src/service.ts`: task, evidence, scope and gate service.
- Create `packages/state-mcp/src/server.ts`: Streamable HTTP MCP server.
- Create `packages/state-mcp/test/service.test.ts`: service tests.
- Create `packages/state-mcp/Dockerfile`: ARM64 runtime image.
- Create `docs/competition/agentarts-mcp.md`: deployment contract.
- Modify `tsconfig.json`: project reference.

### Dashboard and competition evidence

- Modify `apps/dashboard/index.html`: evidence and trace panels.
- Modify `apps/dashboard/src/main.js`: render evidence and AgentArts trace metadata.
- Modify `apps/dashboard/src/styles.css`: evidence panel styling.
- Modify `apps/dashboard/test/layout.test.ts`: dashboard evidence-panel tests.
- Create `docs/competition/agentarts-workflow-contract.md`: exact workflow inputs, branch outputs and final-output mapping.
- Create `docs/competition/agentarts-demo-runbook.md`: console and API verification procedure.
- Modify `docs/competition/submission-checklist.md`: evidence and demo checkpoints.
- Modify `docs/PROGRESS.md`: dated implementation status.
- Create `tests/agentarts-workflow-contract.test.ts`: fixture and documentation contract checks.

## Competition-Critical Order

1. Tasks 1-4 establish deterministic governance.
2. Task 5 makes real AgentArts invocation configurable and observable.
3. Task 7A adds the state/evidence MCP surface; Tasks 6-8 produce the demonstration surface and workflow contract.
4. Tasks 9-10 provide metrics, evidence and final verification.

---

### Task 1: Shared Governance Schemas And Write-Scope Utility

**Files:**
- Modify: `packages/shared/src/domain.ts`
- Create: `packages/shared/src/scope.ts`
- Modify: `packages/shared/src/index.ts`
- Modify: `packages/shared/test/domain.test.ts`
- Create: `packages/shared/test/scope.test.ts`

**Interfaces:**
- Consumes: `zod` and current context/thread schemas.
- Produces: `TaskPacketSchema`, `ConsistencyContractSchema`, `ReviewDecisionSchema`, `EvidenceRecordSchema`, `IntegrationRecordSchema`, `HandoffSchema`, `isPathInWriteScope(file, writeScope)`, `assertWriteScopePaths(files, writeScope)`.

- [ ] **Step 1: Write the failing scope tests**

```ts
import { describe, expect, it } from 'vitest';
import { assertWriteScopePaths, isPathInWriteScope } from '../src/scope.js';

describe('write scope', () => {
  it('accepts files below a directory scope and rejects sibling paths', () => {
    expect(isPathInWriteScope('src/pages/home/index.tsx', ['src/pages/home'])).toBe(true);
    expect(isPathInWriteScope('src/pages/admin/index.tsx', ['src/pages/home'])).toBe(false);
  });

  it('accepts recursive glob scopes and rejects absolute or traversing paths', () => {
    expect(isPathInWriteScope('src/pages/home/index.tsx', ['src/pages/**'])).toBe(true);
    expect(() => assertWriteScopePaths(['../secret.txt'], ['src/**'])).toThrow('outside write scope');
    expect(() => assertWriteScopePaths(['C:/secret.txt'], ['src/**'])).toThrow('outside write scope');
  });
});
```

- [ ] **Step 2: Run the scope test and verify it fails**

Run: `pnpm exec vitest run packages/shared/test/scope.test.ts`

Expected: FAIL because `../src/scope.js` does not exist.

- [ ] **Step 3: Implement the scope utility**

Create `packages/shared/src/scope.ts`:

```ts
function normalize(value: string): string {
  return value.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '');
}

export function isPathInWriteScope(file: string, writeScope: string[]): boolean {
  const candidate = normalize(file);
  if (candidate.startsWith('/') || /^[A-Za-z]:\//.test(candidate) || candidate.split('/').includes('..')) {
    return false;
  }

  return writeScope.some((rawPattern) => {
    const pattern = normalize(rawPattern);
    if (pattern.endsWith('/**')) {
      const base = pattern.slice(0, -3);
      return candidate === base || candidate.startsWith(`${base}/`);
    }
    if (pattern.includes('*')) return false;
    return candidate === pattern || candidate.startsWith(`${pattern}/`);
  });
}

export function assertWriteScopePaths(files: string[], writeScope: string[]): void {
  for (const file of files) {
    if (!isPathInWriteScope(file, writeScope)) {
      throw new Error(`changed file outside write scope: ${file}`);
    }
  }
}
```

Update `packages/shared/src/index.ts`:

```ts
export * from './domain.js';
export * from './scope.js';
```

- [ ] **Step 4: Write the failing schema tests**

Add to `packages/shared/test/domain.test.ts`:

```ts
import {
  ReviewDecisionSchema,
  TaskPacketSchema,
} from '../src/domain.js';

it('accepts a complete governed task packet', () => {
  const packet = TaskPacketSchema.parse({
    taskId: 'T-1',
    workflowId: 'WF-1',
    department: 'engineering',
    team: 'frontend',
    type: 'frontend',
    ownerAgentId: 'frontend-agent',
    goal: 'Build the homepage',
    inputs: ['DESIGN.md'],
    readScope: ['src/**'],
    writeScope: ['src/pages/home/**'],
    dependencies: [],
    contracts: ['design-tokens-v1'],
    deliverable: 'Working homepage',
    acceptance: ['build passes'],
    evidenceRequired: ['test-result', 'screenshot', 'agentArtsTraceId'],
    retryBudget: 2,
  });
  expect(packet.ownerAgentId).toBe('frontend-agent');
});

it('rejects a failed review authored by the producer', () => {
  expect(() => ReviewDecisionSchema.parse({
    reviewId: 'RV-1',
    workflowId: 'WF-1',
    taskId: 'T-1',
    scope: 'department',
    targetId: 'T-1',
    reviewerAgentId: 'frontend-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'failed',
    criteria: [{ id: 'responsive', passed: false, evidence: '390px overflow' }],
    reason: 'Mobile navigation overflows',
    reworkOwner: 'frontend',
    reworkInstruction: 'Fix the mobile navigation',
    attempt: 1,
    createdAt: '2026-11-24T13:00:00+08:00',
  })).toThrow('reviewer cannot be a producer');
});
```

- [ ] **Step 5: Run the schema tests and verify they fail**

Run: `pnpm exec vitest run packages/shared/test/domain.test.ts`

Expected: FAIL because the new schemas and required fields do not exist.

- [ ] **Step 6: Implement the schemas**

In `packages/shared/src/domain.ts`, replace `TaskPacketSchema`, extend `HandoffSchema` and add the new schemas:

```ts
export const TaskTypeSchema = z.enum(['design', 'frontend', 'backend', 'test', 'integration']);

export const TaskPacketSchema = z.object({
  taskId: z.string().min(1),
  workflowId: z.string().min(1),
  department: z.string().min(1),
  team: z.string().min(1),
  type: TaskTypeSchema,
  ownerAgentId: z.string().min(1),
  goal: z.string().min(1),
  inputs: z.array(z.string().min(1)),
  readScope: z.array(z.string().min(1)),
  writeScope: z.array(z.string().min(1)).min(1),
  dependencies: z.array(z.string().min(1)),
  contracts: z.array(z.string().min(1)),
  deliverable: z.string().min(1),
  acceptance: z.array(z.string().min(1)).min(1),
  evidenceRequired: z.array(z.string().min(1)).min(1),
  retryBudget: z.number().int().min(0).max(5),
});

export const ConsistencyContractSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['design', 'api', 'data', 'dependency']),
  version: z.string().min(1),
  owner: z.string().min(1),
  content: z.record(z.string(), z.unknown()),
});

export const ReviewCriterionSchema = z.object({
  id: z.string().min(1),
  passed: z.boolean(),
  evidence: z.string().min(1),
});

export const ReviewDecisionSchema = z.object({
  reviewId: z.string().min(1),
  workflowId: z.string().min(1),
  taskId: z.string().min(1),
  scope: z.enum(['team', 'department', 'final']),
  targetId: z.string().min(1),
  reviewerAgentId: z.string().min(1),
  producerAgentIds: z.array(z.string().min(1)),
  result: z.enum(['passed', 'failed']),
  criteria: z.array(ReviewCriterionSchema).min(1),
  reason: z.string().min(1),
  reworkOwner: z.string().min(1).optional(),
  reworkInstruction: z.string().min(1).optional(),
  attempt: z.number().int().min(0),
  createdAt: z.string().min(1),
}).superRefine((value, context) => {
  if (value.producerAgentIds.includes(value.reviewerAgentId)) {
    context.addIssue({ code: 'custom', message: 'reviewer cannot be a producer' });
  }
  if (value.result === 'failed' && (!value.reworkOwner || !value.reworkInstruction)) {
    context.addIssue({ code: 'custom', message: 'failed review requires rework owner and instruction' });
  }
  if (value.result === 'passed' && value.criteria.some((criterion) => !criterion.passed)) {
    context.addIssue({ code: 'custom', message: 'passed review requires all criteria to pass' });
  }
});

export const EvidenceRecordSchema = z.object({
  evidenceId: z.string().min(1),
  workflowId: z.string().min(1),
  taskId: z.string().min(1),
  kind: z.enum(['changed-files', 'test', 'build', 'screenshot', 'trace', 'decision']),
  reference: z.string().min(1),
  summary: z.string().min(1),
  createdAt: z.string().min(1),
});

export const IntegrationRecordSchema = z.object({
  integrationId: z.string().min(1),
  workflowId: z.string().min(1),
  scope: z.enum(['department', 'project']),
  targetId: z.string().min(1),
  inputs: z.array(z.string().min(1)).min(1),
  result: z.enum(['completed', 'failed']),
  conflicts: z.array(z.string()),
  evidence: z.array(z.string().min(1)).min(1),
  notes: z.string().min(1),
  createdAt: z.string().min(1),
});

export type TaskPacket = z.infer<typeof TaskPacketSchema>;
export type ConsistencyContract = z.infer<typeof ConsistencyContractSchema>;
export type ReviewDecision = z.infer<typeof ReviewDecisionSchema>;
export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;
export type IntegrationRecord = z.infer<typeof IntegrationRecordSchema>;
```

Keep `HandoffSchema` compatible with the core handoff by adding `workflowId`, `summary` and `completedAt` while retaining the existing fields used by legacy callers.

- [ ] **Step 7: Run the shared tests and verify they pass**

Run: `pnpm exec vitest run packages/shared/test`

Expected: PASS for all shared tests.

- [ ] **Step 8: Commit**

```powershell
git add packages/shared
git commit -m "feat: define governed task packet and scope contracts"
```

### Task 2: Workflow Plan Validation And Dependency DAG

**Files:**
- Modify: `packages/core/src/workflow/types.ts`
- Create: `packages/core/src/workflow/plan-validator.ts`
- Modify: `packages/core/src/workflow/index.ts`
- Create: `packages/core/test/plan-validator.test.ts`
- Modify: `examples/personal-site/plan.json`
- Modify: `packages/core/test/workflow-service.test.ts`
- Modify: `packages/cli/test/cli.test.ts`

**Interfaces:**
- Consumes: `TaskPacketSchema`, `ConsistencyContractSchema`, `assertWriteScopePaths`.
- Produces: `validateWorkflowPlan(plan: WorkflowPlan): void`; `WorkflowTask` fields `type`, `ownerAgentId`, `dependencies`, `contracts`, `deliverable`, `evidenceRequired`, `retryBudget`, `attempt`, `reworkOf`.

- [ ] **Step 1: Write the failing DAG tests**

```ts
import { describe, expect, it } from 'vitest';
import { validateWorkflowPlan } from '../src/workflow/plan-validator.js';
import type { WorkflowPlan } from '../src/workflow/types.js';

function planWithDependencies(dependencies: string[]): WorkflowPlan {
  return {
    title: 'Demo',
    summary: 'Dependency test',
    contracts: [],
    departments: [{ id: 'engineering', name: 'Engineering', tasks: ['T-1'] }],
    tasks: [{
      id: 'T-1',
      workflowId: 'WF-1',
      department: 'engineering',
      team: 'frontend',
      type: 'frontend',
      ownerAgentId: 'frontend-agent',
      goal: 'Build page',
      inputs: ['DESIGN.md'],
      readScope: ['src/**'],
      writeScope: ['src/pages/**'],
      dependencies,
      contracts: [],
      deliverable: 'Page',
      acceptance: ['build passes'],
      evidenceRequired: ['test-result'],
      retryBudget: 2,
      status: 'pending',
    }],
  };
}

describe('validateWorkflowPlan', () => {
  it('rejects a dependency cycle', () => {
    expect(() => validateWorkflowPlan(planWithDependencies(['T-1']))).toThrow('dependency cycle');
  });

  it('rejects a task without a required owner or evidence contract', () => {
    const plan = planWithDependencies([]);
    Object.assign(plan.tasks![0]!, { ownerAgentId: '' });
    expect(() => validateWorkflowPlan(plan)).toThrow('ownerAgentId');
  });

  it('rejects an unknown contract reference', () => {
    const plan = planWithDependencies([]);
    plan.tasks![0]!.contracts = ['missing-contract'];
    expect(() => validateWorkflowPlan(plan)).toThrow('unknown contract');
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm exec vitest run packages/core/test/plan-validator.test.ts`

Expected: FAIL because `plan-validator.js` and the new task fields do not exist.

- [ ] **Step 3: Extend the core workflow types**

In `packages/core/src/workflow/types.ts`:

```ts
export type WorkflowStatus =
  | 'draft'
  | 'planning'
  | 'awaiting_approval'
  | 'running'
  | 'reviewing'
  | 'integrating'
  | 'awaiting_user_acceptance'
  | 'done'
  | 'blocked';

export type TaskType = 'design' | 'frontend' | 'backend' | 'test' | 'integration';

export interface WorkflowTask {
  id: string;
  workflowId?: string;
  department: string;
  team: string;
  type: TaskType;
  ownerAgentId: string;
  goal: string;
  prompt: string;
  inputs: string[];
  readScope: string[];
  writeScope: string[];
  dependencies: string[];
  contracts: string[];
  deliverable: string;
  acceptance: string[];
  evidenceRequired: string[];
  retryBudget: number;
  attempt?: number;
  reworkOf?: string;
  status: 'pending' | 'running' | 'reviewing' | 'completed' | 'failed' | 'blocked';
  threadId?: string;
  handoff?: TaskHandoff;
  startedAt?: string;
  completedAt?: string;
}
```

Add `contracts: ConsistencyContract[]`, `reworkRequests: ReviewDecision[]` and `acceptedAt?: string` to `WorkflowRecord`. Import the shared types with `import type`.

- [ ] **Step 4: Implement plan validation**

Create `packages/core/src/workflow/plan-validator.ts`:

```ts
import { ConsistencyContractSchema, TaskPacketSchema } from '@agent-team/shared';
import { assertWriteScopePaths } from '@agent-team/shared';
import type { WorkflowPlan } from './types.js';

export function validateWorkflowPlan(plan: WorkflowPlan): void {
  const tasks = plan.tasks ?? [];
  if (tasks.length === 0) throw new Error('workflow plan requires at least one task');

  const ids = new Set<string>();
  for (const task of tasks) {
    if (ids.has(task.id)) throw new Error(`duplicate task id: ${task.id}`);
    ids.add(task.id);
    TaskPacketSchema.parse({
      taskId: task.id,
      workflowId: task.workflowId ?? 'PLAN',
      department: task.department,
      team: task.team,
      type: task.type,
      ownerAgentId: task.ownerAgentId,
      goal: task.goal,
      inputs: task.inputs,
      readScope: task.readScope,
      writeScope: task.writeScope,
      dependencies: task.dependencies,
      contracts: task.contracts,
      deliverable: task.deliverable,
      acceptance: task.acceptance,
      evidenceRequired: task.evidenceRequired,
      retryBudget: task.retryBudget,
    });
    assertWriteScopePaths([], task.writeScope);
  }

  const contractIds = new Set((plan.contracts ?? []).map((contract) => contract.id));
  for (const contract of plan.contracts ?? []) ConsistencyContractSchema.parse(contract);
  for (const task of tasks) {
    for (const dependency of task.dependencies) {
      if (!ids.has(dependency)) throw new Error(`unknown dependency ${dependency} for ${task.id}`);
    }
    for (const contract of task.contracts) {
      if (!contractIds.has(contract)) throw new Error(`unknown contract ${contract} for ${task.id}`);
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const visit = (taskId: string): void => {
    if (visiting.has(taskId)) throw new Error(`dependency cycle at ${taskId}`);
    if (visited.has(taskId)) return;
    visiting.add(taskId);
    for (const dependency of byId.get(taskId)?.dependencies ?? []) visit(dependency);
    visiting.delete(taskId);
    visited.add(taskId);
  };
  for (const task of tasks) visit(task.id);
}
```

Update `packages/core/src/workflow/index.ts`:

```ts
export * from './types.js';
export * from './plan-validator.js';
export * from './gates.js';
export * from './workflow-service.js';
```

- [ ] **Step 5: Update plan fixtures**

Update `examples/personal-site/plan.json`, `packages/core/test/workflow-service.test.ts` and `packages/cli/test/cli.test.ts` so every task has:

```json
{
  "workflowId": "WF-DEMO",
  "type": "frontend",
  "ownerAgentId": "frontend-agent",
  "inputs": ["DESIGN.md"],
  "readScope": ["src/**"],
  "dependencies": [],
  "contracts": [],
  "deliverable": "Working page",
  "evidenceRequired": ["test-result"],
  "retryBudget": 2
}
```

Add an empty `contracts` array to each plan object.

- [ ] **Step 6: Run plan and fixture tests**

Run:

```powershell
pnpm exec vitest run packages/core/test/plan-validator.test.ts packages/core/test/workflow-service.test.ts packages/cli/test/cli.test.ts
pnpm typecheck
```

Expected: plan tests PASS; TypeScript reports remaining service callers that need the new fields.

- [ ] **Step 7: Commit**

```powershell
git add packages/core packages/cli examples/personal-site/plan.json
git commit -m "feat: validate workflow task dependencies and contracts"
```

### Task 3: Enforce Dependencies, Evidence And Write Scopes

**Files:**
- Modify: `packages/core/src/workflow/workflow-service.ts`
- Modify: `packages/core/test/workflow-service.test.ts`

**Interfaces:**
- Consumes: `validateWorkflowPlan`, `assertWriteScopePaths`, `TaskHandoff`, `WorkflowTask`.
- Produces: `WorkflowService.completeTask` rejects premature dependencies, scope escapes, missing required evidence and duplicate file ownership.

- [ ] **Step 1: Write the failing enforcement tests**

Add to `packages/core/test/workflow-service.test.ts`:

```ts
it('rejects a task whose dependency is incomplete', async () => {
  const { service } = await makeService();
  const gatedPlan = structuredClone(plan);
  gatedPlan.tasks!.push({
    ...structuredClone(plan.tasks![0]!),
    id: 'T-2',
    ownerAgentId: 'backend-agent',
    dependencies: ['T-1'],
  });
  gatedPlan.departments[0]!.tasks.push('T-2');
  await service.createWorkflow('Gated build', gatedPlan);
  await service.approveWorkflow();
  await expect(service.completeTask('T-2', pendingHandoff('T-2'))).rejects.toThrow('dependency T-1 is not completed');
});

it('rejects files outside the task write scope', async () => {
  const { service } = await makeService();
  await service.createWorkflow('Scoped build', plan);
  await service.approveWorkflow();
  await expect(service.completeTask('T-1', {
    ...pendingHandoff('T-1'),
    changedFiles: ['src/admin/index.ts'],
  })).rejects.toThrow('outside write scope');
});

it('rejects a completed handoff without required evidence', async () => {
  const { service } = await makeService();
  await service.createWorkflow('Evidence build', plan);
  await service.approveWorkflow();
  await expect(service.completeTask('T-1', pendingHandoff('T-1'))).rejects.toThrow('missing evidence test-result');
});
```

Add a `pendingHandoff` helper in the test file:

```ts
function pendingHandoff(taskId: string) {
  return {
    taskId,
    status: 'completed' as const,
    summary: 'done',
    changedFiles: ['src/pages/index.ts'],
    evidence: ['test-result:vitest'],
    decisions: [],
    risks: [],
  };
}
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `pnpm exec vitest run packages/core/test/workflow-service.test.ts`

Expected: FAIL because `completeTask` currently accepts premature dependencies, out-of-scope files and missing evidence.

- [ ] **Step 3: Implement deterministic completion checks**

In `packages/core/src/workflow/workflow-service.ts`, call `validateWorkflowPlan(plan)` at the start of `createWorkflow`. When persisting tasks, use `{ ...task, workflowId: workflow.id, status: 'pending' }` so every task packet carries the generated workflow ID. In `completeTask`, after locating the task, add:

```ts
for (const dependency of task.dependencies) {
  const upstream = workflow.tasks.find((item) => item.id === dependency);
  if (!upstream || upstream.status !== 'completed') {
    throw new Error(`dependency ${dependency} is not completed`);
  }
}

if (handoff.taskId !== taskId) throw new Error('handoff taskId does not match task');
assertWriteScopePaths(handoff.changedFiles, task.writeScope);

for (const required of task.evidenceRequired) {
  const present = required === 'agentArtsTraceId'
    ? Boolean(handoff.agentArts?.traceId)
    : handoff.evidence.some((item) => item.startsWith(`${required}:`));
  if (!present) throw new Error(`missing evidence ${required}`);
}

for (const other of workflow.tasks) {
  if (other.id === taskId) continue;
  const overlap = (other.handoff?.changedFiles ?? []).find((file) => handoff.changedFiles.includes(file));
  if (overlap) throw new Error(`file already owned by ${other.id}: ${overlap}`);
}
```

Preserve the existing AgentArts trace event emission.

- [ ] **Step 4: Run the focused tests**

Run: `pnpm exec vitest run packages/core/test/plan-validator.test.ts packages/core/test/workflow-service.test.ts`

Expected: PASS.

- [ ] **Step 5: Run typecheck**

Run: `pnpm typecheck`

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add packages/core
git commit -m "feat: enforce task dependencies evidence and write scopes"
```
### Task 4: Independent Reviews, Rework Routing And User Acceptance

**Files:**
- Modify: `packages/core/src/workflow/types.ts`
- Create: `packages/core/src/workflow/gates.ts`
- Modify: `packages/core/src/workflow/workflow-service.ts`
- Modify: `packages/core/test/workflow-service.test.ts`
- Create: `packages/core/test/gates.test.ts`

**Interfaces:**
- Consumes: `ReviewDecision`, `ReviewRecord`, `IntegrationRecord`, `WorkflowTask`.
- Produces: `recordReview(decision: ReviewDecision)`, `recordIntegration(input: IntegrationInput)`, `requestAcceptance()`, `acceptWorkflow(result, notes)`, `assertCanComplete(workflow)`, `leafTasks(workflow)`.

- [ ] **Step 1: Write the failing independent-review test**

Add to `packages/core/test/workflow-service.test.ts`:

```ts
it('rejects a review written by the task producer', async () => {
  const { service } = await makeService();
  const workflow = await service.createWorkflow('Review independence', plan);
  await service.approveWorkflow();
  await service.completeTask('T-1', {
    ...pendingHandoff('T-1'),
    agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
  });

  await expect(service.recordReview({
    reviewId: 'RV-1',
    workflowId: workflow.id,
    taskId: 'T-1',
    scope: 'team',
    targetId: 'T-1',
    reviewerAgentId: 'frontend-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'passed',
    criteria: [{ id: 'build', passed: true, evidence: 'test-result:vitest' }],
    reason: 'looks good',
    attempt: 0,
    createdAt: '2026-11-24T13:00:00+08:00',
  })).rejects.toThrow('reviewer cannot be a producer');
});
```

- [ ] **Step 2: Write the failing rework test**

```ts
it('creates a rework task after a failed review', async () => {
  const { service } = await makeService();
  const workflow = await service.createWorkflow('Rework path', plan);
  await service.approveWorkflow();
  await service.completeTask('T-1', pendingHandoff('T-1'));

  const state = await service.recordReview({
    reviewId: 'RV-1',
    workflowId: workflow.id,
    taskId: 'T-1',
    scope: 'team',
    targetId: 'T-1',
    reviewerAgentId: 'review-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'failed',
    criteria: [{ id: 'build', passed: false, evidence: 'build failed' }],
    reason: 'build failed',
    reworkOwner: 'frontend',
    reworkInstruction: 'Fix the build',
    attempt: 1,
    createdAt: '2026-11-24T13:00:00+08:00',
  });

  expect(state.tasks.map((task) => task.id)).toContain('T-1-R1');
  expect(state.tasks.find((task) => task.id === 'T-1-R1')?.reworkOf).toBe('T-1');
  expect(state.status).toBe('running');
});
```

- [ ] **Step 3: Write the failing acceptance test**

```ts
it('requires user acceptance before done', async () => {
  const { service } = await makeService();
  const workflow = await service.createWorkflow('Acceptance', plan);
  await service.approveWorkflow();
  await service.completeTask('T-1', {
    ...pendingHandoff('T-1'),
    agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
  });
  await service.recordReview(passReview('team', 'T-1', workflow.id));
  await service.recordReview(passReview('department', 'engineering', workflow.id));
  await service.recordIntegration({
    scope: 'department',
    targetId: 'engineering',
    inputs: ['T-1'],
    conflicts: [],
    evidence: ['test-result:department'],
    notes: 'department merged',
  });
  await service.recordIntegration({
    scope: 'project',
    targetId: 'all',
    inputs: ['engineering'],
    conflicts: [],
    evidence: ['test-result:project'],
    notes: 'project merged',
  });
  await service.recordReview(passReview('final', 'project', workflow.id));

  await expect(service.completeWorkflow()).rejects.toThrow('user acceptance required');
  await expect(service.requestAcceptance()).resolves.toMatchObject({ status: 'awaiting_user_acceptance' });
  const accepted = await service.acceptWorkflow('accepted', 'competition demo accepted');
  expect(accepted.status).toBe('done');
  expect(accepted.acceptedAt).toBeTruthy();
});
```

Add helpers in the test:

```ts
function passReview(scope: 'team' | 'department' | 'final', targetId: string, workflowId: string) {
  return {
    reviewId: `RV-${scope}`,
    workflowId,
    taskId: 'T-1',
    scope,
    targetId,
    reviewerAgentId: 'review-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'passed' as const,
    criteria: [{ id: 'acceptance', passed: true, evidence: 'test-result:vitest' }],
    reason: 'all criteria passed',
    attempt: 0,
    createdAt: '2026-11-24T13:00:00+08:00',
  };
}
```

- [ ] **Step 4: Run the tests and verify they fail**

Run: `pnpm exec vitest run packages/core/test/workflow-service.test.ts`

Expected: FAIL because the new service methods and review signature do not exist.

- [ ] **Step 5: Extend the review and integration types**

In `packages/core/src/workflow/types.ts`, define the structured records and service input:

```ts
import type { ConsistencyContract, ReviewDecision } from '@agent-team/shared';

export interface ReviewCriterion {
  id: string;
  passed: boolean;
  evidence: string;
}

export interface ReviewRecord {
  id: string;
  scope: 'team' | 'department' | 'final';
  targetId: string;
  result: 'passed' | 'failed';
  notes: string;
  criteria: ReviewCriterion[];
  reviewerAgentId: string;
  createdAt: string;
}

export interface IntegrationInput {
  scope: 'department' | 'project';
  targetId: string;
  inputs: string[];
  conflicts: string[];
  evidence: string[];
  notes: string;
}

export interface IntegrationRecord extends IntegrationInput {
  id: string;
  result: 'completed' | 'failed';
  createdAt: string;
}

export interface WorkflowRecord {
  id: string;
  goal: string;
  status: WorkflowStatus;
  plan: WorkflowPlan;
  tasks: WorkflowTask[];
  reviews: ReviewRecord[];
  integrations: IntegrationRecord[];
  contracts: ConsistencyContract[];
  reworkRequests: ReviewDecision[];
  acceptedAt?: string;
  createdAt: string;
  updatedAt: string;
}
```

- [ ] **Step 6: Implement the gate helpers**

Create `packages/core/src/workflow/gates.ts`:

```ts
import type { WorkflowRecord, WorkflowTask } from './types.js';

export function leafTasks(workflow: WorkflowRecord): WorkflowTask[] {
  const parentIds = new Set(workflow.tasks.map((task) => task.reworkOf).filter(Boolean));
  return workflow.tasks.filter((task) => !parentIds.has(task.id));
}

export function assertCanComplete(workflow: WorkflowRecord): void {
  const leaves = leafTasks(workflow);
  if (leaves.length === 0 || leaves.some((task) => task.status !== 'completed')) {
    throw new Error('all active tasks must be completed');
  }
  const reviews = new Set(workflow.reviews.filter((review) => review.result === 'passed').map((review) => review.scope));
  if (!reviews.has('team') || !reviews.has('department') || !reviews.has('final')) {
    throw new Error('workflow requires team, department and final review');
  }
  const integrations = new Set(workflow.integrations.filter((item) => item.result === 'completed').map((item) => item.scope));
  if (!integrations.has('department') || !integrations.has('project')) {
    throw new Error('workflow requires department and project integration');
  }
  if (!workflow.acceptedAt) {
    throw new Error('user acceptance required');
  }
}
```

- [ ] **Step 7: Implement review and acceptance service methods**

In `workflow-service.ts`:

```ts
async recordReview(decision: ReviewDecision): Promise<WorkflowRecord> {
  const workflow = await this.requireWorkflow();
  if (decision.workflowId !== workflow.id) throw new Error('review workflowId does not match workflow');

  const task = workflow.tasks.find((item) => item.id === decision.taskId);
  if (!task) throw new Error(`task not found: ${decision.taskId}`);
  const producers = new Set([
    task.ownerAgentId,
    ...(task.handoff?.agentArts?.agentId ? [task.handoff.agentArts.agentId] : []),
    ...decision.producerAgentIds,
  ]);
  if (producers.has(decision.reviewerAgentId)) throw new Error('reviewer cannot be a producer');

  const review: ReviewRecord = {
    id: decision.reviewId,
    scope: decision.scope,
    targetId: decision.targetId,
    result: decision.result,
    notes: decision.reason,
    criteria: decision.criteria,
    reviewerAgentId: decision.reviewerAgentId,
    createdAt: decision.createdAt,
  };
  workflow.reviews.push(review);
  workflow.reworkRequests.push(decision);

  if (decision.result === 'failed') {
    const nextAttempt = (task.attempt ?? 0) + 1;
    if (nextAttempt > task.retryBudget) {
      workflow.status = 'blocked';
      await this.emit(workflow, 'workflow.blocked', { reason: 'retry budget exhausted', taskId: task.id });
    } else {
      const rework: WorkflowTask = {
        ...task,
        id: `${task.id}-R${nextAttempt}`,
        attempt: nextAttempt,
        reworkOf: task.id,
        status: 'pending',
      };
      delete rework.handoff;
      delete rework.completedAt;
      workflow.tasks.push(rework);
      workflow.status = 'running';
      await this.emit(workflow, 'task.rework_created', { taskId: task.id, reworkTaskId: rework.id });
    }
  }

  workflow.updatedAt = now();
  await this.store.writeWorkflow(workflow);
  await this.emit(workflow, decision.result === 'passed' ? 'review.passed' : 'review.failed', {
    scope: decision.scope,
    targetId: decision.targetId,
    reviewId: decision.reviewId,
  });
  return workflow;
}
```

Implement `requestAcceptance()`:

```ts
async requestAcceptance(): Promise<WorkflowRecord> {
  const workflow = await this.requireWorkflow();
  assertCanComplete({ ...workflow, acceptedAt: 'pending' });
  workflow.status = 'awaiting_user_acceptance';
  workflow.updatedAt = now();
  await this.store.writeWorkflow(workflow);
  await this.emit(workflow, 'workflow.acceptance_requested');
  return workflow;
}
```

Implement `acceptWorkflow()`:

```ts
async acceptWorkflow(result: 'accepted' | 'rejected', notes: string): Promise<WorkflowRecord> {
  const workflow = await this.requireWorkflow();
  if (workflow.status !== 'awaiting_user_acceptance') throw new Error('workflow is not awaiting acceptance');
  if (result === 'rejected') {
    workflow.status = 'blocked';
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, 'workflow.acceptance_rejected', { notes });
    return workflow;
  }
  workflow.acceptedAt = now();
  workflow.status = 'done';
  workflow.updatedAt = now();
  await this.store.writeWorkflow(workflow);
  await this.emit(workflow, 'workflow.completed', { notes });
  return workflow;
}
```

`completeWorkflow()` must call `assertCanComplete(workflow)` and therefore reject until `acceptedAt` exists.

- [ ] **Step 8: Run focused tests and typecheck**

Run:

```powershell
pnpm exec vitest run packages/core/test/gates.test.ts packages/core/test/workflow-service.test.ts
pnpm typecheck
```

Expected: PASS after existing callers are migrated to the structured review and integration inputs.

- [ ] **Step 9: Commit**

```powershell
git add packages/core
git commit -m "feat: route failed reviews and require user acceptance"
```

### Task 5: Real AgentArts Workflow Transport, Retries And Scope Checks

**Files:**
- Modify: `packages/agent-runner/src/types.ts`
- Modify: `packages/agentarts-adapter/package.json`
- Modify: `packages/agentarts-adapter/src/types.ts`
- Modify: `packages/agentarts-adapter/src/config.ts`
- Modify: `packages/agentarts-adapter/src/agentarts-runner.ts`
- Modify: `packages/agentarts-adapter/test/config.test.ts`
- Modify: `packages/agentarts-adapter/test/agentarts-runner.test.ts`
- Modify: `docs/agentarts/config.example.json`

**Interfaces:**
- Consumes: `assertWriteScopePaths`.
- Produces: `AgentArtsConfig.requestMode`, `sessionHeader`, `queryInputKey`, `contextInputKey`, `maxRetries`, `retryBaseMs`; `AgentArtsRunner` supports generic JSON and AgentArts workflow envelopes.

- [ ] **Step 1: Write failing config tests**

Update `packages/agentarts-adapter/test/config.test.ts`. Change the existing `valid` equality assertion to `toMatchObject(valid)` so default fields do not break it:

```ts
it('applies workflow-mode defaults', async () => {
  const root = await writeConfig(valid);
  expect(await readAgentArtsConfig(root)).toMatchObject({
    requestMode: 'generic',
    sessionHeader: 'x-hw-agentarts-session-id',
    queryInputKey: 'query',
    contextInputKey: 'task_packet_json',
    maxRetries: 1,
    retryBaseMs: 250,
  });
});

it('accepts explicit workflow mode', async () => {
  const root = await writeConfig({ ...valid, requestMode: 'workflow', maxRetries: 0 });
  expect((await readAgentArtsConfig(root)).requestMode).toBe('workflow');
});
```

- [ ] **Step 2: Write failing runner tests**

Update the test server capture first. Add `headers` to `CapturedRequest` and pass `request.headers` through the handler:

```ts
interface CapturedRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  authorization?: string;
  body: unknown;
}

// inside withServer
headers: request.headers,
```

Extend the `runner()` helper with every required config field:

```ts
function runner(baseUrl: string, timeoutMs = 2_000, env: NodeJS.ProcessEnv = { AGENTARTS_API_KEY: 'secret-key' }): AgentArtsRunner {
  return new AgentArtsRunner({
    baseUrl,
    invocationPath: '/v1/agents/agent-1/invocations',
    apiKeyEnv: 'AGENTARTS_API_KEY',
    timeoutMs,
    requestMode: 'generic',
    sessionHeader: 'x-hw-agentarts-session-id',
    queryInputKey: 'query',
    contextInputKey: 'task_packet_json',
    maxRetries: 1,
    retryBaseMs: 1,
  }, { env });
}
```

Add to `packages/agentarts-adapter/test/agentarts-runner.test.ts`:

```ts
it('maps a task to the AgentArts workflow inputs envelope', async () => {
  await withServer(async (request) => {
    expect(request.headers['x-hw-agentarts-session-id']).toBe('WF-1');
    expect(request.body).toMatchObject({
      inputs: {
        query: 'Build the homepage',
        task_packet_json: expect.stringContaining('"taskId":"T-1"'),
      },
    });
    return {
      status: 200,
      body: {
        taskId: 'T-1',
        status: 'completed',
        summary: 'done',
        changedFiles: ['src/pages/index.ts'],
        evidence: ['test-result:vitest'],
        agentArts: { traceId: 'trace-1' },
      },
    };
  }, async (baseUrl) => {
    const workflowRunner = new AgentArtsRunner({
      baseUrl,
      invocationPath: '/workflow',
      apiKeyEnv: 'AGENTARTS_API_KEY',
      timeoutMs: 2_000,
      requestMode: 'workflow',
      sessionHeader: 'x-hw-agentarts-session-id',
      queryInputKey: 'query',
      contextInputKey: 'task_packet_json',
      maxRetries: 0,
      retryBaseMs: 1,
    }, { env: { AGENTARTS_API_KEY: 'secret-key' } });
    await workflowRunner.runTask({ ...task, workflowId: 'WF-1' });
  });
});

it('retries a retryable HTTP failure once', async () => {
  let calls = 0;
  await withServer(async () => {
    calls += 1;
    return calls === 1
      ? { status: 503, body: { error: 'unavailable' } }
      : { status: 200, body: { taskId: 'T-1', status: 'completed', summary: 'done', changedFiles: ['src/pages/index.ts'] } };
  }, async (baseUrl) => {
    const retryRunner = runner(baseUrl);
    await expect(retryRunner.runTask(task)).resolves.toMatchObject({ taskId: 'T-1' });
    expect(calls).toBe(2);
  });
});

it('rejects a response that changes files outside the task scope', async () => {
  await withServer(async () => ({
    status: 200,
    body: { taskId: 'T-1', status: 'completed', summary: 'done', changedFiles: ['src/admin/index.ts'] },
  }), async (baseUrl) => {
    await expect(runner(baseUrl).runTask(task)).rejects.toThrow('outside write scope');
  });
});
```

- [ ] **Step 3: Run the adapter tests and verify they fail**

Run: `pnpm exec vitest run packages/agentarts-adapter/test`

Expected: FAIL because the configuration fields and workflow envelope do not exist.

- [ ] **Step 4: Extend the runner task contract**

In `packages/agent-runner/src/types.ts`:

```ts
export interface AgentTask {
  taskId: string;
  workflowId?: string;
  ownerAgentId?: string;
  prompt: string;
  cwd: string;
  projectId: string;
  writeScope: string[];
  acceptance: string[];
  contracts?: string[];
  evidenceRequirements?: string[];
}
```

- [ ] **Step 5: Extend and validate AgentArts configuration**

In `packages/agentarts-adapter/src/types.ts`:

```ts
export interface AgentArtsConfig {
  baseUrl: string;
  invocationPath: string;
  apiKeyEnv: string;
  timeoutMs: number;
  requestMode: 'generic' | 'workflow';
  sessionHeader: string;
  queryInputKey: string;
  contextInputKey: string;
  maxRetries: number;
  retryBaseMs: number;
}
```

In `config.ts`, apply these defaults before validation:

```ts
const parsed = {
  requestMode: 'generic',
  sessionHeader: 'x-hw-agentarts-session-id',
  queryInputKey: 'query',
  contextInputKey: 'task_packet_json',
  maxRetries: 1,
  retryBaseMs: 250,
  ...value,
};
```

Validate `requestMode` with `['generic', 'workflow']`, `maxRetries` as an integer from 0 to 3, and `retryBaseMs` from 0 to 5000.

- [ ] **Step 6: Implement request mapping, retry and response-scope checks**

In `agentarts-runner.ts`:

```ts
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
      },
    };
  }
  return { ...task, taskPacket };
}
```

Wrap the fetch call in a retry loop. Retry only when the status is `429`, `500`, `502`, `503`, `504`, or the fetch throws a transport error. Do not retry `400`, `401`, `403`, or invalid JSON. Use `await new Promise((resolve) => setTimeout(resolve, config.retryBaseMs * attempt))`.

The workflow response may be direct or wrapped. Add a normalizer before status validation:

```ts
function unwrapResponse(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  const record = payload as Record<string, unknown>;
  if (typeof record.status === 'string') return record;
  if (record.outputs && typeof record.outputs === 'object') return record.outputs;
  if (record.result && typeof record.result === 'object') return record.result;
  if (typeof record.result === 'string') {
    try { return JSON.parse(record.result); } catch { return record; }
  }
  return record;
}
```

Call `unwrapResponse` before checking `payload.status`. After normalization, add:

```ts
const result = normalizeResponse(task.taskId, payload);
assertWriteScopePaths(result.changedFiles, task.writeScope);
return result;
```

Add `@agent-team/shared` to `packages/agentarts-adapter/package.json` dependencies.

Update `docs/agentarts/config.example.json` with the new fields and the official workflow-mode example:

```json
{
  "baseUrl": "https://<agentarts-endpoint>",
  "invocationPath": "/v1/agents/<workflow-id>/invocations",
  "apiKeyEnv": "AGENTARTS_API_KEY",
  "timeoutMs": 120000,
  "requestMode": "workflow",
  "sessionHeader": "x-hw-agentarts-session-id",
  "queryInputKey": "query",
  "contextInputKey": "task_packet_json",
  "maxRetries": 1,
  "retryBaseMs": 250
}
```

- [ ] **Step 7: Run adapter tests, typecheck and build**

Run:

```powershell
pnpm exec vitest run packages/agentarts-adapter/test
pnpm typecheck
pnpm build
```

Expected: PASS.

- [ ] **Step 8: Commit**

```powershell
git add packages/agent-runner packages/agentarts-adapter docs/agentarts/config.example.json
git commit -m "feat: support AgentArts workflow transport and retries"
```

### Task 6: Structured CLI Gates And Reproducible Demo

**Files:**
- Modify: `packages/cli/src/commands.ts`
- Modify: `packages/cli/test/cli.test.ts`
- Create: `examples/competition/demo-plan.json`
- Create: `scripts/run-competition-demo.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `recordReview`, `recordIntegration`, `requestAcceptance`, `acceptWorkflow`.
- Produces: commands `review`, `integrate`, `request-acceptance`, `accept`, `metrics`, `demo`.

- [ ] **Step 1: Write the failing CLI test**

Add to `packages/cli/test/cli.test.ts`:

```ts
it('stops after task execution and completes only through explicit gates', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-gates-'));
  const planPath = join(root, 'plan.json');
  await writeFile(planPath, JSON.stringify(plan), 'utf8');
  const output: string[] = [];
  const io = { cwd: root, write: (value: string) => output.push(value) };

  await runCli(['init', '--root', root], io);
  await runCli(['plan', '--root', root, '--file', planPath], io);
  await runCli(['approve', '--root', root], io);
  expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

  let state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
  expect(state.status).toBe('reviewing');

  const reviewPath = join(root, 'review.json');
  await writeFile(reviewPath, JSON.stringify({
    reviewId: 'RV-team',
    workflowId: state.id,
    taskId: 'T-1',
    scope: 'team',
    targetId: 'T-1',
    reviewerAgentId: 'review-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'passed',
    criteria: [{ id: 'build', passed: true, evidence: 'test-result:vitest' }],
    reason: 'passed',
    attempt: 0,
    createdAt: '2026-11-24T13:00:00+08:00',
  }), 'utf8');
  expect(await runCli(['review', '--root', root, '--file', reviewPath], io)).toBe(0);

  expect(await runCli(['integrate', '--root', root, '--scope', 'department', '--target', 'engineering', '--inputs', 'T-1', '--evidence', 'test-result:department'], io)).toBe(0);
  expect(await runCli(['integrate', '--root', root, '--scope', 'project', '--target', 'all', '--inputs', 'engineering', '--evidence', 'test-result:project'], io)).toBe(0);
  expect(await runCli(['request-acceptance', '--root', root], io)).toBe(0);
  expect(await runCli(['accept', '--root', root, '--result', 'accepted', '--notes', 'demo accepted'], io)).toBe(0);

  state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
  expect(state.status).toBe('done');
});
```

The test plan fixture must have `retryBudget`, `evidenceRequired` and an AgentArts-independent evidence value accepted by the fake runner.

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm exec vitest run packages/cli/test/cli.test.ts`

Expected: FAIL because `review`, `integrate`, `request-acceptance` and `accept` do not exist, and `run` still auto-passes gates.

- [ ] **Step 3: Remove automatic gate approval from `run`**

After executing pending tasks, `run` must stop and report the current status. Remove the automatic team/department/final review and integration calls. Return `0` only when every executed task has a handoff.

Pass the expanded task packet into the runner:

```ts
const result = await runner.runTask({
  taskId: task.id,
  workflowId: state.id,
  ownerAgentId: task.ownerAgentId,
  prompt: task.prompt,
  cwd: root,
  projectId: process.env.CODEX_PROJECT_ID ?? 'local-project',
  writeScope: task.writeScope,
  acceptance: task.acceptance,
  contracts: task.contracts,
  evidenceRequirements: task.evidenceRequired,
});
```

- [ ] **Step 4: Add the structured commands**

Implement:

```ts
case 'review': {
  const file = argValue(args, '--file');
  if (!file) throw new Error('--file is required');
  const decision = JSON.parse(await readFile(resolve(io.cwd, file), 'utf8'));
  const workflow = await service.recordReview(decision);
  io.write(`review ${decision.reviewId} recorded; status ${workflow.status}`);
  return 0;
}
case 'integrate': {
  const scope = argValue(args, '--scope');
  const target = argValue(args, '--target');
  const inputs = argValue(args, '--inputs');
  const evidence = argValue(args, '--evidence');
  if (!scope || !target || !inputs || !evidence) throw new Error('--scope, --target, --inputs and --evidence are required');
  const workflow = await service.recordIntegration({
    scope: scope as 'department' | 'project',
    targetId: target,
    inputs: inputs.split(','),
    conflicts: [],
    evidence: evidence.split(','),
    notes: `integration ${scope}:${target}`,
  });
  io.write(`integration ${scope}:${target} recorded; status ${workflow.status}`);
  return 0;
}
case 'request-acceptance': {
  const workflow = await service.requestAcceptance();
  io.write(`workflow ${workflow.id} awaiting user acceptance`);
  return 0;
}
case 'accept': {
  const result = argValue(args, '--result');
  const notes = argValue(args, '--notes');
  if (result !== 'accepted' && result !== 'rejected') throw new Error('--result must be accepted or rejected');
  if (!notes) throw new Error('--notes is required');
  const workflow = await service.acceptWorkflow(result, notes);
  io.write(`workflow ${workflow.id} ${workflow.status}`);
  return 0;
}
```

Add a separate `demo` command that runs the fake workflow, records the fixtures in `examples/agentarts`, performs department and project integration, requests acceptance and accepts it. The command must print each gate result so the demo can be recorded.

- [ ] **Step 5: Add a deterministic demo script**

Create `scripts/run-competition-demo.ts`:

```ts
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from '../packages/cli/src/commands.js';

const root = await mkdtemp(join(tmpdir(), 'agent-team-competition-demo-'));
const lines: string[] = [];
const io = { cwd: root, write: (value: string) => lines.push(value) };
const planFile = join(process.cwd(), 'examples', 'competition', 'demo-plan.json');

const steps: Array<[string[], string]> = [
  [['init', '--root', root], 'initialized'],
  [['plan', '--root', root, '--file', planFile], 'workflow'],
  [['approve', '--root', root], 'approved'],
  [['run', '--root', root, '--runner', 'fake'], 'executed'],
  [['demo', '--root', root], 'done'],
];

for (const [argv, expected] of steps) {
  const code = await runCli(argv, io);
  if (code !== 0) throw new Error(lines.at(-1));
  process.stdout.write(`${expected}\n`);
}
process.stdout.write(`${root}\n`);
```

Add `"demo:competition": "tsx scripts/run-competition-demo.ts"` to the root `package.json`.

- [ ] **Step 6: Run CLI tests, typecheck and demo**

Run:

```powershell
pnpm exec vitest run packages/cli/test/cli.test.ts
pnpm typecheck
pnpm demo:competition
```

Expected: tests PASS; demo exits `0` and prints `done`.

- [ ] **Step 7: Commit**

```powershell
git add packages/cli package.json scripts/run-competition-demo.ts examples/competition/demo-plan.json
git commit -m "feat: expose explicit review integration and acceptance gates"
```

### Task 7: Mission Control Evidence And Trace Panels

**Files:**
- Modify: `apps/dashboard/index.html`
- Modify: `apps/dashboard/src/main.js`
- Modify: `apps/dashboard/src/styles.css`
- Modify: `apps/dashboard/test/layout.test.ts`

**Interfaces:**
- Consumes: `workflow.tasks[].handoff`, `handoff.evidence`, `handoff.agentArts`, `workflow.reviews`, `workflow.integrations`.
- Produces: visible evidence list, trace summary and gate detail without showing secrets.

- [ ] **Step 1: Write the failing dashboard test**

Update `apps/dashboard/test/layout.test.ts`:

```ts
expect(html).toContain('id="evidence-list"');
expect(html).toContain('id="trace-summary"');
expect(html).toContain('AgentArts 证据');
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm exec vitest run apps/dashboard/test/layout.test.ts`

Expected: FAIL because the evidence and trace panels do not exist.

- [ ] **Step 3: Add the dashboard surfaces**

In `index.html`, add a `surface evidence-surface` inside `main.mission-grid`:

```html
<section class="surface evidence-surface" aria-labelledby="evidence-title">
  <header class="surface-header">
    <div>
      <h2 id="evidence-title">AgentArts 证据</h2>
      <p>验收、Trace 与交付引用</p>
    </div>
    <span id="trace-summary" class="surface-note">等待运行</span>
  </header>
  <div id="evidence-list" class="evidence-list" aria-live="polite"></div>
</section>
```

- [ ] **Step 4: Render evidence and traces**

In `main.js`, implement:

```js
function renderEvidence() {
  const tasks = currentTasks();
  const evidenceRows = tasks.flatMap((task) => {
    const handoff = task.handoff ?? {};
    const trace = handoff.agentArts?.traceId;
    return [
      ...(handoff.changedFiles ?? []).map((file) => ({ task: task.id, kind: 'changed-files', value: file })),
      ...(handoff.evidence ?? []).map((value) => ({ task: task.id, kind: 'evidence', value })),
      ...(trace ? [{ task: task.id, kind: 'trace', value: trace }] : []),
    ];
  });

  const traces = evidenceRows.filter((row) => row.kind === 'trace');
  elements.traceSummary.textContent = `${traces.length} 条 Trace · ${evidenceRows.length} 条证据`;

  if (evidenceRows.length === 0) {
    elements.evidenceList.innerHTML = '<div class="empty-state">尚未提交证据。</div>';
    return;
  }

  elements.evidenceList.innerHTML = evidenceRows.map((row) => `
    <div class="evidence-row" data-kind="${esc(row.kind)}">
      <span class="evidence-task">${esc(row.task)}</span>
      <span class="evidence-kind">${esc(row.kind)}</span>
      <span class="evidence-value">${esc(row.value)}</span>
    </div>
  `).join('');
}
```

Add `evidenceList` and `traceSummary` to `elements`, call `renderEvidence()` in `renderAll()`, and add compact grid styling in `styles.css` that reuses the existing surface tokens.

- [ ] **Step 5: Run dashboard tests**

Run: `pnpm exec vitest run apps/dashboard/test`

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add apps/dashboard
git commit -m "feat: show AgentArts evidence in mission control"
```
### Task 7A: State And Evidence MCP Service

Execute this task after Task 7 and before Task 8.

**Files:**
- Create: `packages/state-mcp/package.json`
- Create: `packages/state-mcp/tsconfig.json`
- Create: `packages/state-mcp/src/service.ts`
- Create: `packages/state-mcp/src/server.ts`
- Create: `packages/state-mcp/src/index.ts`
- Create: `packages/state-mcp/test/service.test.ts`
- Create: `packages/state-mcp/Dockerfile`
- Create: `docs/competition/agentarts-mcp.md`
- Modify: `tsconfig.json`

**Interfaces:**
- Consumes: `JsonProjectStore`, `WorkflowService`, `isPathInWriteScope`.
- Produces: MCP tools `get_task_packet`, `submit_handoff`, `record_evidence`, `check_write_scope`, `get_gate_status`; class `StateMcpService`.

- [ ] **Step 1: Write the failing service test**

Create `packages/state-mcp/test/service.test.ts`:

```ts
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { StateMcpService } from '../src/service.js';

describe('StateMcpService', () => {
  it('checks write scope and returns empty gates', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-'));
    const service = new StateMcpService(root);
    expect(service.checkWriteScope(['src/pages/index.ts'], ['src/pages/**'])).toEqual({
      allowed: true,
      rejected: [],
    });
    expect(service.checkWriteScope(['src/admin/index.ts'], ['src/pages/**']).allowed).toBe(false);
    expect(await service.getGateStatus()).toMatchObject({
      teamReview: false,
      departmentReview: false,
      finalReview: false,
      departmentIntegration: false,
      projectIntegration: false,
      accepted: false,
    });
  });

  it('records evidence as an append-only JSON line', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-evidence-'));
    const service = new StateMcpService(root);
    const record = await service.recordEvidence({
      workflowId: 'WF-1',
      taskId: 'T-1',
      kind: 'test',
      reference: 'test-result:vitest',
      summary: 'vitest passed',
    });
    expect(record.evidenceId).toMatch(/^EV-/);
    expect(await service.readEvidence()).toContainEqual(record);
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm exec vitest run packages/state-mcp/test/service.test.ts`

Expected: FAIL because the package and service do not exist.

- [ ] **Step 3: Implement the deterministic service**

Create `packages/state-mcp/src/service.ts`:

```ts
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { JsonProjectStore, WorkflowService } from '@agent-team/core';
import { isPathInWriteScope } from '@agent-team/shared';

export interface EvidenceInput {
  workflowId: string;
  taskId: string;
  kind: 'changed-files' | 'test' | 'build' | 'screenshot' | 'trace' | 'decision';
  reference: string;
  summary: string;
}

export class StateMcpService {
  private readonly store: JsonProjectStore;
  private readonly workflow: WorkflowService;

  constructor(root: string) {
    this.store = new JsonProjectStore(root);
    this.workflow = new WorkflowService(this.store);
  }

  checkWriteScope(files: string[], writeScope: string[]) {
    const rejected = files.filter((file) => !isPathInWriteScope(file, writeScope));
    return { allowed: rejected.length === 0, rejected };
  }

  async getTaskPacket(taskId: string) {
    const state = await this.workflow.read();
    if (!state) throw new Error('workflow not found');
    return state.tasks.find((task) => task.id === taskId) ?? null;
  }

  async submitHandoff(taskId: string, handoff: Parameters<WorkflowService['completeTask']>[1]) {
    return this.workflow.completeTask(taskId, handoff);
  }

  async recordEvidence(input: EvidenceInput) {
    const record = {
      evidenceId: `EV-${randomUUID()}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    await this.store.init();
    await appendFile(join(this.store.teamDir, 'evidence.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
    return record;
  }

  async readEvidence(): Promise<Array<EvidenceInput & { evidenceId: string; createdAt: string }>> {
    try {
      const content = await readFile(join(this.store.teamDir, 'evidence.jsonl'), 'utf8');
      return content.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
  }

  async getGateStatus() {
    const state = await this.workflow.read();
    const reviews = state?.reviews ?? [];
    const integrations = state?.integrations ?? [];
    return {
      teamReview: reviews.some((item) => item.scope === 'team' && item.result === 'passed'),
      departmentReview: reviews.some((item) => item.scope === 'department' && item.result === 'passed'),
      finalReview: reviews.some((item) => item.scope === 'final' && item.result === 'passed'),
      departmentIntegration: integrations.some((item) => item.scope === 'department' && item.result === 'completed'),
      projectIntegration: integrations.some((item) => item.scope === 'project' && item.result === 'completed'),
      accepted: Boolean(state?.acceptedAt),
    };
  }
}
```

- [ ] **Step 4: Add the MCP server adapter**

Create `packages/state-mcp/src/server.ts` using the official MCP TypeScript SDK. Register these tools:

- `get_task_packet` with `{ taskId: string }`
- `submit_handoff` with `{ taskId: string, handoff: Handoff }`
- `record_evidence` with `EvidenceInput`
- `check_write_scope` with `{ files: string[], writeScope: string[] }`
- `get_gate_status` with `{}`

Serve Streamable HTTP on `0.0.0.0:8000` at `/mcp`. Read the project root from `AGENT_TEAM_PROJECT_ROOT`. Do not log request bodies, tokens or file contents.

Create `packages/state-mcp/Dockerfile` for an ARM64 Node 22 image exposing port `8000`, and document deployment in `docs/competition/agentarts-mcp.md`. The document must state that AgentArts MCP deployment requires the runtime to listen on `0.0.0.0`, use port `8000`, and serve `/mcp`.

- [ ] **Step 5: Export and register the package**

Create `packages/state-mcp/src/index.ts`:

```ts
export * from './service.js';
export * from './server.js';
```

Add `packages/state-mcp` to the root `tsconfig.json` references. Add dependencies on `@agent-team/core`, `@agent-team/shared`, `@modelcontextprotocol/sdk` and `zod`.

- [ ] **Step 6: Run tests, typecheck and build**

Run:

```powershell
pnpm install
pnpm exec vitest run packages/state-mcp/test/service.test.ts
pnpm typecheck
pnpm build
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add packages/state-mcp tsconfig.json docs/competition/agentarts-mcp.md
git commit -m "feat: add state and evidence MCP service"
```

### Task 8: AgentArts Workflow Contract, Branch Fixtures And Final Output

**Files:**
- Create: `docs/competition/agentarts-workflow-contract.md`
- Create: `examples/agentarts/requirements.json`
- Create: `examples/agentarts/review-pass.json`
- Create: `examples/agentarts/review-fail.json`
- Create: `tests/agentarts-workflow-contract.test.ts`

**Interfaces:**
- Consumes: the deployed workflow `AgentTeam-Governance-Pipeline`.
- Produces: a written input/output contract, validated fixtures and a checklist for configuring AgentArts IF nodes.

- [ ] **Step 1: Write the failing contract test**

Create `tests/agentarts-workflow-contract.test.ts`:

```ts
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

async function json(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as Record<string, unknown>;
}

describe('AgentArts workflow contract', () => {
  it('publishes the required workflow inputs and final output wiring', async () => {
    const doc = await readFile(join(process.cwd(), 'docs/competition/agentarts-workflow-contract.md'), 'utf8');
    expect(doc).toContain('query');
    expect(doc).toContain('task_packet_json');
    expect(doc).toContain('session_id');
    expect(doc).toContain('final_output');
    expect(doc).toContain('result_integration');
    expect(doc).toContain('x-hw-agentarts-session-id');
  });

  it('keeps passed and failed review fixtures structurally different', async () => {
    const passed = await json('examples/agentarts/review-pass.json');
    const failed = await json('examples/agentarts/review-fail.json');
    expect(passed.passed).toBe(true);
    expect(failed.passed).toBe(false);
    expect(failed.rework_owner).toBe('frontend');
    expect(failed.rework_instruction).toBeTypeOf('string');
  });

  it('contains a primary task type that can drive role dispatch', async () => {
    const requirements = await json('examples/agentarts/requirements.json');
    expect(['design', 'frontend', 'backend', 'test']).toContain(requirements.primary_task_type);
    expect(Array.isArray(requirements.tasks)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm exec vitest run tests/agentarts-workflow-contract.test.ts`

Expected: FAIL because the contract document and fixtures do not exist.

- [ ] **Step 3: Create the exact workflow contract document**

Create `docs/competition/agentarts-workflow-contract.md` with these mandatory sections and values:

```markdown
# AgentArts Workflow Contract

## Start Inputs

| Input | Required | Purpose |
|---|---|---|
| `query` | yes | 用户需求文本 |
| `task_packet_json` | yes | 治理层传入的单个任务包 JSON 字符串 |
| `session_id` | yes | 工作流会话 ID，写入请求头 `x-hw-agentarts-session-id` |

## Requirement Output

`requirements_json` must contain `project_name`, `primary_task_type` and `tasks`.

## Role Dispatch

- `primary_task_type == "design"` -> design agent
- `primary_task_type == "frontend"` -> frontend agent
- `primary_task_type == "backend"` -> backend agent
- `primary_task_type == "test"` -> test agent
- otherwise -> blocked output

## Review Inputs

Each review node returns `passed: boolean`, `criteria: []`, `rework_owner` and `rework_instruction`.

## Final Output

`final_output` references `result_integration`, not `requirements_json`.

## HTTP Invocation

Use Bearer authentication for workflow invocation and send the session header `x-hw-agentarts-session-id`.

## Trace Verification

Use the AgentArts trace query API to locate the run by session ID and persist the trace ID in the handoff.
```

Add the official references:

- Workflow API: `https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0082.html`
- Workflow orchestration: `https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0095.html`
- Trace query: `https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0142.html`
- MCP deployment: `https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0169.html`

- [ ] **Step 4: Create the fixtures**

`examples/agentarts/requirements.json`:

```json
{
  "project_name": "Campus Book Exchange",
  "primary_task_type": "frontend",
  "tasks": [
    {
      "id": "T-1",
      "type": "frontend",
      "goal": "Build the book list page",
      "acceptance": ["build passes", "empty state works"]
    }
  ]
}
```

`examples/agentarts/review-pass.json`:

```json
{
  "review_id": "RV-1",
  "passed": true,
  "criteria": [
    { "id": "responsive", "passed": true, "evidence": "screenshot:390px" }
  ],
  "rework_owner": null,
  "rework_instruction": null
}
```

`examples/agentarts/review-fail.json`:

```json
{
  "review_id": "RV-2",
  "passed": false,
  "criteria": [
    { "id": "responsive", "passed": false, "evidence": "390px navigation overflow" }
  ],
  "rework_owner": "frontend",
  "rework_instruction": "Fix navigation overflow at 390px and attach a new screenshot."
}
```

- [ ] **Step 5: Configure the AgentArts console**

Apply these changes in `AgentTeam-Governance-Pipeline`:

1. Add start inputs `task_packet_json` and `session_id`.
2. Keep `query` mapped to the user requirement.
3. Change the requirement-analysis prompt to return `primary_task_type`.
4. Configure role dispatch against `primary_task_type`.
5. Configure the first, second and third review branches against each review node's `passed` field.
6. Route every failed branch to a rework output containing `rework_owner` and `rework_instruction`.
7. Change the ending node `final_output` reference from the requirement node to `result_integration`.
8. Save a new workflow version.

Capture the configuration panel and successful run as competition evidence after the actual console check.

- [ ] **Step 6: Run the contract test**

Run: `pnpm exec vitest run tests/agentarts-workflow-contract.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add docs/competition/agentarts-workflow-contract.md examples/agentarts tests/agentarts-workflow-contract.test.ts
git commit -m "docs: codify AgentArts workflow inputs and branch contract"
```
### Task 9: Competition Metrics And Evaluation Harness

**Files:**
- Create: `packages/core/src/evaluation/metrics.ts`
- Create: `packages/core/src/evaluation/index.ts`
- Modify: `packages/core/src/index.ts`
- Create: `packages/core/test/metrics.test.ts`
- Modify: `packages/cli/src/commands.ts`
- Modify: `packages/cli/test/cli.test.ts`
- Modify: `docs/competition/demo-and-evaluation.md`

**Interfaces:**
- Consumes: `WorkflowRecord`.
- Produces: `calculateCompetitionMetrics(workflow: WorkflowRecord): CompetitionMetrics`; CLI command `metrics`.

- [ ] **Step 1: Write the failing metrics test**

Create `packages/core/test/metrics.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { calculateCompetitionMetrics } from '../src/evaluation/metrics.js';
import type { WorkflowRecord } from '../src/workflow/types.js';

describe('calculateCompetitionMetrics', () => {
  it('counts completed tasks, failed reviews, rework, traces and gate completion', () => {
    const workflow = {
      id: 'WF-1',
      goal: 'demo',
      status: 'done',
      plan: { title: 'Demo', summary: 'demo', departments: [] },
      tasks: [{
        id: 'T-1', department: 'engineering', team: 'frontend', type: 'frontend', ownerAgentId: 'a',
        goal: 'page', prompt: 'build', inputs: [], readScope: [], writeScope: ['src/**'],
        dependencies: [], contracts: [], deliverable: 'page', acceptance: ['build'],
        evidenceRequired: ['test-result'], retryBudget: 2, status: 'completed',
        handoff: {
          taskId: 'T-1', status: 'completed', summary: 'done', changedFiles: ['src/a.ts'],
          evidence: ['test-result:pass'], decisions: [], risks: [],
          agentArts: { agentId: 'a', traceId: 'trace-1' },
        },
      }],
      reviews: [
        { id: 'R1', scope: 'team', targetId: 'T-1', result: 'passed', notes: '', createdAt: '2026-11-24T00:00:01Z' },
        { id: 'R2', scope: 'department', targetId: 'T-1', result: 'failed', notes: '', createdAt: '2026-11-24T00:00:02Z' },
        { id: 'R3', scope: 'final', targetId: 'project', result: 'passed', notes: '', createdAt: '2026-11-24T00:00:03Z' },
      ],
      integrations: [
        { id: 'I1', scope: 'department', targetId: 'engineering', result: 'completed', notes: '', createdAt: '2026-11-24T00:00:04Z' },
        { id: 'I2', scope: 'project', targetId: 'all', result: 'completed', notes: '', createdAt: '2026-11-24T00:00:05Z' },
      ],
      contracts: [],
      reworkRequests: [],
      createdAt: '2026-11-24T00:00:00Z',
      updatedAt: '2026-11-24T00:00:10Z',
    } as unknown as WorkflowRecord;

    expect(calculateCompetitionMetrics(workflow)).toMatchObject({
      tasks: 1,
      completedTasks: 1,
      reviews: 3,
      failedReviews: 1,
      integrations: 2,
      traceEvidence: 1,
      gateCompletion: 1,
      durationMs: 10000,
    });
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm exec vitest run packages/core/test/metrics.test.ts`

Expected: FAIL because the metrics module does not exist.

- [ ] **Step 3: Implement metrics**

Create `packages/core/src/evaluation/metrics.ts`:

```ts
import type { WorkflowRecord } from '../workflow/types.js';

export interface CompetitionMetrics {
  tasks: number;
  completedTasks: number;
  reviews: number;
  failedReviews: number;
  reworks: number;
  integrations: number;
  traceEvidence: number;
  gateCompletion: number;
  durationMs: number;
}

export function calculateCompetitionMetrics(workflow: WorkflowRecord): CompetitionMetrics {
  const passedReviewScopes = new Set(
    workflow.reviews.filter((review) => review.result === 'passed').map((review) => review.scope),
  );
  const completedIntegrationScopes = new Set(
    workflow.integrations.filter((item) => item.result === 'completed').map((item) => item.scope),
  );

  return {
    tasks: workflow.tasks.length,
    completedTasks: workflow.tasks.filter((task) => task.status === 'completed').length,
    reviews: workflow.reviews.length,
    failedReviews: workflow.reviews.filter((review) => review.result === 'failed').length,
    reworks: workflow.tasks.filter((task) => Boolean(task.reworkOf)).length,
    integrations: workflow.integrations.length,
    traceEvidence: workflow.tasks.filter((task) => Boolean(task.handoff?.agentArts?.traceId)).length,
    gateCompletion: Math.min(1, (passedReviewScopes.size + completedIntegrationScopes.size) / 5),
    durationMs: Math.max(0, Date.parse(workflow.updatedAt) - Date.parse(workflow.createdAt)),
  };
}
```

Create `packages/core/src/evaluation/index.ts`:

```ts
export * from './metrics.js';
```

Add `export * from './evaluation/index.js';` to `packages/core/src/index.ts`.

- [ ] **Step 4: Add the CLI metrics command**

In `packages/cli/src/commands.ts`:

```ts
case 'metrics': {
  const workflow = await service.read();
  if (!workflow) throw new Error('workflow not found');
  io.write(JSON.stringify(calculateCompetitionMetrics(workflow), null, 2));
  return 0;
}
```

Import `calculateCompetitionMetrics` from `@agent-team/core`.

Add a CLI test that runs `metrics` after a workflow exists and expects the output to contain `"gateCompletion"` and `"traceEvidence"`.

- [ ] **Step 5: Update the evaluation document**

In `docs/competition/demo-and-evaluation.md`, add:

```powershell
pnpm agent-team metrics --root <project-root>
```

Document that the metrics are evidence of the submitted run and that fake-runner metrics cannot be presented as real AgentArts performance.

- [ ] **Step 6: Run metrics and CLI tests**

Run:

```powershell
pnpm exec vitest run packages/core/test/metrics.test.ts packages/cli/test/cli.test.ts
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add packages/core packages/cli docs/competition/demo-and-evaluation.md
git commit -m "feat: calculate competition delivery metrics"
```
### Task 10: AgentArts Runbook, Progress Record And Final Verification

**Files:**
- Create: `docs/competition/agentarts-demo-runbook.md`
- Modify: `docs/competition/submission-checklist.md`
- Modify: `docs/PROGRESS.md`
- Modify: `docs/competition/development-record.md`
- Modify: `docs/README.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: all previous tasks.
- Produces: an operator runbook, dated progress evidence and final verification record.

- [ ] **Step 1: Create the demo runbook**

Create `docs/competition/agentarts-demo-runbook.md` with these mandatory sections:

```markdown
# AgentArts Demo Runbook

## 1. Preconditions

- `AGENTARTS_API_KEY` is set in the current PowerShell session.
- `agentarts.json` points to the deployed workflow endpoint.
- The workflow version contains role dispatch and three review branches.
- The ending node `final_output` references `result_integration`.

## 2. Local Regression

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm demo:competition
```

## 3. AgentArts Configuration Check

```powershell
pnpm agent-team agentarts check --root <project-root>
```

## 4. Real Workflow Run

```powershell
pnpm agent-team run --root <project-root> --runner agentarts
pnpm agent-team status --root <project-root>
```

## 5. Evidence Check

- Confirm a trace ID exists in the handoff.
- Confirm the trace can be found by `session_id` in the trace query API.
- Confirm the dashboard shows the trace and changed files.
- Save the workflow version, trace ID and screenshot under `docs/competition/evidence/`.

## 6. Demo Sequence

1. Show user requirement.
2. Show approved plan and task DAG.
3. Show role dispatch.
4. Show three review gates.
5. Show two integrations.
6. Show final output and accepted status.
7. Show AgentArts trace.
```

Add the official API references used by the workflow contract.

- [ ] **Step 2: Update the submission checklist**

Add checkboxes for:

- governed task packet exists;
- dependency and write-scope checks pass;
- reviewer differs from producer;
- three reviews and two integrations recorded;
- user acceptance recorded;
- AgentArts trace ID persisted;
- dashboard evidence panel shows the trace;
- `pnpm demo:competition` is reproducible;
- metrics command output saved.

- [ ] **Step 3: Update progress and development records**

Add a `2026-11-24` entry to `docs/PROGRESS.md` and `docs/competition/development-record.md` containing:

- the operating-model design commit;
- the implementation plan path;
- implemented task IDs;
- test, typecheck and build results;
- real AgentArts endpoint status;
- trace evidence status.

Do not mark real AgentArts integration complete until a real invocation and trace are verified.

- [ ] **Step 4: Update the documentation indexes**

Add the new plan, workflow contract and runbook to `docs/README.md`. Add the operating model and demo runbook links to the canonical documents section of `README.md`.

- [ ] **Step 5: Run the complete local verification**

Run:

```powershell
pnpm test
pnpm typecheck
pnpm build
pnpm demo:competition
```

Expected:

- all Vitest suites pass;
- TypeScript typecheck passes;
- build passes;
- the competition demo exits `0` and ends with `done`.

- [ ] **Step 6: Verify the dashboard health endpoint**

Start the dashboard without opening a browser:

```powershell
pnpm agent-team dashboard --root <project-root> --no-open
```

Use the printed URL and token:

```powershell
Invoke-RestMethod -Headers @{ Authorization = "Bearer <token>" } http://127.0.0.1:<port>/health
```

Expected response:

```json
{"status":"ok"}
```

Open the dashboard URL and verify the organization tree, task board, quality gates, evidence panel and event timeline render with workflow data.

- [ ] **Step 7: Commit**

```powershell
git add docs README.md
git commit -m "docs: record implementation and AgentArts demo runbook"
```

---

## Spec Coverage Review

| Spec requirement | Implemented by |
|---|---|
| Three-level organization and permission boundaries | Tasks 2-4 and Task 7 |
| TaskPacket structure | Tasks 1-2 |
| Consistency contracts | Tasks 1-2 |
| Handoff and evidence requirements | Tasks 1 and 3 |
| Structured review decisions | Tasks 1 and 4 |
| Three reviews and two integrations | Task 4 |
| Review failure routing and retry budget | Task 4 |
| User acceptance gate | Task 4 |
| AgentArts workflow inputs and role dispatch | Tasks 5 and 8 |
| AgentArts trace and evidence | Tasks 5, 7, 9 and 10 |
| MCP and Skill boundary | Task 7A, Task 8 and Task 10 |
| Security and secret handling | Global constraints, Tasks 5 and 7 |
| Competition metrics | Task 9 |
| Reproducible demo | Tasks 6 and 10 |

## Plan Self-Check

- Every task has an independently testable deliverable and a commit step.
- The plan uses the existing pnpm, Vitest, TypeScript and static-dashboard stack.
- Types introduced in earlier tasks are consumed by later tasks with the same names.
- No competition claim depends on fake-runner output alone.
- Real AgentArts completion remains blocked until a live endpoint invocation and trace query succeed.
