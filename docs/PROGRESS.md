# Agent Team 项目进度

> 本文档记录项目在比赛周期内的真实进度。每次重要开发、联调、材料准备或规则变化后更新，并单独提交保存。

## 基本信息

| 项目 | 内容 |
|---|---|
| 项目名称 | Agent Team |
| 比赛 | 第十一届华为 ICT 大赛 · 创新赛 · 赛题 2 |
| 产品定位 | 基于华为云 AgentArts 的多智能体软件项目治理与可视化指挥平台 |
| 仓库 | https://github.com/Naruto650/agent-team |
| 分支 | `codex/agent-team-operating-model` |
| 记录日期 | 2026-11-24 |
| 记录时实施基线提交 | `7d8197e`（Task 10 提交前） |
| 当前阶段 | 治理模型本地实现完成；AgentArts 工作流修正草稿待补齐分支条件、完整试跑并持久化 trace |
| 总体状态 | 🟡 本地治理闭环和竞赛 Demo 已完成验证；真实 AgentArts 全链路与 trace 尚未验证 |

## 状态标记

- ✅ 已完成并有仓库证据
- 🟡 部分完成
- ⏳ 尚未开始
- 🚫 被外部条件阻塞

## 当前进度总览

| 模块 | 状态 | 说明 |
|---|---|---|
| 比赛规则与执行总纲 | ✅ | 已整合为 `docs/competition/COMPETITION_RULES.md` |
| AgentArts 参赛版策划案 | ✅ | 已将产品主线切换到 AgentArts |
| AgentArts 技术架构 | ✅ | 已定义智能体层、治理层、体验层和证据层 |
| 项目治理核心 | ✅ | TaskPacket、依赖与写入范围、独立审查、返工、三次审查、两次整合与用户验收均已实现并有测试 |
| Mission Control 监控台 | ✅ | 组织树、任务板、质量关卡、AgentArts 证据面板和事件流已用本地工作流数据验证 |
| AgentArts adapter | ✅ | 配置、调用、重试、超时、错误处理和 trace 元数据已实现并有 mock 测试；真实端点调用未验证 |
| CLI AgentArts 接入 | 🟡 | `agentarts check`、`--runner agentarts`、显式质量门和 metrics 已实现；未完成真实端点全链路调用 |
| AgentArts 实际 Agent | 🟡 | 工作流 ID 已存在且草稿已修正输入、角色映射、结果整合和结束节点；分支操作数仍未配置，修正后未试跑或提交版本 |
| AgentArts MCP/Skill | 🟡 | 状态与证据 MCP 服务已本地实现并通过测试；ARM64 镜像未做 smoke，AgentArts 端绑定未完成 |
| AgentArts 真实运行 trace | 🚫 | 未获得可验证 trace ID；修正前试跑只经过开始、需求分析和结束节点 |
| 比赛报名 | ✅ | 已提交脱敏报名证据；报名页已确认，个人联系方式与证件信息不在仓库中保留 |
| 初赛材料 | 🟡 | 规则、架构、路线、运行手册、提交清单和 Demo 方案已完成；PPT、视频和作品材料未完成 |
| 在线可视化 Demo | ⏳ | 中国总决赛阶段必需，当前仅有本地监控台 |
| 多语言 README | ✅ | 英文、简体中文、繁体中文、日语、韩语、西班牙语、法语、德语、葡萄牙语、俄语、阿拉伯语 |
| 仓库整理 | ✅ | 文档分区、历史归档、临时文件外移、证据目录 |
| 完整提交记录 | ✅ | GitHub 历史、开发记录和比赛检查点标签已保存 |

## 已完成工作

### 2026-11-20

- ✅ 建立 pnpm workspace。
- ✅ 完成共享领域模型、ProjectGuard、事件日志和本地事件服务。
- ✅ 完成 Codex 本地适配器和插件骨架。
- ✅ 完成最小只读监控台。
- ✅ 完成第一版工作流引擎、任务交接、三次审查和两次整合。
- ✅ 完成 Agent Team 第一版 MVP。
- ✅ 完成 ZCode CLI runner 和插件安装验证。

### 2026-11-21

- ✅ 将监控台升级为 Mission Control 战情界面。
- ✅ 完成组织树、任务板、任务详情、质量关卡和实时事件流。
- ✅ 将主策划案切换到 AgentArts 参赛版。
- ✅ 建立比赛规则、架构、路线、材料清单和评测文档。
- ✅ 新增 `packages/agentarts-adapter`。
- ✅ 支持 AgentArts endpoint 配置、API Key 环境变量、超时、HTTP 错误和响应归一化。
- ✅ 将 AgentArts `agentId`、`runtimeId`、`traceId`、模型和 token 信息写入交接记录。
- ✅ 新增 `agentarts.run.completed` 事件。
- ✅ CLI 新增 `agentarts check` 和 `--runner agentarts`。
- ✅ 整合比赛规则唯一总纲。
- ✅ 增加多语言 README。
- ✅ 建立开发与提交记录。
- ✅ 推送远程并创建比赛检查点标签。

### 2026-11-22

- ✅ 整理项目目录，将临时文件移出仓库。
- ✅ 将历史 Codex/ZCode 文档归档到 `docs/legacy/`。
- ✅ 新增 `docs/README.md` 文档总索引。
- ✅ 新增比赛证据目录 `docs/competition/evidence/`。
- ✅ 保存桌面端和移动端 Mission Control 证据截图。
- ✅ 完成当前项目进度记录。


### 2026-11-23

- ✅ AgentArts 公测资格开通（账号 hw061537996，区域 西南-贵阳一）。
- ✅ 在 AgentArts 控制台创建任务型工作流 `AgentTeam-Governance-Pipeline`（id: `cfff86d4-0ba2-43f4-83d0-18fa953ea857`）。
- ✅ 需求分析大模型节点系统提示词配置完成：输出结构化任务清单 JSON（含 project_name 与 tasks，type 字段支持 design/frontend/backend/test）。
- ✅ 输出参数重命名：`raw_output` → `requirements_json`。
- ✅ 完整治理工作流节点骨架搭建完成，节点清单：
  - 开始（query 输入）
  - 大模型：需求分析（`requirements_json` 输出）
  - 判断：角色分派（IF/ELSE 骨架）
  - 大模型_1：开发执行
  - 判断_1：第一轮质量审查（IF/ELSE 骨架）
  - 判断_2：第二轮质量审查（IF/ELSE 骨架）
  - 判断_3：第三轮质量审查（IF/ELSE 骨架）
  - 大模型_2：结果整合
  - 结束（result 输出）
- ✅ 完成工作流节点骨架和连线配置，目标主拓扑为：开始 → 需求分析 → 角色分派 → 开发执行 → 三轮质量审查 → 结果整合 → 结束；后续试跑证实当时实际执行仍经过直接旁路。
- ✅ 补齐开发执行节点提示词：按 `requirements_json` 的 project_name/tasks 输出结构化开发结果 JSON。
- ✅ 补齐结果整合节点提示词：汇总需求分析、开发执行与三轮审查上下文，输出最终交付说明 JSON。
- ✅ 补齐结束节点 result/raw_output 引用，消除试运行前校验错误。
- ✅ 完成 AgentArts 控制台试运行：校园二手书交易平台最小 MVP 查询成功返回结构化任务清单 JSON，耗时 50.67s。
- ✅ 结束节点新增 `final_output` 引用参数，指定回复模板切换为 `{{result}} {{final_output}}`。
- ✅ 提交 AgentArts 工作流版本 `v20261123125641`，版本描述记录主拓扑连线、提示词与结束节点引用补齐。
- 🟡 遗留项：角色分派与三轮质量审查的 IF 条件尚未配置；`final_output` 当前仍引用需求分析输出，待切换为结果整合输出。

### 2026-11-24

- ✅ 用户确认已完成华为 ICT 大赛报名。
- ✅ 归档脱敏报名证据：`docs/competition/evidence/2026-11-24-registration-confirmation-redacted.png`。
- ✅ 完成 operating model 设计，设计提交：`e535c2c`（`docs: define agent team operating model`）。
- ✅ 完成实施计划：`docs/superpowers/plans/2026-11-24-agent-team-operating-model.md`。
- ✅ 完成实施计划 Tasks 1、2、3、4、5、6、7、7A、8、9；Task 10 完成运行手册、记录与最终本地验证。
- ✅ AgentArts 工作流存在，工作流 ID 为 `cfff86d4-0ba2-43f4-83d0-18fa953ea857`。
- ✅ 草稿开始节点已新增 `task_packet_json` 和 `session_id` 输入，`query` 继续作为用户需求文本。
- ✅ 需求分析提示词已加入 `primary_task_type`、任务验收标准和角色映射要求。
- ✅ 结果整合输出已从 `raw_output` 重命名为 `result_integration`。
- ✅ 结束节点 `final_output` 类型已改为 input，表达式为 `{{result_integration}}`。
- 🟡 修正前控制台试跑耗时 1.34 分钟并返回结构化需求，但执行路径仅为开始 -> 大模型 -> 结束；`final_output` 追加了字面量 `{{result_integration}}`，不能作为完整治理链路证据。
- ✅ 已移除直接的大模型 -> 结束旁路；控制台当前可视拓扑为开始 -> 大模型 -> 判断_3 -> 大模型_1 -> 判断_1 -> 判断_2 -> 判断_3 -> 大模型_2 -> 结束，IF 与 ELSE 路径连接到相同的后继节点。
- 🚫 所有分支节点的条件操作数选择器仍为禁用/空状态，控制台校验出现“输入引用不存在”和分支未连接警告。
- 🚫 修正后的完整工作流尚未重新试跑，也未提交为新版本；本次未捕获 trace ID。
- 🚫 当前机器没有 Docker，ARM64 MCP 镜像 smoke 仍未验证。
- ✅ 新增 `docs/competition/agentarts-demo-runbook.md`，并补充提交清单、文档索引和竞赛指标/证据检查项。

## 当前验证结果

| 检查项 | 结果 |
|---|---|
| `pnpm test` | ✅ 31 个测试文件，134 个测试通过（2026-11-24） |
| `pnpm typecheck` | ✅ 通过 |
| `pnpm build` | ✅ 通过 |
| `pnpm demo:competition` | ✅ 退出码 `0`，最后输出 `done`；仅证明确定性回归 Demo，不证明 AgentArts 实跑 |
| Mission Control `/health` | ✅ 返回 `{"status":"ok"}` |
| Mission Control 页面 | ✅ 使用本地 Demo 工作流验证组织树、任务板、质量关卡、AgentArts 证据面板和事件时间线；该次数据为 3 个任务、4 次审查、3 次整合、0 条 Trace |
| AgentArts 完整工作流 | 🚫 修正后的完整拓扑未重新试跑；分支条件操作数仍为空 |
| AgentArts trace | 🚫 未获得 trace ID，也未通过 `session_id` 查询验证 |
| ARM64 MCP 镜像 smoke | 🚫 当前机器无 Docker，未验证 |
| 远程分支 | 未推送；当前实施位于本地 `codex/agent-team-operating-model` 分支 |

## 当前未完成项与阻塞

### 1. AgentArts 分支条件和版本

状态：🚫 未完成

待完成：

- 为角色分派、三次质量审查的所有 IF/ELSE 分支配置有效操作数。
- 消除“输入引用不存在”和分支未连接校验警告。
- 重新检查开始、需求分析、开发执行、三轮审查、结果整合和结束节点的引用。
- 完整试跑成功后提交新的工作流版本，并保存版本说明和配置截图。

### 2. 真实 AgentArts 调用与 trace

状态：🚫 未完成

待完成：

- 将 `agentarts.json` 指向已部署的修正版工作流 endpoint。
- 在 PowerShell 会话设置 `AGENTARTS_API_KEY`，不得写入仓库、日志或截图。
- 使用 `--runner agentarts` 运行完整治理链路。
- 从交接记录获取 trace ID，并通过 `session_id` 查询 trace。
- 确认 Mission Control 显示 trace 和 changed files，再归档版本、trace 和截图。

修正前的 1.34 分钟试跑只经过开始、需求分析和结束节点，不能替代以上验收。

### 3. MCP 镜像和 AgentArts 绑定

状态：🚫 未完成

本地状态与证据 MCP 服务已实现并通过测试；当前机器没有 Docker，ARM64 镜像 smoke 尚未执行，AgentArts 端 MCP 绑定也尚未完成。

## 下一步计划

### 2026-11-25 至 2026-11-27

- [ ] 修复 AgentArts 分支条件操作数并保存全链路工作流版本。
- [ ] 完成真实 `--runner agentarts` 全链路调用和 `session_id` trace 查询。
- [ ] 归档工作流版本、trace ID、配置截图和 Dashboard 证据。
- [ ] 在具备 Docker 的环境执行 ARM64 MCP 镜像 smoke 并记录结果。

### 2026-11-28 至 2026-11-30

- [ ] 用真实运行结果更新提交清单和竞赛指标证据。
- [ ] 准备 3—5 分钟 Demo 脚本和备用录屏。
- [ ] 完成作品信息收集表和 Agent 设计方案。
- [ ] 锁定初赛提交范围和截止时间。

### 2026-12

- [ ] 完成初赛 MVP。
- [ ] 完成演示视频。
- [ ] 完成量化效果数据和单 Agent 对比。
- [ ] 提交初赛材料。
