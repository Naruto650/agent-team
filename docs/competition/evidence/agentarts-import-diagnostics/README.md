# AgentArts Import Diagnostics — 2026-11-26

This folder preserves control artifacts from a platform-import failure investigation. They are diagnostics, not successful runtime evidence.

## Observed boundary

AgentArts accepted each JSONL for UI-side parsing and displayed the workflow as `新增资源`, but the second (actual import) action returned:

- `1个workflow导入失败`
- reason dialog: `服务内部错误。`

This happened for all of the following:

| Control | Nodes | Purpose | Result |
|---|---:|---|---|
| `AgentTeam-V7-Code-Node-Control.jsonl` | 3 | Start → Code → End | failed |
| `AgentTeam-V7-Team-Review-Pilot-Compact-Native.jsonl` | 17 | LLM-only bounded team dual review | failed |
| `AgentTeam-V7-Import-Health-Native.jsonl` | 10 | renamed copy of an already-proven Team workflow | failed |
| `AgentTeam-V7-Team-Review-Pilot-LLM-Native.jsonl` | 24 | full LLM-only review pilot | failed |

Because a three-node Code control and a renamed known-good workflow both failed, the result does not establish that the project DSLs are invalid. It establishes that **new workflow import was unavailable during this window**.

## Retained files

- `AgentTeam-V7-Code-Node-Control.jsonl` — minimal Code-node import control.
- `AgentTeam-V7-Import-Health-Native.jsonl` — renamed known-good workflow control.
- `AgentTeam-V7-Team-Review-Pilot-Compact-Native.jsonl` — 17-node LLM-only bounded review attempt.
- `AgentTeam-V7-Team-Review-Pilot-LLM-Native.jsonl` — 24-node LLM-only bounded review attempt.
- `team-review-pilot-llm-manifest.json` — metadata and truth boundary for the LLM-only pilot.

## Truth boundary

- None of these controls is proof of a successful platform import or run.
- The local hardened Code-gated pilot remains the authoritative signed-stamp contract.
- The platform LLM-only pilot, if imported later, would carry advisory review marks explicitly marked `simulated_not_cryptographic`, not signed V7 stamps.
- Do not replace this boundary with screenshots, a resource ID, or a local simulation.
