# AgentArts 多 Agent V6 真实试运行证据

- 日期：2026-11-25
- 工作流：`AgentTeam-Multi-Agent-Orchestration`
- 提交版本：`v20261125030544`
- 会话：`WF-MULTI-V6-20261125`
- 运行区间：2026-11-25 02:43:57 至 03:01:49
- 总耗时：17.87 分钟
- 结论：成功

## 拓扑

```text
开始
  → 大模型（需求分析）
  → 并行扇出：
      设计Agent
      前端Agent
      后端Agent
  → 部门整合Agent
  → 测试Agent
  → 审查_1_队内自检
  → 判断_1
      PASS → 审查_2
      FAIL → 返工_1 → 审查_2
  → 判断_2
      PASS → 审查_3
      FAIL → 返工_2 → 审查_3
  → 判断_3
      PASS → 项目整合Agent
      FAIL → 返工_3 → 项目整合Agent
  → 结束
```

## 关键结果

| 节点 | 耗时 | 结果 |
|---|---:|---|
| 开始 | 4.00 ms | 成功 |
| 大模型 | 1.60 min | 成功 |
| 设计Agent | 7.88 min | 成功 |
| 前端Agent | 7.88 min | 成功 |
| 后端Agent | 7.88 min | 成功 |
| 部门整合Agent | 4.64 min | 成功 |
| 测试Agent | 41.40 s | 成功 |
| 审查_1_队内自检 | 11.43 s | `DECISION:PASS` |
| 判断_1_队内审查 | 1.00 ms | PASS 分支 |
| 审查_2_部门审查 | 5.89 s | `DECISION:PASS` |
| 判断_2_部门审查 | 2.00 ms | PASS 分支 |
| 审查_3_总指挥终审 | 4.46 s | `DECISION:PASS` |

设计、前端、后端三个节点的耗时均为 7.88 分钟，证明它们是由需求分析节点同时扇出的真实并行执行，而不是串行节点伪装。

最终项目整合输出完整交付 JSON。测试包包含 4 个测试文件、18 条用例和验收矩阵，但明确标注 `execution_status=not_run`，没有把测试计划冒充为已执行测试。

## 证据

- [成功运行与最终输出](2026-11-25-agentarts-multi-agent-v6-success.png)
- [完整调用链](2026-11-25-agentarts-multi-agent-v6-call-chain.png)
- [已提交版本](2026-11-25-agentarts-multi-agent-v6-version-submitted.png)
- [最终工作流 DSL](2026-11-25-agentarts-multi-agent-v6-workflow.jsonl)
- [运行摘要 JSON](2026-11-25-agentarts-multi-agent-v6-run.json)

稳定回退基线仍为 `v20261124234841`，本次新版本没有覆盖或删除该基线。

## 当前边界

- 设计、前端、后端是真实并行；测试依赖部门整合结果，因此是开发并行后的串行验证。
- 三次审查通过时直接进入下一轮或最终整合；失败路径在图中连接到独立返工节点。
- 返工节点目前不会自动回环到原始责任 Agent，也没有自动重试次数上限。
- 本次是 AgentArts 控制台试运行，不是生产 API 调用，因此没有生产 trace ID。
- ARM64 MCP 镜像 smoke 与生产运行时部署仍未完成。
