# AgentArts Demo Runbook

This runbook defines the operator path for a competition demo. A local deterministic run proves repository behavior only. A claim of live AgentArts integration requires a real governed workflow invocation and a persisted trace.

## 1. Preconditions

- `AGENTARTS_API_KEY` is set in the current PowerShell session.
- `agentarts.json` points to the deployed workflow endpoint.
- The workflow version contains role dispatch and three review branches.
- The ending node `final_output` references `result_integration`.
- Every branch node has valid operand selectors and the workflow version has no validation warnings.
- The project has an approved plan and the intended task packet is available to the runner.

### Current readiness on 2026-11-24

| Item | Status | Evidence |
|---|---|---|
| AgentArts workflow | ✅ Exists | Workflow `cfff86d4-0ba2-43f4-83d0-18fa953ea857` |
| Start inputs | ✅ Configured in the draft | `query`, `task_packet_json`, `session_id` |
| Requirement analysis | ✅ Updated in the draft | Emits `primary_task_type`; prompt includes task acceptance and role mapping |
| Result integration | ✅ Renamed in the draft | Output is `result_integration` |
| Ending node | ✅ Updated in the draft | `final_output` is an input using `{{result_integration}}` |
| Branch conditions | 🚫 Blocked | Operand selectors remain disabled or empty for all branch nodes; console validation reports “输入引用不存在” / unconnected branch warnings |
| Corrected workflow version | 🚫 Not submitted | No new version was saved after the topology correction |
| Full live run | 🚫 Not verified | The corrected workflow has not been re-run |
| Trace evidence | 🚫 Missing | No trace ID was captured |
| ARM64 MCP image smoke test | 🚫 Not verified | Docker is unavailable on the current machine |

The visual topology of the live draft was changed from the earlier direct `大模型 -> 结束` shortcut to:

`开始 -> 大模型 -> 判断_3 -> 大模型_1 -> 判断_1 -> 判断_2 -> 判断_3 -> 大模型_2 -> 结束`

The IF and ELSE paths are connected to the same next nodes. This is a console topology observation, not evidence of a successful full-pipeline execution.

An earlier console trial completed in 1.34 minutes and returned structured requirements. That run executed only `开始 -> 大模型 -> 结束`; its `final_output` appended the literal `{{result_integration}}`. Because of both the skipped governance nodes and the unresolved expression, it is **not** evidence of the full governed pipeline.

Do not submit the corrected workflow as a new version or claim live integration until the branch selectors are populated, the validation warnings are resolved, a full invocation succeeds, and its trace is persisted.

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

The following rehearsal uses the deterministic demo plan and fake runner. It proves that the local workflow cannot skip the three review gates, both integration scopes, user acceptance and final verification. It is not AgentArts runtime evidence.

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

The real AgentArts path currently stops at `reviewing`: the runner records task handoffs, but it does not synthesize review decisions, department/project integrations, user acceptance or trace evidence. Do not run `request-acceptance` or `accept` for a real run until verified AgentArts review and integration results have been synchronized into the workflow state and the trace is persisted. Without those records, `done` and `accepted` are unreachable and must not be claimed.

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
