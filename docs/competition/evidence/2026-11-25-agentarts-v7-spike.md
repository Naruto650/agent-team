# AgentArts V7 Capability Spike Evidence

## Status

`local-built / platform-unverified`

## Repo evidence

- Contract: `docs/competition/agentarts-v7-contract.md`
- DSL builder: `scripts/agentarts-v7/build-spike.mjs`
- Generated DSL: `docs/competition/evidence/agentarts-v7-spike-dsl.json`
- Contract test: `tests/agentarts-v7-contract.test.ts`

## Public console observation

A draft workflow named `AgentTeam-V7-Capability-Spike` was observed in the AgentArts console.

- Workflow ID: `e70d9dd9-c5c7-4448-b6f2-a92345c51100`
- This identifier is a workflow resource ID, not a trace ID.
- Draft creation is not capability verification and is not a successful run.

## Console inspection

Observed in the AgentArts workflow editor on 2026-11-25:

- draft autosaved at `2026-11-25 13:45:39` while the Code node was configured;
- the preset node palette exposed `大模型`, `工作流`, `判断`, `意图识别`, `代码`, `循环`, `插件`, `mcp`, `HTTP请求`, `异常`, `变量赋值`, `变量聚合` and `知识检索`;
- a Code node was added and configured with fixed input `gate_token=__GATE_PASS__` and output `result`;
- Code editor accepted Python `main(args: dict) -> dict` content.

This proves the node types can be surfaced and configured in the editor. It does not prove execution, routing or persistence of variables.

## Unverified capabilities

- [ ] Code node execution
- [ ] Loop behavior and retry cap
- [ ] Variable persistence across nodes
- [ ] Subworkflow invocation
- [ ] MCP/HTTP invocation from the workflow
- [ ] Fixed Branch gate tokens

## Evidence rule

Update this note only after executing the probes in the AgentArts console or invoking the workflow version. Record the version/time, observed output and trace/call-chain identifiers. Do not claim V7 platform validation while any required probe remains unchecked.
