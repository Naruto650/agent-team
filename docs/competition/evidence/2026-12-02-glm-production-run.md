# 2026-12-02 GLM 生产调用与 trace

> 状态：真实生产调用成功并生成 trace；业务结论为 `__GATE_RETRY__`，不是 PASS。

## 调用结论

使用 IAM AK/SK 的 `V11-HMAC-SHA256` 签名调用现有运行时：

| 项目 | 值 |
|---|---|
| Endpoint | `https://defaultgw-my4gcnzxgf.cn-southwest-2.huaweicloud-agentarts.com/runtimes/agent-arts-a8f948b2c4f34d2db99eb4a04f671f90/invocations` |
| Session ID | `at-proj-assembly-iam-prod-20261202-13` |
| Execution ID | `1cac7cc2-779c-4d1d-bd6e-f88d4c1b003b` |
| Trace ID | `261ae3494df061a03b9eb2bb6932d91c` |
| 工作流 | `AgentTeam-V7-Bounded-Stage-Pilot-Native` |
| 工作流资源 ID | `4d4f2317-5485-4d89-8216-4f5cd279ddad` |
| HTTP 状态 | 200 |
| 响应大小 | 55,037 bytes |
| 执行时间 | 2026-12-02 16:19:54–16:25:50 +08:00（约 355 秒） |
| Trace 状态 | `STATUS_CODE_OK` |
| LLM span 数 | 9 |
| 模型服务 ID | `bce90276-6fb5-43f7-ab7c-4571c654d093`（`glm-5.3-flash`） |

## 业务结果

最终输出为开发部 `department_integration_review`：

- `decision=__GATE_RETRY__`
- `criteria_all_passed=false`
- `execution_status=not_run`
- 原因：三队计划审查均为 `__GATE_RETRY__`，无合法集成输入；前端交付物为空、数据库零签发、后端存在 high 缺口；跨队印章引用不闭合。

这是 fail-closed 的正确结果，不是流程失败。生产链路、模型调用、最终门禁和 trace 均真实执行。

## 证据

- [生产运行摘要](bounded-stage-execution/four-department-stages/runs/glm-production-run-2026-12-02.json)
- [完整 SSE 响应](bounded-stage-execution/four-department-stages/runs/glm-production-run-2026-12-02.sse.txt)
- [生产 trace 摘要](bounded-stage-execution/glm-production-trace-2026-12-02.json)

## 真值边界

- ✅ 生产调用真实成功，trace ID 可查询。
- ✅ 9 个 LLM span 均使用 GLM 模型服务。
- ✅ 工作流完成并返回确定性 `__GATE_RETRY__`。
- 🚫 不是 PASS，没有完成真实测试、部署或最终产物验证。
- 🚫 本次运行的是开发部 bounded-stage 工作流，还不是四部门项目装配的最终 PASS。
