# AgentArts 全链路试运行证据（2026-11-24）

## 结论

- 工作流：`AgentTeam-Governance-Pipeline`
- 工作流 ID：`cfff86d4-0ba2-43f4-83d0-18fa953ea857`
- 发布版本：`v20261124234841`
- 会话 ID：`WF-DEMO-LIVE-20261124`
- 试运行时间：2026-11-24 23:17:41 至 23:29:50（Asia/Shanghai）
- 总耗时：12.15 分钟
- 结果：成功

## 已执行节点

调用链按以下顺序全部成功：

1. 开始（2.00ms）
2. 大模型，需求分析（1.45min）
3. 判断，角色分派（1.00ms）
4. 大模型_1，开发执行（2.61min）
5. 审查_1，队内审查（1.84min）
6. 判断_1（2.00ms）
7. 审查_2，部门审查（3.89min）
8. 判断_2（1.00ms）
9. 审查_3，终审（1.02min）
10. 判断_3（1.00ms）
11. 大模型_2，结果整合（1.34min）
12. 结束（224.00ms）

## 验证点

- 下游 LLM 节点通过显式“引用”接收上游输出，不再把 `{{requirements_json}}` 当作字面量。
- 三个审查节点分别接收到需求、开发产物及必要的上游审查结论。
- 结束节点的 `final_output` 正确引用 `result_integration`。
- 最终结果是一份可解析的交付 JSON，包含项目摘要、交付物和风险。
- 最终结果不再包含字面量 `{{result_integration}}`。
- 当前平台分支运算符的规范 DSL 值为 `contain`；此前导入的 `contains` 会导致“未知的操作符”错误。

## 证据文件

- [运行结果成功截图](2026-11-24-agentarts-full-pipeline-success.png)
- [完整调用链截图](2026-11-24-agentarts-call-chain-success.png)
- [版本提交成功截图](2026-11-24-agentarts-version-submitted.png)
- [最终工作流 DSL](2026-11-24-agentarts-workflow-v20261124234841.jsonl)

## 当前拓扑限制

- 角色分派判断已执行，但 IF/ELSE 仍指向同一个开发节点，尚未在 AgentArts 图中形成四个角色专精 Agent。
- 三轮审查判断已执行，但 IF/ELSE 仍指向同一个后继节点；真实失败返工由本地治理核心实现，AgentArts 图层尚未形成返工回环。
- 这两项是下一阶段冲冠增强项，不影响本次“12 节点主链路真实执行成功”的事实边界。

## 证据边界

本次验证是 AgentArts 控制台的真实试运行，不是本地 fake-runner，也不是生产 API 调用。

AgentArts 观测页明确说明：观测数据仅在生产环境调用后上报。本次控制台试运行没有部署运行时实例，也没有配置用于生产调用的 Model API Key，因此没有生成可在“调用链分析”中查询的生产 trace ID。工作流资源元数据中的 `trace_id` 等于工作流 ID，不能冒充单次调用 trace。

在比赛材料中应表述为：“已完成 AgentArts 控制台 12 节点全链路真实试运行并归档调用链”，不要表述为“已完成生产 trace 查询”。生产部署、API trace 和 Mission Control 真实 trace 展示仍属于后续工作。
- 最终工作流 DSL 为脱敏证据：已移除账号元数据、头像和模型 Logo，不包含 API Key。
