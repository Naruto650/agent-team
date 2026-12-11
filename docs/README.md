# 护廷十三队文档索引

> **这份文档是干什么的：** 它是整个仓库的“文档地图”。你不需要记住每份 Markdown
> 的用途，先看这里的表，再点进对应文件即可。
>
> 当前状态：2026-12-02。P0-1 本地真实产物验收、P0-2 生产 Trace 面板、
> P0-3 指标/单 Agent 基线、P0-4 Agent 设计方案已完成；生产侧 acceptance 重跑和
> P0-5～P0-8 仍未完成。

## 1. 先读这几份

如果你只想快速知道“项目是什么、现在做到哪、下一步做什么”，按顺序读：

| 文档 | 用途 | 什么时候看 |
|---|---|---|
| [根 README](../README.md) | 项目入口、组织模型、当前状态、快速开始 | 第一次了解项目 |
| [主策划案 v2.0](策划案.md) | 产品定位、组织模型、工作流、审查/整合/印章的唯一执行基线 | 做产品、写材料、答辩前 |
| [比赛规则总纲](competition/COMPETITION_RULES.md) | 赛题、评分、材料、合规和证据要求 | 做任何比赛承诺前 |
| [P0/P1/P2 计划](competition/remaining-work.md) | 剩余工作、优先级、工期、当前进度和下一步 | 每次开工前 |
| [项目进度](PROGRESS.md) | 按日期记录的真实进度和验证结果 | 想知道“现在到哪了” |
| [参赛材料清单](competition/submission-checklist.md) | 初赛/决赛要交什么、哪些已完成 | 准备提交材料时 |

## 2. 当前比赛文档

| 文档 | 用途 |
|---|---|
| [competition/README.md](competition/README.md) | 比赛工作区总入口、当前决策、证据矩阵 |
| [agent-design.md](competition/agent-design.md) | 初赛提交用的 Agent 设计方案：场景、组织、编排、模型/资产、审查印章、真值边界 |
| [agentarts-architecture.md](competition/agentarts-architecture.md) | AgentArts 技术架构、主工作流/子工作流、运行时和当前实现边界 |
| [bounded-stage-execution.md](competition/bounded-stage-execution.md) | 15 分钟平台限制下的四阶段执行协议和阶段 token |
| [agentarts-v7-runbook.md](competition/agentarts-v7-runbook.md) | 当前 V7 操作手册：前置条件、运行步骤、证据要求 |
| [agentarts-v7-contract.md](competition/agentarts-v7-contract.md) | V7 工作流与 AgentArts 的交换契约，不是运行证据 |
| [agentarts-department-skills.md](competition/agentarts-department-skills.md) | 部门/角色 Skill 的设计、构建和导入说明 |
| [agentarts-mcp.md](competition/agentarts-mcp.md) | 状态/证据 MCP 服务的接口、部署和当前边界 |
| [metrics.md](competition/metrics.md) | 比赛量化指标：生产 trace、审查覆盖、印章、token A/B、单 Agent 基线 |
| [roadmap.md](competition/roadmap.md) | 阶段路线和当前阶段目标 |
| [demo-and-evaluation.md](competition/demo-and-evaluation.md) | 3–5 分钟 Demo 脚本、指标和对比方案 |
| [submission-checklist.md](competition/submission-checklist.md) | 报名、初赛、决赛材料清单和自检项 |
| [development-record.md](competition/development-record.md) | 由 Git 历史生成的开发与提交记录（含手工历史区块） |
| [construction-record.md](competition/construction-record.md) | 施工记录：时间线、关键决策、验证基线和真值边界 |
| [2026-12-02-team-agent-token-economy.md](competition/2026-12-02-team-agent-token-economy.md) | 单轮 Token 经济 A/B 与 12 个 Team Agent 推广记录 |

## 3. 证据说明（competition/evidence）

证据目录的入口是 [evidence/README.md](competition/evidence/README.md)。这里的
Markdown 是“证据说明”，不是产品设计文档；每份都对应一组真实运行、截图或 JSON。

| 文档 | 说明 |
|---|---|
| [2026-11-24-registration-confirmation.md](competition/evidence/2026-11-24-registration-confirmation.md) | 脱敏报名确认 |
| [2026-11-24-agentarts-full-run.md](competition/evidence/2026-11-24-agentarts-full-run.md) | 12 节点稳定基线的控制台全链路运行 |
| [2026-11-25-agentarts-multi-agent-v6.md](competition/evidence/2026-11-25-agentarts-multi-agent-v6.md) | 18 节点扁平并行 V6 原型 |
| [2026-11-25-agentarts-v7-spike.md](competition/evidence/2026-11-25-agentarts-v7-spike.md) | V7 能力探针与平台边界 |
| [2026-11-25-agentarts-v7-runtime.md](competition/evidence/2026-11-25-agentarts-v7-runtime.md) | Hardened Master 四部门拓扑运行和 AgentStudio 资产 |
| [2026-11-26-agentarts-import-boundary.md](competition/evidence/2026-11-26-agentarts-import-boundary.md) | 工作流导入被平台内部错误阻断的证据 |
| [2026-11-26-agentarts-native-multiagent.md](competition/evidence/2026-11-26-agentarts-native-multiagent.md) | 6 个原生多智能体应用和三级路由探针 |
| [2026-11-28-bounded-stage-pilot.md](competition/evidence/2026-11-28-bounded-stage-pilot.md) | 六节点 bounded-stage 试点 |
| [2026-12-01-beautification-three-team-stage.md](competition/evidence/2026-12-01-beautification-three-team-stage.md) | 美化部 UI/UX/视觉三队试点 |
| [2026-12-01-four-department-blocked-pilot.md](competition/evidence/2026-12-01-four-department-blocked-pilot.md) | 四部门阻断试点和 fail-closed 证据 |
| [2026-12-01-stage4-project-assembly.md](competition/evidence/2026-12-01-stage4-project-assembly.md) | 十一节点单队四阶段项目装配试点 |
| [2026-12-02-artifact-acceptance.md](competition/evidence/2026-12-02-artifact-acceptance.md) | P0-1 本地真实产物验收和最终门禁回放 |
| [2026-12-02-single-agent-baseline.md](competition/evidence/2026-12-02-single-agent-baseline.md) | P0-3 单 Agent 基线与 `fail_self_review` 发现 |
| [2026-12-02-glm-production-run.md](competition/evidence/2026-12-02-glm-production-run.md) | GLM 生产运行（`__GATE_RETRY__`） |
| [2026-12-02-project-assembly-fail-closed.md](competition/evidence/2026-12-02-project-assembly-fail-closed.md) | 十节点 fail-closed 项目装配设计级运行 |
| [2026-12-02-project-assembly-runtime-deployment.md](competition/evidence/2026-12-02-project-assembly-runtime-deployment.md) | 运行时部署和 IAM 认证记录 |
| [2026-12-02-project-assembly-production-pass.md](competition/evidence/2026-12-02-project-assembly-production-pass.md) | 十节点生产 PASS 和真实 trace |
| [evidence/README.md](competition/evidence/README.md) | 全部证据的索引、证据政策和当前 P0 证据 |
| [evidence/agentarts-import-diagnostics/README.md](competition/evidence/agentarts-import-diagnostics/README.md) | 导入失败诊断截图和重试记录 |
| `evidence/agentarts-runs/*/final-output.md` | 各次平台运行的最终输出快照（原始运行附件） |

## 4. 协议与配置

| 文档 | 用途 |
|---|---|
| [protocol/workflow.md](protocol/workflow.md) | 工作流状态机、任务包、审查和整合语义 |
| [protocol/events.md](protocol/events.md) | 事件日志和状态变更协议 |
| [protocol/security.md](protocol/security.md) | 安全边界、密钥和权限规则 |
| [protocol/agentarts.md](protocol/agentarts.md) | AgentArts 调用、配置和证据协议 |
| [agentarts/config.example.json](agentarts/config.example.json) | AgentArts 配置模板（不是密钥） |

## 5. 多语言 README

英文主入口是 [根 README](../README.md)。语言索引和翻译规则见
[readme/README.md](readme/README.md)。

- [简体中文](readme/README.zh-CN.md)
- [繁體中文](readme/README.zh-TW.md)
- [日本語](readme/README.ja.md)
- [한국어](readme/README.ko.md)
- [Español](readme/README.es.md)
- [Français](readme/README.fr.md)
- [Deutsch](readme/README.de.md)
- [Português (Brasil)](readme/README.pt-BR.md)
- [Русский](readme/README.ru.md)
- [العربية](readme/README.ar.md)

## 6. 历史记录（不要当作当前基线）

| 文档 | 说明 |
|---|---|
| [legacy/README.md](legacy/README.md) | 历史开发记录总索引 |
| [legacy/策划案-v0.1.md](legacy/策划案-v0.1.md) | 旧版本地验证阶段策划案 |
| [legacy/phase-0-report.md](legacy/phase-0-report.md) | 阶段 0 报告 |
| [legacy/mvp-acceptance.md](legacy/mvp-acceptance.md) | 旧 MVP 验收记录 |
| [legacy/zcode-acceptance.md](legacy/zcode-acceptance.md) | ZCode runner 历史验收记录 |
| [competition/agentarts-demo-runbook.md](competition/agentarts-demo-runbook.md) | 稳定基线/V6 历史操作手册 |
| [competition/agentarts-workflow-contract.md](competition/agentarts-workflow-contract.md) | 旧 12 节点工作流契约 |
| [superpowers/plans/2026-11-25-agent-team-v7-governance-core.md](superpowers/plans/2026-11-25-agent-team-v7-governance-core.md) | 旧实施计划存档 |

## 7. 根目录的说明文件

| 文件 | 用途 |
|---|---|
| [AGENTS.md](../AGENTS.md) | 给 Codex/Agent 的项目记忆读取规则，不是比赛材料 |
| [DESIGN.md](../DESIGN.md) | 仓库的界面/设计说明（若存在） |
| [agent-team-project-vision.md](agent-team-project-vision.md) | 早期愿景稿，保留作设计来源；当前以主策划案为准 |

## 8. Agent 技能说明

以下 `SKILL.md` 是给 Agent 的技能指令，不是人类阅读的比赛文档：

- [packages/codex-plugin/skills/agent-team/SKILL.md](../packages/codex-plugin/skills/agent-team/SKILL.md)
- [packages/codex-plugin/skills/agent-team/reference.md](../packages/codex-plugin/skills/agent-team/reference.md)
- `skills/agentarts-v7/departments/*/SKILL.md`
- `skills/agentarts-v7/roles/*/SKILL.md`

## 9. 维护规则

- 新增 Markdown 时，必须在上面的表里加一行“它是干什么的”。
- 当前状态、测试数字、trace ID、artifact hash 只能以 `PROGRESS.md` 和 `competition/evidence/` 为准。
- 历史记录保留在 `legacy/` 或明确标注 `historical` 的文件中，不要混入当前基线。
- 真值边界优先于叙事：设计级 PASS 不写成生产验收，单 Agent 3/3 过门禁不写成治理 PASS。
