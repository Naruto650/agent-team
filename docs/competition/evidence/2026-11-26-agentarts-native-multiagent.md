# AgentArts 原生多智能体证据 — 2026-11-26

## Status

`six-native-multiagent-apps-created-and-versioned / three-level-route-probe-success / full-department-fast-run-timed-out / deployment-not-created / trace-pending`

## Platform result

AgentArts shows **多智能体 (6)**. Every card is `已提交`; none was deployed.

| Role | App | Resource ID | Version |
|---|---|---|---|
| 正式总指挥 | `AgentTeam-V7-Commander-Native-MultiAgent` | `d798e04a-83d1-4d91-ae24-bc4df49f8406` | `v20261126133924` |
| 证据用探针总指挥 | `AgentTeam-V7-Commander-Route-Probe-MultiAgent` | `9b5878b2-0669-4ea3-960c-b08e7f3578bb` | 当前版本 ID 未在编辑视图展示 |
| 美化部 | `AgentTeam-V7-Beautification-Native-MultiAgent` | `ff3b957a-df25-416b-82a7-b95edafa46d8` | 当前版本 ID `1795703799307` |
| 开发部 | `AgentTeam-V7-Development-Native-MultiAgent` | `7c80e5ad-206f-43f2-9f33-eac56f3b570c` | `v20261126132307` |
| 质量部 | `AgentTeam-V7-Quality-Native-MultiAgent` | `89de877b-615e-4be3-ae86-4e1ee901df34` | `v20261126132546` |
| 维护部 | `AgentTeam-V7-Maintenance-Native-MultiAgent` | `dd7ff284-d671-455d-a1ee-2100a57642ea` | `v20261126132708` |

Machine-readable registry: `docs/competition/evidence/agentarts-native-multiagent/manifest.json`.
Six-app list: `docs/competition/evidence/agentarts-native-multiagent/agentarts-6-native-multiagents.png`.
List screenshot SHA-256: `BFB162160612C38EE20CB8349D2B5DCF7258855028CCB4E8662AC97FA413FB0E`.
All archived screenshots have cloud account identifiers redacted.

The route-probe workflow is:

- `AgentTeam-V7-Native-Route-Probe`
- Resource ID: `49b36ad2-37ae-480d-8f67-6e34fef53d06`
- Version ID: `1795702921433`
- Graph: `Start -> LLM -> End`
- Final output: one-line JSON with `execution_status=not_run`

## Native topology

```text
Formal Commander multi-agent ────────────────┐
                                              ├─ Beautification multi-agent ─┬─ Beautification Department Fast
Route-probe Commander multi-agent ───────────┤                              └─ Native Route Probe
                                              ├─ Development multi-agent   → Development Department Fast
                                              ├─ Quality multi-agent       → Quality Department Fast
                                              └─ Maintenance multi-agent   → Maintenance Department Fast
```

This is three organizational levels: **总指挥 → 部 → 队**. The twelve submitted AgentStudio single-agent assets remain separate identities; they are not direct children of the native multi-agent apps.

## Successful three-level route probe

A dedicated Commander route-probe app was submitted without deployment and run in the AgentArts UI.

- Query: `请执行原生三级路由探针：总指挥选择美化部多智能体，美化部选择 AgentTeam-V7-Native-Route-Probe，只返回探针最终 JSON。不执行真实测试、不部署。`
- Platform result: `成功`
- Run window: `2026-11-26 22:48:11` → `2026-11-26 22:48:58`
- Duration: `46.59s`
- Call chain observed:
  1. Commander route-probe multi-agent
  2. Beautification native multi-agent — intent classification returned `3`
  3. `AgentTeam-V7-Native-Route-Probe` — green success, `24.76s`
- Final output included:
  - `route_chain`: `总指挥→美化部多智能体→AgentTeam-V7-Native-Route-Probe`
  - `route_depth`: `3`
  - `route_status`: `traced`
  - `execution_status`: `not_run`

`route_depth` and `route_status` are fields emitted by the probe contract. They are not metrics computed by AgentOps and must not be described as an AgentOps-proven trace.

Evidence:

- Final JSON: `docs/competition/evidence/agentarts-native-multiagent/agentarts-three-level-route-probe-result.png` (SHA-256 `62D88C517F09C510BB336E752832A2F157D96F9CC3998CB88E780AF2FC53055D`)
- Run success: `docs/competition/evidence/agentarts-native-multiagent/agentarts-three-level-route-probe-success.png` (SHA-256 `F7450AE3D0525809D0A019AFCAFAF61881929BA83EA75B1638221926599337EE`)
- Call chain: `docs/competition/evidence/agentarts-native-multiagent/agentarts-three-level-route-probe-call-chain.png` (SHA-256 `27BEE86B4B7E4AE16012AE4D31BFBEDF093CE31D2884E865E9AF188B17ADE398`)
- Run record: `docs/competition/evidence/agentarts-native-multiagent/route-probe-run.json`

Department-only probe validation is also archived:

- `agentarts-beautification-native-route-probe-success.png`
- `agentarts-native-route-probe-call-chain.png`

## Formal full workflow boundary

The formal Commander still references the earlier Beautification app version. Both the Fast serial and Native parallel department workflows exceeded AgentArts' 15-minute stream limit and returned `流式返回超时`.

- Fast timeout: `agentarts-beautification-child-routing-timeout.png`
- Native parallel timeout: `agentarts-beautification-native-workflow-timeout.png`
- Native timeout SHA-256: `F5FBD2DB94DCDF1E5092BF07FE9D0DCF82299E9DBC137CBEF2EB478E32B66076`
- The Native attempt received both `task_packet_json` and `session_id` before timing out.

This boundary is separate from the successful deterministic route probe.

## Platform constraints observed

- The workflow node palette has no native single-agent node.
- Native multi-agent child selection supports **workflow** or **multi-agent** children; submitted single-agent team cards do not appear as direct children.
- Native multi-agent nesting is limited to two levels: Commander → department multi-agent → department workflow.
- Both the Fast serial and Native parallel department workflows exceed the 15-minute stream limit on this path.
- A lightweight deterministic probe can complete successfully when its child completion action is `终止` rather than `继续`.
- No deployment and no AgentOps trace export were performed.
- Full department workflows exceed the 15-minute limit, so the formal fallback is [bounded stage execution](../bounded-stage-execution.md); its local envelope/gate is tested, but no complete staged platform run exists yet.

## Non-negotiable truth boundary

Do not claim any of the following yet:

- the full four-department delivery completed inside the native multi-agent path;
- every team plan/artifact review ran on AgentArts;
- the twelve single-agent team assets executed as native Agent API calls;
- production deployment exists;
- an AgentOps trace is archived.

The verified facts are the six versioned native apps, a successful deterministic three-level route probe, and the failure boundary of the full department workflow under the 15-minute platform limit.
