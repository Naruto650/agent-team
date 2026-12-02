# 2026-12-02 十节点 fail-closed 项目装配运行

> 状态：设计级真实运行成功；版本已提交、未部署；首次平台沙箱失败单独保留。

## 运行结论

AgentArts 工作流资源 `4d4f2317-5485-4d89-8216-4f5cd279ddad` 于
`2026-12-02 12:14:51–12:15:13` 完成一次十节点项目装配运行：

| 项目 | 值 |
|---|---|
| 工作流 | `AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native` |
| Conversation ID | `4c2dc5aa-2d83-41a3-b1bd-e318b839f3ca` |
| Execution ID | `b05c8544-0157-4410-956b-58bb4eb65511` |
| 定义文件 | `project-assembly.json` |
| 定义 SHA-256 | `8f89a957b1193b9f4a7a938ca699a4d90bc6192c24c85d06a7b6ca8f71d84535` |
| 输入 | 四部门 `department_integration_review`，全部 `__GATE_PASS__` |
| 分支 | `gate_token contains __GATE_PASS__` → IF |
| 最终结果 | `__GATE_PASS__` |
| 模型 | `deepseek-v4.1-flash` / `82b924a6-0236-4053-8a5a-3a15d365af6d` |

调用链节点耗时：

| 节点 | 耗时 |
|---|---:|
| 开始 | 2 ms |
| Project_Department_Evidence_Gate | 47 ms |
| Project Department Evidence - PASS | 1 ms |
| Four_Department_Project_Integration | 9.16 s |
| Four_Department_Project_IntegrationReview | 6.93 s |
| Four_Department_Commander_FinalValidation | 6.15 s |
| Project Final Deterministic Gate | 43 ms |
| Project Assembly Result Join | 39 ms |
| 结束 | 2 ms |

最终输出声明：

- `decision=__GATE_PASS__`
- `reviewed_project_integration_stamp_id=PIS-FOUR-DEPT-DEMO-1`
- `validated_departments` 为美化、开发、质量、维护四部
- `topology_validation=passed`
- `runtime_validation=not_run`
- `artifact_validation=not_provided`
- `final_artifact_hash=not_provided`
- `execution_status=not_run`
- `verification_backlog` 20 项、`unresolved_risks` 12 项，均由四部门输入带入

## 首次失败

同一定义修复前于 `2026-12-02 12:13:20` 启动过一次运行，耗时 13 ms，
失败节点为 `Project_Department_Evidence_Gate`，平台错误为：

```text
Access to forbidden attribute is blocked: __name__
```

根因是门禁在处理非法查询时使用了 `type(exc).__name__`，而平台 Code 沙箱禁止
反射访问 `__name__`。修复为固定诊断 `invalid_query` 后重新保存并运行。

该记录是平台沙箱失败，不是业务 `__GATE_INVALID__`、`__GATE_RETRY__` 或
`__GATE_BLOCKED__` 裁决；Conversation API 仍显示该会话为 `running` 且
`failure_count=1`，因此只按平台失败归档。

## 版本与草稿

- 版本名称：`v20261202-fail-closed-project-assembly`
- 版本 ID：`1796185301756`
- 发布时间：`2026-12-02 12:21:41`
- 状态：已发布版本，未勾选“同步部署至实例”
- 发布后草稿恢复：`AgentTeam-V7-Bounded-Department-Development-Stage-Native`
- 恢复后结构：16 节点、15 条边

原先验证记录中的“恢复为 6 节点、5 条边”已被当前实测结果替代；当前开发部
阶段定义以仓库 `department-development.json` 为准。

## 证据

- [成功运行与最终输出](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-success-2026-12-02.png)
- [成功调用链](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-trace-2026-12-02.png)
- [已发布版本历史](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-version-2026-12-02.png)
- [成功运行机器记录](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-run.json)
- [首次平台失败机器记录](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-platform-error-run.json)
- [当前定义校验记录](bounded-stage-execution/four-department-stages/stage-definition-validation-fail-closed-assembly.json)

## 真值边界

本次运行证明十节点定义被平台接收并真实执行，PASS 分支、项目整合、独立审查、
Commander 和最终确定性 Code 门禁均完成，且最终输出只在第二道 Code 门禁后产生。

本次运行不证明真实实现、测试、构建、迁移、部署、运行时无障碍、AgentOps trace
或最终产物哈希。`runtime_validation=not_run`、`final_artifact_hash=not_provided`、
`execution_status=not_run` 保持不变。版本已提交但未部署，不能据此宣称生产可用。
