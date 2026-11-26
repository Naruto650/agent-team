# AgentArts 原生多智能体证据 — 2026-11-26

## Status

`five-native-multiagent-apps-created-and-versioned / commander-routing-ui-observed-not-trace-exported / child-run-timed-out-at-15min / deployment-not-created / trace-pending`

## Platform result

AgentArts now shows **多智能体 (5)**. All five cards are marked `已提交`; none was deployed.

| Role | App | Resource ID | Submitted version |
|---|---|---|---|
| 总指挥 | `AgentTeam-V7-Commander-Native-MultiAgent` | `d798e04a-83d1-4d91-ae24-bc4df49f8406` | `v20261126133924` |
| 美化部 | `AgentTeam-V7-Beautification-Native-MultiAgent` | `ff3b957a-df25-416b-82a7-b95edafa46d8` | `v20261126131936` |
| 开发部 | `AgentTeam-V7-Development-Native-MultiAgent` | `7c80e5ad-206f-43f2-9f33-eac56f3b570c` | `v20261126132307` |
| 质量部 | `AgentTeam-V7-Quality-Native-MultiAgent` | `89de877b-615e-4be3-ae86-4e1ee901df34` | `v20261126132546` |
| 维护部 | `AgentTeam-V7-Maintenance-Native-MultiAgent` | `dd7ff284-d671-455d-a1ee-2100a57642ea` | `v20261126132708` |

Machine-readable registry: `docs/competition/evidence/agentarts-native-multiagent/manifest.json`.
List screenshot: `docs/competition/evidence/agentarts-native-multiagent/agentarts-5-native-multiagents.png`.
Screenshot SHA-256: `524FA319BC457AAFE2E294A7C099C4D3DCC480B44D93FFD0DE6FB9FE1484F2A0`.

## Topology

The native AgentArts design is:

```text
Commander native multi-agent
├─ Beautification native multi-agent → Beautification Department Fast workflow
├─ Development native multi-agent   → Development Department Fast workflow
├─ Quality native multi-agent       → Quality Department Fast workflow
└─ Maintenance native multi-agent   → Maintenance Department Fast workflow
```

This is three organizational levels: **总指挥 → 部 → 队**. The team level is currently represented inside each department workflow; the twelve submitted AgentStudio single-agent assets are separate identities and are **not** direct children of the native multi-agent apps.

## UI-observed routing context

After persisting the Commander governance prompt and verifying persistence by reopening it, the Commander call-detail UI showed `AgentTeam-V7-Beautification-Department-Fast` as classification option 2 for the test conversation.

- Request: `请调用美化部子智能体，做一次不执行真实测试的施工方案和审查状态联调，返回 execution_status=not_run。`
- Commander UI route context: `AgentTeam-V7-Beautification-Department-Fast`
- Commander screenshot: `docs/competition/evidence/agentarts-native-multiagent/agentarts-commander-routing-detail.png`.
- Commander screenshot SHA-256: `1F00FA3E08AF53933649F3CF0FC7C20745943A4DB22F19D9C88565FA1F462A9C`.
- Initial child follow-up: the workflow requested required inputs `task_packet_json` and `session_id`.
- A later child-side run ended with `流式返回超时` and the platform note `请检查运行时长是否超过最大时长15分钟`.
- Child timeout screenshot: `docs/competition/evidence/agentarts-native-multiagent/agentarts-beautification-child-routing-timeout.png`.
- Child screenshot SHA-256: `019D51153931C9FD3633631BC5E9E60563B81A688780795CF5C912FCEEF4BAC5`.

Evidence level: `ui_observed_not_trace_exported`. The screenshots show the Commander context/classification and a Beautification child timeout, but the UI did not export a trace edge proving the exact invocation. This must not be described as an AgentOps trace or a completed end-to-end team delivery.

## Platform constraints observed

- The workflow node palette has no native single-agent node.
- Native multi-agent child selection supports **workflow** or **multi-agent** children; the submitted single-agent team cards do not appear as direct children.
- Nesting is limited to two levels of native multi-agent composition: Commander → department multi-agent → department workflow.
- The first run using the unmodified controller prompt returned `抱歉，未识别到您的意图，请重新输入`. The Commander prompt was then persisted and verified before the UI routing-context observation.
- The Beautification workflow draft temporarily made `task_packet_json` and `session_id` optional for the routing probe. After the timeout observation, those required flags were restored and the draft was checked again; no new workflow version was submitted for that temporary change.

## Non-negotiable truth boundary

Do not claim any of the following yet:

- all twelve team AgentStudio assets executed as native Agent API calls;
- every team plan/artifact review ran on AgentArts;
- the routed child run completed successfully within the 15-minute stream limit;
- tests were executed by the project workflows;
- production deployment exists;
- an AgentOps trace is archived.

The verified facts are limited to the five versioned native multi-agent apps, the stored three-level topology, a UI-observed Commander → Beautification routing context without an exported trace edge, and the child workflow's timeout/required-input follow-up.
