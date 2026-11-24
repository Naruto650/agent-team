# Agent Team 项目进度

> 本文档记录项目在比赛周期内的真实进度。每次重要开发、联调、材料准备或规则变化后更新，并单独提交保存。

## 基本信息

| 项目 | 内容 |
|---|---|
| 项目名称 | Agent Team |
| 比赛 | 第十一届华为 ICT 大赛 · 创新赛 · 赛题 2 |
| 产品定位 | 基于华为云 AgentArts 的多智能体软件项目治理与可视化指挥平台 |
| 仓库 | https://github.com/Naruto650/agent-team |
| 分支 | `main` |
| 记录日期 | 2026-11-24 |
| 记录时基线提交 | `e961b1f` |
| 当前阶段 | 比赛报名已由用户确认完成；AgentArts 工作流雏形已提交，待真实联调 |
| 总体状态 | 🟡 报名已确认；本地闭环与 AgentArts 工作流雏形已具备，待发布 endpoint 并完成真实联调 |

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
| 项目治理核心 | ✅ | 状态机、任务、交接、三次审查、两次整合 |
| Mission Control 监控台 | 🟡 | 已具备组织树、任务板、质量关卡和事件流；AgentArts 证据面板待补 |
| AgentArts adapter | 🟡 | 配置、调用、超时、错误处理和 trace 元数据已实现并有 mock 测试 |
| CLI AgentArts 接入 | 🟡 | 已有 `agentarts check` 和 `--runner agentarts`，未连接真实端点 |
| AgentArts 实际 Agent | 🟡 | 工作流雏形已连线并试运行通过；角色分派/质量审查条件与最终输出引用待完善 |
| AgentArts MCP/Skill | ⏳ | 接口和职责已规划，尚未在 AgentArts 创建 |
| AgentArts 真实运行 trace | 🟡 | 控制台试运行 trace 已获得；API endpoint 尚未发布 |
| 比赛报名 | ✅ | 已提交脱敏报名证据；报名页已确认，个人联系方式与证件信息不在仓库中保留 |
| 初赛材料 | 🟡 | 规则、架构、路线和 Demo 方案已完成；PPT、视频和作品材料未完成 |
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
- ✅ 在 AgentArts 控制台创建任务型工作流 \AgentTeam-Governance-Pipeline\（id: \cfff86d4-0ba2-43f4-83d0-18fa953ea857\）。
- ✅ 需求分析大模型节点系统提示词配置完成：输出结构化任务清单 JSON（含 project_name 与 tasks，type 字段支持 design/frontend/backend/test）。
- ✅ 输出参数重命名：\aw_output\ → \equirements_json\。
- ✅ 完整治理工作流节点骨架搭建完成，节点清单：
  - 开始（query 输入）
  - 大模型：需求分析（\equirements_json\ 输出）
  - 判断：角色分派（IF/ELSE 骨架）
  - 大模型_1：开发执行
  - 判断_1：第一轮质量审查（IF/ELSE 骨架）
  - 判断_2：第二轮质量审查（IF/ELSE 骨架）
  - 判断_3：第三轮质量审查（IF/ELSE 骨架）
  - 大模型_2：结果整合
  - 结束（result 输出）
- ✅ 完成工作流节点连线与主拓扑：开始 → 需求分析 → 角色分派 → 开发执行 → 三轮质量审查 → 结果整合 → 结束。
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

## 当前验证结果

| 检查项 | 结果 |
|---|---|
| `pnpm test` | ✅ 22 个测试文件，52 个测试通过 |
| `pnpm typecheck` | ✅ 通过 |
| `pnpm build` | ✅ 通过 |
| Git 工作区 | ✅ 记录生成前为干净状态 |
| Markdown 本地链接 | ✅ 最近一次检查无失效链接 |
| 远程 `main` | ✅ 与本地同步 |
| 比赛规则标签 | ✅ `competition-rules-v1.0-2026-11-21` |
| 比赛基线标签 | ✅ `competition-agentarts-baseline-2026-11-21` |

## 当前阻塞

### 1. AgentArts 公测资格

状态：✅ 已开通（2026-11-23，账号 hw061537996，区域 西南-贵阳一）

影响：

- 已解除公测资格阻塞。
- 可继续创建真实 AgentArts Agent / Workflow。
- 可继续申请或配置模型、工具、MCP 和 Skill。
- 可继续获取 runtime ID、trace ID 和 endpoint。

### 2. 比赛报名信息

状态：✅ 已归档脱敏报名证据

已归档内容：

- 报名省份、院校、学院、赛题方向
- 报名确认截图（已脱敏）
- 无个人联系方式、证件号或账号明文

### 3. 真实 AgentArts Agent 和 MCP/Skill

状态：⏳ 未开始

待完成：

- 总指挥 Agent
- 设计 Agent
- 前端 Agent
- 后端 Agent
- 审查 Agent
- 整合 Agent
- 项目状态 MCP
- 证据记录 MCP
- 契约检查 Skill
- AgentOps trace 验证

## 下一步计划

### 2026-11-22 至 2026-11-24

- [ ] 确认团队、指导教师和学校内部截止时间。
- [x] 完成官网报名。→ 已由用户确认（2026-11-24）；报名截图和队伍编号待归档。
- [x] 提交 AgentArts 公测申请。→ 已开通（2026-11-23）
- [ ] 联系指导教师或华为 ICT 学院渠道确认比赛资源。
- [ ] 准备 AgentArts Agent 角色提示词和 MCP 接口草案。

### 2026-11-25 至 2026-11-27

- [ ] 将本地 mock 工作流扩展为完整个人网站交付链路。
- [ ] 完成 AgentArts trace 证据面板。
- [ ] 建立单 Agent 与 Agent Team 的评测基线。
- [ ] 准备 3—5 分钟 Demo 脚本。
- [ ] 如果公测开通，完成最小 AgentArts API 调用和 trace 记录。

### 2026-11-28 至 2026-11-30

- [ ] 核对报名信息。
- [ ] 保存报名成功截图。
- [ ] 确认报名截止和初赛材料提交要求。
- [ ] 锁定初赛 Demo 场景和范围。

### 2026-12

- [ ] 完成初赛 MVP。
- [ ] 完成作品信息收集表。
- [ ] 完成 Agent 设计方案文档。
- [ ] 完成演示视频。
- [ ] 完成量化效果数据。
- [ ] 提交初赛材料。







