# 护廷十三队 AgentArts Architecture v2

> **文档定位：** AgentArts 技术架构。它说明主工作流、子工作流、运行时和当前实现边界；
> 它是设计说明，不是运行证据。运行证据见 [evidence/](evidence/)。

## 1. Decision

The final competition architecture is:

```text
Mission Control (optional, read-only)
            ↑ evidence / status
护廷十三队 governance and evidence layer
            ↑ structured contracts / records
AgentArts task workflows + reusable subworkflows
            ↑ traces
AgentOps
```

AgentArts is the runtime and orchestration platform. 护廷十三队 is the organization, responsibility, review, integration and evidence model.

The current product definition is [the product plan v2.0](../策划案.md). This document only explains its AgentArts implementation architecture.

## 2. Organization mapped to AgentArts

```text
Commander
├─ Beautification Department
│  ├─ UI Team
│  ├─ UX Team
│  └─ Visual Team
├─ Development Department
│  ├─ Frontend Team
│  ├─ Backend Team
│  └─ Database Team
├─ Quality Department
│  ├─ Test Team
│  ├─ Optimization Team
│  └─ Security Team
├─ Maintenance Department
│  ├─ Deployment Team
│  ├─ Operations Team
│  └─ Iteration Team
├─ Review Department (horizontal)
└─ Integration Department (horizontal)
```

There are only three hierarchy levels. Review and Integration are shared department-level capabilities, not a fourth level.

Production-responsibility agents are the Commander, active business departments, active teams and integration operators. Each requires plan review and artifact review by the Review Department. Review Department outputs are verified by Code gates and the Commander's final evidence check. Integration Department never reviews its own merge output.

## 3. AgentArts platform planes

Huawei Cloud describes AgentArts through three capability planes:

| Plane | Role in this project | Must not be confused with |
|---|---|---|
| AgentStudio | Build the Commander, four business departments, twelve teams, Review and Integration agent assets; version the Master/Department/Team/Review/Integration workflows | It is not the production execution environment |
| AgentRun | Run workflow instances and agent invocations in isolated runtime/sandbox environments with scaling, memory, gateway and network controls | It does not own business approval or replace the workflow engine |
| AgentOps | Collect traces, logs, latency, token usage, inputs/outputs, online/offline evaluation, monitoring and alerts | It is not the orchestrator and cannot issue PASS |

Official basis:

- Versatile/AgentArts service declaration lists `AgentStudio`, `AgentRun` and `AgentOps`: <https://www.huaweicloud.com/declaration/versatile.html>
- AgentArts overview describes development, runtime and observability/optimization as the three core components: <https://support.huaweicloud.com/bestpractice-agentarts/agentarts_06_0126.html>
- Huawei Cloud strategy announcement names AgentStudio (development), AgentRun (runtime), AgentOps (operations): <https://tech.chinadaily.com.cn/a/202603/23/WS69c101a2a310942cc49a4874.html>

### 3.1 Logical agents vs runtime instances

The organization has these independent logical agent identities:

- one Commander;
- four business-department agents;
- twelve team agents;
- Review agents, shared as a capability but instantiated independently per review scope so a reviewer cannot review its own work;
- Integration operators, shared as a capability but instantiated per department/project integration scope.

The twelve team identities are now created and versioned as real AgentStudio single-agent assets, and the platform list is verified as `单智能体 (12)`. The current AgentArts workflow palette has no native single-Agent node, so the Hardened Master mirrors team identity through LLM prompts rather than invoking each asset through `agentId`. A future native Agent node, importable bridge or deployed API connector is required for direct asset invocation. AgentRun may execute many workflow/agent instances from the same asset; no permanently running process per team is required.

AgentArts' native multi-agent application type adds a separate composition path: a controller can select **workflow** or **multi-agent** children, with a documented two-level nesting limit. Six submitted, non-deployed applications now realize the formal Commander and a dedicated Commander route-probe app, both connected to the four department multi-agents. A deterministic three-level route probe completed in `46.59s` with the chain `Commander -> Beautification multi-agent -> Native Route Probe`. The selector still does not expose the twelve single-agent team cards as direct children, so this path remains complementary to, not proof of, native invocation of every team AgentStudio asset.

AgentOps is the evidence and operations plane. It records the actual call chain and performance/quality metrics, but the deterministic PASS/RETRY/BLOCKED/INVALID decision still comes from the workflow Code gates and the governance service.

## 4. AgentArts building blocks

| Concern | AgentArts implementation |
|---|---|
| Commander, departments and teams | AgentStudio agent assets referenced by LLM/Agent workflow nodes |
| Workflow versions | AgentStudio task workflows and reusable subworkflows |
| Deterministic governance | Code nodes in Python |
| PASS/FAIL routing | Branch nodes |
| Bounded rework | Loop nodes plus workflow variables |
| Parallel dispatch | Multiple outgoing edges from one node |
| Reusable department/team flow | Reusable subworkflows |
| Plan/record/evidence storage | MCP or HTTP tools |
| Peer communication | Shared Peer Hub through MCP/HTTP |
| Runtime evidence | AgentOps traces, node duration and final output |

## 5. Workflow decomposition

### 4.1 Master workflow

```text
AgentTeam-Master
→ Commander planning subworkflow
→ Review Department plan review and PlanStamp
→ User approval
→ Dispatch active business departments in parallel
→ collect_all_active_departments join
   ├─ active department: department integration review PASS + IntegrationStamp
   └─ inactive department: skipped
→ Project integration
→ Review Department project-integration review and IntegrationStamp
→ Commander final validation of all stamps, evidence and final delivery
→ User acceptance
→ End
```

`collect_all_active_departments` must return all four fixed business departments, either as a stamped active result or as an explicit `skipped` result. Project integration cannot start until the join is complete.

### 4.2 Department subworkflow

```text
Department planning agent
→ Department plan review
→ Department execution, construction record and delivery manifest
→ Department artifact review and ArtifactStamp
→ Dispatch active teams in parallel
→ Collect stamped team artifacts
→ Integration operator creates integration plan and receives PlanStamp
→ Integration operator performs department integration
→ Review Department reviews department integration and issues IntegrationStamp
→ Return stamped department result
```

### 4.3 Team task subworkflow

```text
Team agent creates construction plan
→ Plan Code validation
→ Review Department reviews plan
→ FAIL: return to the same team agent
→ PASS: issue PlanStamp
→ Team agent executes
→ Team agent creates construction record and artifact
→ Artifact Code validation
→ Review Department reviews artifact
→ FAIL: return to the same team agent
→ PASS: issue ArtifactStamp
→ Return stamped artifact
```

### 4.4 Review subworkflow

```text
Input:
  artifact + plan + record + acceptance + evidence + attempt

Process:
  LLM semantic review
  Code-node structural and hash validation

Output:
  DECISION
  PlanStamp, ArtifactStamp or IntegrationStamp, or FAIL record
  rework_owner
  rework_instruction
```

### 4.5 Integration subworkflow

```text
Input:
  stamped artifacts + contracts + scope

Code gate:
  every input has a valid PASS stamp
  every stamp matches the artifact hash
  no input is blocked

Then:
  integration operator creates integration plan
  Review Department reviews plan and issues PlanStamp
  LLM performs semantic merge
  Integration operator returns an integration artifact
  Review Department reviews the integration artifact and issues IntegrationStamp
  Integration Department never reviews its own output
```

If integration review fails:

- merge operation error -> same integration operator, increment `integrationAttempt`;
- source content or contract error -> specific source production agent, increment its task `attempt`;
- every re-integration validates all input stamps and hashes again.

## 6. User channel

Only the Commander node can expose or consume a user channel.

- Departments and teams emit structured `escalation_json`.
- Peer communication uses the Peer Hub, never the user channel.
- If the platform lacks a native mid-run human interaction node, the Commander emits `waiting_for_user` and the outer control plane pauses/resumes the run.
- Non-commander Code gate must reject `target=user`.

## 7. Same-level collaboration

Same-level agents use a shared Peer Hub rather than arbitrary free chat.

```text
PeerMessage
  communication_id
  workflow_id
  participants
  level
  topic
  messages
  contract_changes
  parent_departments
  status
```

Rules:

- Peers may exchange questions, contracts, designs and technical knowledge.
- Peers cannot approve artifacts, change scope, alter acceptance or issue integration.
- Contract changes must be versioned and visible to both parent departments.
- Unresolved threads escalate upward after a bounded number of rounds.

## 8. Review stamps

Every artifact is wrapped with metadata:

```json
{
  "artifact_id": "T-FE-001-A1",
  "content_hash": "sha256:...",
  "producer_agent_id": "development.frontend",
  "attempt": 1,
  "plan_hash": "sha256:...",
  "record_hash": "sha256:...",
  "criteria_hash": "sha256:...",
  "plan_stamp_id": "PS-T-FE-001-A1",
  "plan_ref": "...",
  "record_ref": "..."
}
```

`PlanStamp` binds plan stage, plan hash, criteria hash, attempt, reviewer and producer, plus `revoked_at` and `invalidated_reason`. Its `record_hash` is `null` because no continuation record exists yet.

`ArtifactStamp` binds:

- artifact id;
- artifact hash;
- plan hash;
- record hash;
- criteria hash;
- valid plan stamp id;
- review id;
- reviewer agent;
- attempt;
- all criteria passed;
- `revoked_at` and `invalidated_reason`.

Artifact review recomputes the plan hash and revalidates the plan stamp. Any plan, record, criteria or artifact change invalidates the affected stamp and all downstream integration stamps.

`IntegrationStamp` binds the integration artifact hash, all input stamp ids, source hashes, plan hash and criteria hash. Code nodes reject stale, modified, missing or mismatched stamps.

## 9. Rework

```text
Review FAIL
→ same responsible Agent
→ task attempt + 1
→ reproduce plan/artifact as required
→ review again
```

Plan and artifact review share the task revision and `retryBudget`. Integration scopes use independent `integrationAttempt` and `integrationRetryBudget`.

When `nextAttempt > retryBudget` or `nextIntegrationAttempt > integrationRetryBudget`:

```text
status = blocked
→ Commander adjudication
→ resume | reduce scope | re-plan | replace owner | terminate
```

The Commander cannot convert blocked to PASS without a recorded decision.

`waiting_for_user`, `escalated` and `failed_transport` are never mapped to `blocked`.

## 10. Durable evidence

MCP/HTTP storage:

```text
.team/
  plans/
  records/
  artifacts/
  reviews/
  stamps/
  integrations/
  communications/
  events.jsonl
```

Mission Control reads these records and AgentArts trace metadata. It never issues PASS or edits artifacts.

## 11. Current implementation boundary

- `v20261124234841` is the preserved stable 12-node baseline.
- `v20261125030544` is a flat parallel prototype and is not the target organization.
- Twelve team identities exist as versioned AgentStudio single-agent assets; none was deployed.
- Six native multi-agent applications exist and are versioned without deployment: one formal Commander, one evidence-only Commander route-probe app, and four department controllers.
- The deterministic three-level route probe completed successfully in `46.59s`; call-chain UI evidence shows the Native Route Probe child and final output records `route_depth=3`, `route_status=traced`.
- Both the Fast and Native full department workflows exceed the 15-minute stream limit, so full-project delivery is not proven by the probe.
- Native multi-agent child selection supports workflow/multi-agent children, not the submitted single-agent team cards directly. The 12 team assets remain separate identities until a supported Agent API bridge exists.
- `AgentTeam-V7-Master-Review-Hardened-Native` completed a real four-department AgentArts run with department integration review, project integration review, Commander final review and normal End. The run is a topology demonstration with `execution_status=not_run`.
- The Hardened Master executes teams through LLM workflow nodes. AgentArts currently exposes no native single-Agent node, so the versioned AgentStudio assets are not yet invoked through a native Agent API path.
- A local Code-gated per-team review pilot is built and structurally tested, but new workflow import returned `服务内部错误` for the pilot, a three-node Code control and a renamed known-good workflow. The pilot is therefore `local-built / platform-import-blocked`.
- Complete department workflows exceed the 15-minute stream limit. The formal fallback is [bounded stage execution](bounded-stage-execution.md): four independently reviewed stages, 720-second targets, persisted predecessor/next stage tokens, and no monolithic long-running department invocation.
- Bounded-stage status is `protocol_implemented / local_gate_verified / single_team_four_stage_pilot_success / single_department_three_team_pilot_success / four_department_reviews_archived / project_assembly_production_acceptance_pass`. `AgentTeam-V7-Bounded-Stage-Pilot-Native` progressed through a six-node `4.08min` run, an eleven-node single-team `7.31min` run, and a nineteen-node Beautification UI/UX/Visual three-team `4.26min` run. The latest run has three independently configured plan/artifact review lanes, department and project integration reviews and Commander final validation; it was published as `v20261201-beautification-three-team-stage` without deployment. The roles remain LLM workflow nodes, so direct AgentStudio invocation and deterministic platform stamp validation are not proven. A full four-department end-to-end single trace and native per-team invocation remain pending; the P0-1 production acceptance rerun is complete with execution `aeca7c20-0760-4c3b-acc2-c339223c9674` and trace `be16c486622053c271a656b41c1fde56`.
- A 62-node four-department draft executed on AgentArts for `21.91min`. All four departments ran, but the deterministic Code gate returned `__GATE_INVALID__` because upstream JSON was fenced or malformed, and the Commander correctly returned `__GATE_BLOCKED__`. This proves the fail-closed path, not a positive four-department acceptance. Strict output budgets and fenced-presentation parsing are implemented; a successful rerun remains pending.
- A hardened monolithic rerun then hit the platform run window at `15.10min` and ended in `运行失败 / 系统异常，运行终止`. The build is now split into four 16-node department stage drafts plus a six-node project assembly draft; department outputs must be archived and supplied to project assembly separately.
- On 2026-12-02 the ten-node fail-closed project assembly was deployed to the existing IAM runtime. A real production invocation returned `__GATE_PASS__` with execution `244377f7-bf75-4ea4-9385-018f94ac2455` and trace `a490826363f061bcfff862ddad14dcf`; this is a design-level PASS (`runtime_validation=not_run`, `artifact_validation=not_provided`, `final_artifact_hash=not_provided`).
- Console test runs must not be described as production traces. The 2026-12-02 invocation is a real production trace, but its business validation fields remain design-level.
- P0-1 local artifact acceptance, P0-2 Mission Control trace, P0-3 metrics/single-agent baseline and P0-4 Agent design are complete. Production acceptance rerun with the updated gate, native per-team Agent invocation, deterministic platform stamp validation and MCP ARM64 smoke remain future work.
