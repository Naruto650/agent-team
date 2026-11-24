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

## 7. Official API References

- Workflow API: <https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0082.html>
- Workflow orchestration: <https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0095.html>
- Trace query: <https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0142.html>
- MCP deployment: <https://support.huaweicloud.com/usermanual-agentarts/agentarts_03_0169.html>

These are the references used by [the workflow contract](agentarts-workflow-contract.md).
