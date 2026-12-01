# 四部门分阶段试点：阻断路径证据

## 结论

2026-12-01，`AgentTeam-V7-Bounded-Four-Department-Pilot-Native` 在 AgentArts 控制台真实执行四部门分阶段链路：

- 62 节点、70 条边、59 个 LLM 角色节点、1 个确定性 Code 节点；
- 美化、开发、质量、维护四部均执行了三队阶段链、部门整合和独立整合审查；
- 平台运行状态显示“成功”，但业务门禁最终输出 `__GATE_BLOCKED__`，不是成功交付；
- 运行时间 `13:43:06–14:05:01`，平台显示 `21.91min`；
- Code 门禁 `Project_Department_Evidence_Gate` 返回 `__GATE_INVALID__`，诊断为四个部门输入都是非法 JSON；
- 总指挥没有伪造交付，最终 `validated_departments=[]`，并列出四个部门证据缺失。

## 门禁结果

| 部门 | 部门审查结论 | Code 门禁观察 |
|---|---|---|
| 美化 | `__GATE_PASS__` | JSON 语法损坏，解析失败 |
| 开发 | `__GATE_RETRY__` | Markdown 代码围栏包裹 JSON；前端交付物截断 |
| 质量 | `__GATE_RETRY__` | Markdown 代码围栏包裹 JSON；优化成品截断 |
| 维护 | `__GATE_RETRY__` | Markdown 代码围栏包裹 JSON；迭代成品为 null |

这次结果证明门禁的方向正确：即使平台把节点都执行完，不合格证据也没有被提升为 PASS。

## 根因与修复方向

1. 部门审查输出混入 Markdown 代码围栏或语法损坏；Code 门禁将只剥离纯展示围栏，但仍严格解析 JSON，不修复非法字段。
2. 多队成品超过 `1400` token 被截断；已将执行节点预算提高到 `3000`，并强化“不得省略、不得截断”的输出约束。
3. 美化部审查提示词未被完全统一，缺少 `department_id` 等字段；已改为与其他部门相同的严格审查契约。
4. 修复后再次运行加强版单体图时，平台在 `15.10min` 返回“系统异常，运行终止”；美化部完成、开发部部分完成，质量和维护部未开始。该次结果单独归档为平台终止，不按 blocked 或 PASS 处理。
5. 已据此拆分为四个 16 节点部门阶段流和一个 6 节点项目装配流；下一步按部门分次运行并归档输出，不再重试单体 62 节点长链路。

## 证据文件

- [机器可读阻断运行记录](bounded-stage-execution/four-department-stage-blocked-run.json)
- [调用链截图](bounded-stage-execution/agentarts-four-department-call-chain.png)
- [四部门拓扑截图](bounded-stage-execution/agentarts-four-department-topology.png)
- [最终阻断输出截图](bounded-stage-execution/agentarts-four-department-blocked-final.png)
- [平台终止运行记录](bounded-stage-execution/four-department-platform-abort-run.json)
- [平台终止截图](bounded-stage-execution/agentarts-four-department-timeout.png)

控制台试运行不是生产 trace；所有证据保持 `execution_status=not_run`，未部署。
