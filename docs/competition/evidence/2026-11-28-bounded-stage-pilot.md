# AgentArts Bounded-Stage Pilot — 2026-11-28

## Status

`six-node bounded-stage console pilot success / version submitted / not deployed / production trace pending`

> Historical milestone. The later [2026-12-01 project-stage pilot](2026-12-01-stage4-project-assembly.md) adds the fourth project-assembly/final-validation stage in an eleven-node single-team run.

## Workflow

| Field | Value |
|---|---|
| Workflow | `AgentTeam-V7-Bounded-Stage-Pilot-Native` |
| Resource ID | `4d4f2317-5485-4d89-8216-4f5cd279ddad` |
| Submitted version | `v20261128232207` |
| Type | Task workflow |
| Deployment | Not deployed |

The six LLM nodes are role-scoped governance nodes connected through real upstream `raw_output` references. They are not direct invocations of the twelve AgentStudio single-agent assets.

## Run

- Query: 为一个登录页制定视觉规范。必须顺次完成计划、计划审查、执行、成品审查、部门整合和整合审查。不得声称测试或部署已执行，所有结果标记 `execution_status=not_run`。
- Platform result: `成功`
- Start: `2026-11-28 23:16:18 +08:00`
- End: `2026-11-28 23:20:23 +08:00`
- UI duration: `4.08min`
- Recorded duration: `245s`

| Order | Node | Role | Duration | Result |
|---|---|---|---|---|
| 1 | 大模型_2 | Team plan | `26.88s` | success |
| 2 | 大模型_3 | Independent plan review | `29.67s` | success |
| 3 | 大模型_1 | Team execute | `1.07min` | success |
| 4 | 大模型_4 | Independent artifact review | `31.86s` | success |
| 5 | 大模型 | Department integration | `1.14min` | success |
| 6 | 大模型_5 | Independent integration review | `23.80s` | success |
| 7 | 结束 | End | `28.00ms` | success |

This demonstrates the first three stage families in the bounded-stage protocol. The fourth `project_assembly_final_validation` stage was not part of this pilot.

## Final output

```json
{
  "stage": "department_integration_review",
  "decision": "__GATE_PASS__",
  "reviewer_id": "review.beautification.integration",
  "integration_stamp_id": "IS-DEMO-1",
  "criteria_all_passed": true,
  "execution_status": "not_run"
}
```

The final output also records acknowledged risks `tests_not_executed` and `deploy_not_executed`; it does not claim that tests or deployment happened.

## Evidence

- [Machine-readable run record](bounded-stage-execution/pilot-run.json)
- [Successful run and final output](bounded-stage-execution/agentarts-bounded-stage-pilot-success.png)
- [Result panel](bounded-stage-execution/agentarts-bounded-stage-pilot-result.png)
- [Call chain and timings](bounded-stage-execution/agentarts-bounded-stage-pilot-call-chain.png)
- [Submitted version](bounded-stage-execution/agentarts-bounded-stage-pilot-version-submitted.png)
- [Bounded-stage manifest](bounded-stage-execution/manifest.json)

All screenshots have the cloud account identifier redacted.

## Truth boundary

This is a real AgentArts console test run. It proves that one six-node single-team governance chain can complete within the 15-minute platform limit and reach a machine-readable PASS output.

It does **not** prove:

- a complete four-department delivery;
- the fourth project-assembly/final-validation stage in this six-node run (covered by the later 2026-12-01 eleven-node pilot);
- direct Agent API invocation of the twelve AgentStudio assets;
- real test execution;
- production deployment;
- an AgentOps trace.
