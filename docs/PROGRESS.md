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
| 记录日期 | 2026-11-22 |
| 记录时基线提交 | `e961b1f` |
| 当前阶段 | AgentArts 适配器已完成，等待真实公测环境联调 |
| 总体状态 | 🟡 本地闭环和比赛材料基础已具备，真实 AgentArts 部署尚未完成 |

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
| AgentArts 实际 Agent | ⏳ | 需要在开通公测后创建总指挥、部门、队、审查和整合 Agent |
| AgentArts MCP/Skill | ⏳ | 接口和职责已规划，尚未在 AgentArts 创建 |
| AgentArts 真实运行 trace | 🚫 | 等待公测账号和 endpoint |
| 初赛材料 | 🟡 | 规则、架构、路线和 Demo 方案已完成；PPT、视频和报名材料未完成 |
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

状态：🚫 等待开通

影响：

- 不能创建真实 AgentArts Agent。
- 不能发布真实 API endpoint。
- 不能获得真实 runtime ID 和 trace ID。
- 不能宣称完成 AgentArts 线上部署。

需要准备：

- 华为云中国站账号
- 实名认证
- AgentArts 公测申请
- 比赛报名或队伍信息
- 学校或组委会资源渠道
- 可用模型和云资源额度

### 2. 比赛报名信息

状态：🟡 仓库中没有报名完成证据

还需要确认：

- 3 名学生和 1 名同校指导教师是否最终确定
- 学校内部报名截止时间
- 官网报名是否完成
- 队伍编号和报名截图
- 是否已选择赛题 2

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
- [ ] 完成官网报名并保存证据。
- [ ] 提交 AgentArts 公测申请。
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

## 完成定义

当前阶段不能因为本地 mock 通过就标记为“AgentArts 已跑通”。

只有满足以下条件，G1 连通闸门才算通过：

1. 配置真实 AgentArts endpoint。
2. 成功调用真实 Agent。
3. 保存 runtime ID 或 trace ID。
4. 结果出现在事件日志和 Dashboard 中。
5. 材料中不再把 mock 描述成真实平台运行。

## 关联文档

- [比赛规则与执行总纲](competition/COMPETITION_RULES.md)
- [主策划案](策划案.md)
- [AgentArts 架构](competition/agentarts-architecture.md)
- [执行路线](competition/roadmap.md)
- [参赛材料清单](competition/submission-checklist.md)
- [Demo 与效果评估](competition/demo-and-evaluation.md)
- [开发与提交记录](competition/development-record.md)
- [文档总索引](README.md)

## 更新规则

- 每次完成一个可验证里程碑后更新本文档。
- 每次更新必须写清日期、已完成、验证结果和下一步。
- 进度变化必须与代码或材料的 Git 提交对应。
- 外部阻塞解除后，先更新证据，再修改状态。
- 不在没有证据时把 🟡 或 🚫 改成 ✅。
