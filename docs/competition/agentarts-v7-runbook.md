# AgentArts V7 Demo Runbook

> **Current runbook:** this is the only current operator path for the V7 organization. The canonical definition is [the product plan v2.0](../策划案.md). The preserved [stable baseline / V6 runbook](agentarts-demo-runbook.md) is historical and must not be used for V7 operation or evidence claims.

This runbook describes the target V7 demonstration on Huawei Cloud AgentArts. It is an operating procedure, not runtime evidence. A V7 claim is valid only after a real invocation of the claimed workflow version produces a persisted call chain/trace and the required governance records.

## 1. Scope and truth boundary

- AgentArts is the primary build, orchestration, runtime and observability platform.
- Local tests prove repository behavior only.
- Screenshots are supporting evidence; they do not replace invocation, call-chain or trace evidence.
- If the V7 workflow is not imported, deployed or invocable, stop and record the exact platform capability gap. Do not substitute the V6 or stable-baseline run.
- Never present a workflow resource ID as a production trace ID.

## 1.1 Bounded stage operating mode

When a complete department workflow exceeds the AgentArts 15-minute stream limit, do **not** retry the same monolithic path indefinitely. Use [bounded stage execution](bounded-stage-execution.md):

1. `team_plan_review` — plans plus independent review and PlanStamp.
2. `team_execute_artifact_review` — records/artifacts plus independent review and ArtifactStamp.
3. `department_integration_review` — integration output plus independent review and IntegrationStamp.
4. `project_assembly_final_validation` — reviewed project integration, then Commander evidence validation.

Each stage targets 720 seconds, has its own workflow invocation and persists a predecessor/next stage token. A successor cannot start from a screenshot or summary alone; it requires the sealed predecessor envelope and valid stamps. Platform timeouts are `failed_transport` or stage timeout, never PASS.

A six-node single-team pilot completed the first three stage families in `4.08min` at version `v20261128232207`. An eleven-node single-team pilot then completed all four stage families in `7.31min`. A nineteen-node Beautification UI/UX/Visual three-team pilot subsequently completed in `4.26min`. On 2026-12-02, the four split department flows produced archived `department_integration_review` PASS JSONs for Beautification, Development, Quality and Maintenance; the project assembly consumed those JSONs and passed its Code gate, project review and Commander validation. Department team lanes use bounded serial execution and `deepseek-v4.1-flash`. The ten-node project assembly was deployed to the existing IAM runtime and produced a real production trace (`a490826363f061bcfff862ddad14dcf`) with a design-level `__GATE_PASS__`. The updated gate (`v20261202-acceptance-gate-v2`) was then deployed and invoked with the real artifact acceptance input, producing execution `aeca7c20-0760-4c3b-acc2-c339223c9674` and trace `be16c486622053c271a656b41c1fde56` with real runtime/artifact/hash values. Direct AgentStudio asset calls and deterministic department stamp verification remain pending. Do not present any design-level pilot as production acceptance.

## 2. Non-negotiable V7 invariants

- Exactly three hierarchy levels: Commander → Department → Team.
- Four business departments: Beautification, Development, Quality and Maintenance.
- Two cross-cutting departments: Review and Integration.
- Only the Commander may communicate with the user.
- Same-level Agents may coordinate through Peer Hub but cannot approve work, change scope or issue stamps.
- Every production-responsibility Agent submits a plan, receives independent Review Department PASS, executes, and then receives independent artifact review.
- Review and Integration are shared controls and never review themselves.
- Each active business department has one department integration, reviewed and stamped by the Review Department.
- Inactive departments are explicit `skipped` results at the all-active-department join.
- Project integration is performed by the Integration Department and reviewed/stamped by the Review Department.
- The Commander final-validates all stamps, evidence and the final delivery only after project integration review.
- `blocked` means rework budget exhausted only. `waiting_for_user`, `escalated`, `failed_transport` and `failed_validation` are separate.

### Production review matrix

| Production responsibility | Plan review | Artifact review |
|---|---|---|
| Commander | Review Department reviews the project plan | Review Department reviews the final delivery manifest/evidence package |
| Active business department | Review Department | Review Department |
| Active team | Review Department | Review Department |
| Integration operator | Review Department | Review Department reviews the integration artifact |

Review Department outputs are control outputs validated by Code nodes and included in the Commander's final evidence check. The Integration Department never approves its own merge.

## 2.1 Local runtime artifacts

The five workflow artifacts are generated locally:

```powershell
node scripts/agentarts-v7/build-all-workflows.mjs
pnpm vitest run tests/agentarts-v7-topology.test.ts tests/agentarts-v7-contract.test.ts
```

The platform-neutral artifacts validate topology only.

Current state, as of 2026-12-02 (later bullets add the production and P0 updates):

- `AgentTeam-V7-Vertical-Native` has been imported and invoked in AgentArts. The real run succeeded in 19.96 minutes; it is an engine proof, not the final four-department/twelve-team organization.
- `AgentTeam-V7-Four-Departments-Native` has been imported with Beautification, Development, Quality and Maintenance executing in parallel before `All_Departments_Integration`.
- Four department workflow resources have been imported; together they contain twelve team nodes (three per department).
- All four Bounded/Fast department workflow versions are submitted.
- The exported AgentArts `Workflow` node schema is captured in `evidence/agentarts-native-import/child-workflow-node-schema.json`.
- `AgentTeam-V7-Master-Fast-Native` is imported and its `v20261126051251` run completed successfully in 26.94 minutes through four parallel department child workflows, department integration, three routed review/rework chains and project integration.
- The Fast run's final review chain did not close: `test_result` was invalid/missing and tests were not executed.
- `AgentTeam-V7-Master-Bounded-Review-Native` is imported, versioned as `v20261126064645`, and its real `13.02min` run ended in an explicit blocked terminal after one review failure and one rework. This proves the retry path is bounded.
- `AgentTeam-V7-Master-Review-Hardened-Native` completed a real `16.82min` run in which Department Integration Review, Project Integration Review and Commander Final Review all passed, and the workflow reached End successfully.
- The successful Hardened run remains a topology demonstration with `execution_status=not_run`. On 2026-12-02 the ten-node project assembly was deployed to the existing IAM runtime and returned `__GATE_PASS__` with execution `244377f7-bf75-4ea4-9385-018f94ac2455` and trace `a490826363f061bcfff862ddad14dcf`; this is a design-level PASS (`runtime_validation=not_run`, `artifact_validation=not_provided`, `final_artifact_hash=not_provided`). P0-1 local artifact acceptance and P0-2 Mission Control trace are complete; the production rerun with the updated gate is pending.
- All twelve team AgentStudio assets were created, received submitted versions, and were confirmed in the platform list as `单智能体 (12)`; none was deployed.
- Six native multi-agent applications were created and submitted without deployment: one formal Commander, one evidence-only Commander route-probe app and four department controllers. The platform list shows `多智能体 (6)`.
- The native topology is `Commander -> four department multi-agents -> department workflows`. The dedicated route-probe app completed a deterministic three-level run in `46.59s` with `route_depth=3` and `route_status=traced`.
- The lightweight `AgentTeam-V7-Native-Route-Probe` succeeds and records a 24.76s child call. Both the Fast and Native Beautification department workflows still hit AgentArts' 15-minute stream limit with `流式返回超时`; that probe's AgentOps trace remains pending, while the separate project-assembly production trace is recorded above.
- Native multi-agent children are workflow or multi-agent applications; the submitted single-agent team cards are not directly selectable as children.
- New workflow import is currently blocked by an AgentArts service-internal error. A three-node Code control, a 17-node LLM-only review pilot, a renamed known-good 10-node Team workflow and the cleaned 28-node per-team review pilot all failed with `服务内部错误`, so this cannot be attributed to a single pilot graph. See `evidence/2026-11-26-agentarts-import-boundary.md`.
- The twelve team identities now exist as versioned AgentStudio Agent assets. However, the Hardened Master still executes team responsibility through LLM nodes inside department workflows; AgentArts currently has no native single-Agent node and new workflow imports are unavailable.
- The local Code-gated per-team review pilot is built and structurally tested, but has not run on AgentArts. Per-team independent plan/artifact review and signed-stamp runtime evidence remain required before a full V7 claim.
- Runtime evidence is recorded in [2026-11-25-agentarts-v7-runtime.md](evidence/2026-11-25-agentarts-v7-runtime.md).

## 3. Preconditions

- `AGENTARTS_API_KEY` is set in the current PowerShell session.
- `agentarts.json` points to the intended AgentArts endpoint and invocation path.
- The AgentArts workspace contains the V7 workflow version under test.
- The V7 graph includes the Commander, four business-department subworkflows, Review and Integration controls, active-team flows, department integrations and project integration.
- `collect_all_active_departments` is a real join gate with an explicit `skipped` output for inactive departments.
- Every loop has a retry cap and routes exhausted attempts to `commander_review`.
- Branch operand selectors and output references are valid for the submitted version.
- The governance state service exposes plan, record, artifact, review, stamp, integration, Peer Hub and decision data through MCP or HTTP.
- The project has an approved plan and a TaskPacket with initial `attempt=1`, `retryBudget` and `integrationRetryBudget`.
- The demo workspace is non-production and contains no secrets or personal data.

If a precondition is missing, mark the run not ready. Do not run a reduced legacy workflow and label it V7.
## 4. V7 topology

```text
AgentTeam-V7-Master
→ Commander planning subworkflow
→ Review Department plan review + PlanStamp
→ Commander-only user approval
→ Dispatch active business departments in parallel
   ├─ Department plan review + PlanStamp
   ├─ Department execution record and delivery manifest review + ArtifactStamp
   ├─ Active teams: plan review + PlanStamp → execute → artifact review + ArtifactStamp
   ├─ Department integration by Integration operator
   └─ Review Department department-integration review + IntegrationStamp
→ collect_all_active_departments
   ├─ active department: IntegrationStamp present
   └─ inactive department: skipped
→ Integration operator project-integration plan review + PlanStamp
→ Project integration
→ Review Department project-integration review + IntegrationStamp
→ Commander final validation of all stamps, evidence and final delivery
→ Commander-only user acceptance
→ End
```

## 5. Current V7 execution procedure

### Step 1: Check configuration

```powershell
pnpm agent-team agentarts check --root <project-root>
```

Confirm the endpoint, invocation path, API-key environment variable and timeout. Never print or commit the API key.

### Step 2: Open the V7 version under test

In AgentArts, select the submitted V7 workflow version and record:

- workflow name and ID;
- workflow version ID or version label;
- session ID for this run;
- imported/exported DSL or workflow definition reference;
- test-run versus production-runtime mode.

Do not begin from the historical stable-baseline or V6 graph.

### Step 3: Submit the governed task

Invoke the V7 workflow through AgentArts with the approved project/task input. The run must begin at the Commander planning path, not at a team or integration shortcut.

Verify:

- the Commander is the only node that emits a user-facing request;
- the project plan enters Review Department review;
- execution is not reachable until the plan receives a valid `PlanStamp`;
- the user approval is attached to the Commander decision record.

### Step 4: Verify plan and artifact gates for every production Agent

For the Commander, each active business department, each active team and the integration operator, confirm both gates:

```text
plan submitted
→ Review Department independent review
→ valid PlanStamp
→ execution
→ record + artifact submitted
→ Review Department independent review
→ valid ArtifactStamp
```

For the artifact gate, confirm Code-node validation recomputes:

- `plan_hash`;
- `record_hash`;
- `criteria_hash`;
- `artifact_hash`;
- reviewer/producer separation;
- `revoked_at=null` and `invalidated_reason=null`.

Do not accept a textual `DECISION:PASS` without the matching stamp.
### Step 5: Demonstrate bounded Loop rework

Use a non-critical task or an intentionally incomplete evidence item to show one review FAIL. Confirm:

- the task returns to the original responsible Agent;
- the applicable `attempt` is incremented;
- the previous artifact/integration stamps are invalidated;
- the task is not marked blocked until the next attempt exceeds its budget;
- an exhausted task enters `commander_review` with a recorded adjudication.

### Step 6: Demonstrate Peer Hub collaboration

Show same-level teams aligning a contract through Peer Hub. Confirm:

- the communication record and contract version are persisted;
- neither peer issues a stamp or changes scope;
- any unresolved issue becomes `escalated`, not `blocked`;
- no peer contacts the user.

### Step 7: Verify four department integrations

Activate all four business departments for the full V7 demo. For each active department, confirm:

- all active teams have valid stamps;
- the Integration operator's plan is reviewed;
- the department integration artifact is produced;
- Review Department reviews and stamps the result with an `IntegrationStamp`.

If the demo intentionally deactivates a department, confirm the join reports that department as `skipped` rather than silently omitting it.

### Step 8: Verify the all-active-department join

`collect_all_active_departments` must complete only when:

- every active department has a valid department `IntegrationStamp`;
- every inactive department has an explicit `skipped` record;
- no active task is blocked or in transport/exception limbo;
- the join output lists all four fixed business departments.

Project integration must remain unreachable until this join succeeds.

### Step 9: Verify project integration and re-review

Confirm the Integration operator:

- revalidates every department input stamp and hash;
- revalidates all affected contracts;
- records conflicts and source evidence;
- produces the project integration artifact.

Then confirm the Review Department, not the Commander, reviews the integration artifact and issues the project `IntegrationStamp`.

### Step 10: Commander final validation and user acceptance

The Commander now verifies only:

- all required plan, artifact and integration stamps;
- reviewer/producer separation and stamp validity;
- construction plans and records;
- final artifact hashes and evidence;
- final delivery content and unresolved risks.

The Commander does not convert the project integration review into a second PASS. After final validation passes, the Commander submits the delivery to the user for acceptance.

### Step 11: Archive evidence

Persist under `docs/competition/evidence/`:

- workflow version and exported definition reference;
- real invocation/session ID;
- observable node call chain;
- trace ID and trace query result, if available;
- final structured output;
- plan/artifact/integration stamp references;
- review decisions and rework evidence;
- user-channel events proving only the Commander spoke to the user;
- screenshots as supporting material only.

Use an evidence note that states exactly what was invoked, which version ran, which nodes executed and what remains unverified.

## 6. Demo coverage checklist

- [ ] Commander plan review and final-delivery artifact review.
- [ ] Business-department plan and artifact review.
- [ ] Team plan and artifact review.
- [ ] Four department integrations when all departments are active.
- [ ] Inactive department `skipped` semantics when applicable.
- [ ] Project integration review and `IntegrationStamp`.
- [ ] Commander final validation.
- [ ] One Loop FAIL returning to the original responsible Agent.
- [ ] Budget exhaustion to `blocked` and then `commander_review`.
- [ ] `waiting_for_user`, `escalated` and `failed_transport` shown separately from `blocked`.
- [ ] Stamp invalidation after a plan, record or artifact change.
- [ ] Peer Hub contract alignment with no approval power.
- [ ] Commander-only user channel.
- [ ] Real AgentArts invocation, call chain and trace evidence, or an explicit unverified status.

## 7. Official references

- Workflow API invocation: <https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0055.html>
- Agent API `runAgent`: <https://support.huaweicloud.com/api-agentarts0/runAgent.html>
- Native multi-agent creation: <https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0097.html>
- Workflow orchestration logic: <https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0046.html>
- Observability API and trace query: <https://support.huaweicloud.com/api-agentarts/agentarts_07_0037.html>
- MCP Server image deployment: <https://support.huaweicloud.com/highcode-agentarts/agentarts_10_080.html>
