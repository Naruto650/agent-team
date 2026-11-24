> Legacy baseline contract for `v20261124234841`. It documents the preserved 12-node baseline only. The current V7 organization and review/integration model is defined in [the product plan v2.0](../策划案.md).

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

```http
POST <workflow-invoke-endpoint> HTTP/1.1
Authorization: Bearer <token>
Content-Type: application/json
x-hw-agentarts-session-id: <session_id>
```

The request body carries `query`, `task_packet_json` and `session_id`. Never commit the Bearer token or session-specific values.

## Trace Verification

Use the AgentArts trace query API to locate the run by session ID and persist the trace ID in the handoff.

## Branch Fixtures

- `examples/agentarts/requirements.json` is a valid `requirements_json` payload whose `primary_task_type` selects a role.
- `examples/agentarts/review-pass.json` has `passed: true`; the review gate proceeds without rework.
- `examples/agentarts/review-fail.json` has `passed: false`, names `frontend` as `rework_owner`, and supplies a non-empty `rework_instruction` for the failed branch.

## IF Node Configuration Checklist

Apply and verify this checklist on the deployed `AgentTeam-Governance-Pipeline` console:

- [ ] Start node inputs include `query`, `task_packet_json` and `session_id`; `query` remains the user requirement text.
- [ ] Requirement-analysis output includes `requirements_json` with `project_name`, `primary_task_type` and `tasks`.
- [ ] Role dispatch branches on `primary_task_type`: `design`, `frontend`, `backend`, `test`, with a blocked fallback for any other value.
- [ ] Review branch 1 tests its review node's `passed` field against `true`; `false` routes to rework.
- [ ] Review branch 2 tests its review node's `passed` field against `true`; `false` routes to rework.
- [ ] Review branch 3 tests its review node's `passed` field against `true`; `false` routes to rework.
- [ ] Every failed review branch exposes `rework_owner` and `rework_instruction`.
- [ ] End node `final_output` source is `result_integration`, not `requirements_json`.
- [ ] Save a new workflow version after the corrections.
- [ ] Capture the configuration panels and a successful run as competition evidence.

The code and fixtures in this repository define the contract only. Console configuration and evidence capture are separate acceptance steps.

## Official References

- Workflow API invocation: `https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0055.html`
- Workflow orchestration logic: `https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0046.html`
- Observability API and trace query: `https://support.huaweicloud.com/api-agentarts/agentarts_07_0037.html`
- MCP Server image deployment: `https://support.huaweicloud.com/highcode-agentarts/agentarts_10_080.html`
