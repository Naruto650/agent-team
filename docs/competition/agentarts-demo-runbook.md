> **LEGACY / HISTORICAL ONLY:** this file is preserved as the operator record for stable baseline `v20261124234841` and flat V6 prototype `v20261125030544`. It is not the current V7 organization, does not implement per-production-Agent dual review or four-department/project integration review, and must not be used for V7 operation or evidence claims. Current operations are in [the AgentArts V7 runbook](agentarts-v7-runbook.md); the canonical rules are [the product plan v2.0](../策划案.md).

# AgentArts Demo Runbook (Legacy Stable Baseline / V6)

This historical runbook records the stable baseline and flat V6 operator path. A local deterministic run proves repository behavior only. A claim of live AgentArts integration requires a real governed workflow invocation and a persisted trace.

## 1. Historical preconditions

- `AGENTARTS_API_KEY` is set in the current PowerShell session.
- `agentarts.json` points to the deployed workflow endpoint.
- The selected workflow is the preserved stable baseline or the V6 prototype described below.
- Reproduce historical behavior only; do not use these graphs as the V7 implementation.

### Historical readiness on 2026-11-24

| Item | Status | Evidence |
|---|---|---|
| AgentArts workflow | ✅ Exists | Workflow `cfff86d4-0ba2-43f4-83d0-18fa953ea857` |
| Start inputs | ✅ Configured | `query`, `task_packet_json`, `session_id` |
| Requirement analysis | ✅ Verified live | Emits structured `requirements_json` with `primary_task_type` |
| Role dispatch | ✅ Verified live | Branch condition uses canonical operator `contain` |
| Development execution | ✅ Verified live | Receives upstream `requirements_json` by explicit reference |
| Three review nodes | ✅ Verified live | `审查_1`, `审查_2`, `审查_3` all completed successfully |
| Result integration | ✅ Verified live | Outputs `result_integration` |
| Ending node | ✅ Verified live | `final_output` references `result_integration` |
| Corrected workflow version | ✅ Submitted | `v20261124234841` |
| Full live run | ✅ Verified | 12 nodes; 2026-11-24 23:17:41–23:29:50; 12.15 minutes |
| Final output | ✅ Verified | Complete delivery JSON; no literal `{{result_integration}}` |
| Console call-chain evidence | ✅ Archived | [Full run](evidence/2026-11-24-agentarts-full-run.md) |
| Production trace ID | 🟡 Not emitted | Observability reports only production calls; runtime is not yet deployed |
| ARM64 MCP image smoke test | 🚫 Not verified | Docker is unavailable on the current machine |


### Historical readiness on 2026-11-25

| Item | Status | Evidence |
|---|---|---|
| Multi-agent workflow | ✅ Submitted | `AgentTeam-Multi-Agent-Orchestration`, version `v20261125030544` |
| Role fan-out | ✅ Verified live | Design, frontend and backend agents all completed in 7.88 minutes |
| Department integration | ✅ Verified live | Unified development result produced before testing |
| Test Agent | ✅ Verified live | Test package completed in 41.40 s with `execution_status=not_run` |
| Three review rounds | ✅ Verified live | All three emitted `DECISION:PASS` |
| Final integration | ✅ Verified live | Structured delivery JSON produced |
| Full V6 run | ✅ Verified | 18 nodes; 2026-11-25 02:43:57–03:01:49; 17.87 minutes |
| Stable baseline | ✅ Preserved | `v20261124234841` remains the rollback baseline |
| Production trace ID | 🟡 Not emitted | Console test-run only; runtime is not deployed |

V6 topology:

```text
开始 → 大模型 → [设计Agent | 前端Agent | 后端Agent] → 部门整合Agent → 测试Agent
→ 审查_1 → 判断_1 → 审查_2 → 判断_2 → 审查_3 → 判断_3 → 项目整合Agent → 结束
```

The review branches route failures to `返工_1`, `返工_2`, and `返工_3`. Historical V6 limitation: rework does not automatically loop back to the original responsible Agent and has no automatic retry cap.

V6 evidence:

- `evidence/2026-11-25-agentarts-multi-agent-v6.md`
- `evidence/2026-11-25-agentarts-multi-agent-v6-success.png`
- `evidence/2026-11-25-agentarts-multi-agent-v6-call-chain.png`
- `evidence/2026-11-25-agentarts-multi-agent-v6-version-submitted.png`
- `evidence/2026-11-25-agentarts-multi-agent-v6-workflow.jsonl`
- `evidence/2026-11-25-agentarts-multi-agent-v6-run.json`

The stable baseline console run executed the full chain:

`开始 -> 大模型 -> 判断 -> 大模型_1 -> 审查_1 -> 判断_1 -> 审查_2 -> 判断_2 -> 审查_3 -> 判断_3 -> 大模型_2 -> 结束`

The final result was a structured delivery JSON. The current graph executes the branch conditions, but each IF/ELSE pair still targets the same successor. Independent role agents and a graph-level failure rework loop therefore remain an enhancement; the local governance core currently owns real rework routing.

The final result was a structured delivery JSON. The run did not emit a production trace ID because the AgentArts observability page states that runtime metrics and traces are reported only for production calls, while this run used the console test-run path. Do not treat the workflow resource ID as an invocation trace ID.

Archived evidence:

- `evidence/2026-11-24-agentarts-full-pipeline-success.png`
- `evidence/2026-11-24-agentarts-call-chain-success.png`
- `evidence/2026-11-24-agentarts-version-submitted.png`
- `evidence/2026-11-24-agentarts-workflow-v20261124234841.jsonl`
- `evidence/2026-11-24-agentarts-full-run.md`

## 2. Local Regression

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm demo:competition
```

The competition demo must exit with code `0` and end with `done`. Its output explicitly identifies deterministic regression data; do not present it as a real AgentArts run.

### Local gate rehearsal with explicit commands

The following rehearsal uses the deterministic demo plan and fake runner. It proves historical local gate behavior only. V7 verification must follow the current V7 runbook and a real AgentArts invocation.

The sample review files under `examples/competition/` target workflow `WF-0001`, task `T-2` and department `engineering`. A fresh project created from `examples/competition/demo-plan.json` uses `WF-0001`; update the JSON files if the generated workflow ID differs.

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/competition/demo-plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
```

`run` stops with status `reviewing`. Record the team and department review decisions first:

```powershell
pnpm agent-team review --root <project-root> --file examples/competition/review-team.json
pnpm agent-team review --root <project-root> --file examples/competition/review-department.json
```

Record both integration scopes. The demo plan has two departments, so the department scope produces two concrete records, followed by one project-scope record:

```powershell
pnpm agent-team integrate --root <project-root> --scope department --target design --inputs T-1 --evidence deterministic-regression:design
pnpm agent-team integrate --root <project-root> --scope department --target engineering --inputs T-2 --evidence deterministic-regression:engineering
pnpm agent-team integrate --root <project-root> --scope project --target all --inputs design,engineering --evidence deterministic-regression:project
```

After integrations are recorded, record the final review:

```powershell
pnpm agent-team review --root <project-root> --file examples/competition/review-final.json
```

Only after all three review decisions and both integration scopes exist can acceptance be requested and recorded:

```powershell
pnpm agent-team request-acceptance --root <project-root>
pnpm agent-team accept --root <project-root> --result accepted --notes "local gate rehearsal accepted"
pnpm agent-team verify --root <project-root>
pnpm agent-team metrics --root <project-root>
```

Archive the metrics output only as deterministic local evidence. It reports three reviews, three integration records across two integration scopes, and zero AgentArts trace evidence.

## 3. AgentArts Configuration Check

```powershell
pnpm agent-team agentarts check --root <project-root>
```

Confirm that the configured endpoint, invocation path, API-key environment variable and timeout are valid. Never print or commit the API key.

## 4. Real Workflow Run

```powershell
pnpm agent-team run --root <project-root> --runner agentarts
pnpm agent-team status --root <project-root>
```

The run must exercise requirement analysis, role dispatch, all three review gates and both integration gates. A successful response alone is insufficient if the topology bypasses those nodes.

The CLI-driven AgentArts path currently stops at `reviewing` because the local runner does not synthesize review decisions: the runner records task handoffs, but it does not synthesize review decisions, department/project integrations, user acceptance or trace evidence. Do not run `request-acceptance` or `accept` for a real run until verified AgentArts review and integration results have been synchronized into the workflow state and the trace is persisted. Without those records, `done` and `accepted` are unreachable and must not be claimed.

The deterministic review JSON files are local fixtures only. Never use them as evidence for the real AgentArts run.

## 5. Evidence Check

- Confirm a trace ID exists in the handoff.
- Confirm the trace can be found by `session_id` in the trace query API.
- Confirm the dashboard shows the trace and changed files.
- Save the workflow version, trace ID and screenshot under `docs/competition/evidence/`.

Record the workflow version and session ID without including the Bearer token or other secrets. If any check fails, keep the submission status open and describe the failure honestly.

## 6. Demo Sequence

1. Show user requirement.
2. Show approved plan and task DAG.
3. Show role dispatch.
4. Show three review gates.
5. Show two integrations.
6. Show final output and accepted status.
7. Show AgentArts trace.

Step 6 applies only when the explicit review, integration, acceptance and verification records required by the selected runner exist. A real AgentArts task run that remains `reviewing` must be shown as incomplete.

## 7. Official API References

- Workflow API invocation: <https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0055.html>
- Workflow orchestration logic: <https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0046.html>
- Observability API and trace query: <https://support.huaweicloud.com/api-agentarts/agentarts_07_0037.html>
- MCP Server image deployment: <https://support.huaweicloud.com/highcode-agentarts/agentarts_10_080.html>

These are the references used by [the workflow contract](agentarts-workflow-contract.md).
