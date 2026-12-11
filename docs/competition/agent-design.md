# 护廷十三队 Agent 设计方案

- 版本：v1.0
- 日期：2026-12-02
- 赛事：第十一届华为 ICT 大赛 · 创新赛 · 赛题 2
- 赛题方向：基于华为云 AgentArts 智能体开发平台的 Agent 设计和应用
- 项目定位：基于 AgentArts 的多智能体软件项目治理与可视化指挥平台
- 产品方向：创新探索型为主，效率提升型为辅
- 关联基线：`docs/策划案.md`、`docs/competition/COMPETITION_RULES.md`

> 本文是初赛 Agent 设计方案的提交稿。它只描述已经被仓库证据支持的能力；
> 设计目标、已验证能力和未验证边界分开表述，不把设计稿写成既成事实。

---

## 1. 一页摘要

普通多 Agent 系统通常是“几个 Agent 各自干活，最后把结果拼起来”。这种方式能演示，
但很难交付真实软件项目：责任不清、契约不一致、审查缺失、返工失控、过程不可追溯。

护廷十三队在华为云 AgentArts 上搭建一层**项目治理层**，把软件项目组织成一家可审计的
虚拟软件公司：

```text
用户
  ↕（唯一通道）
总指挥
  ├─ 美化部：UI 队 / UX 队 / 视觉队
  ├─ 开发部：前端队 / 后端队 / 数据库队
  ├─ 质量部：测试队 / 优化队 / 安全队
  ├─ 维护部：部署队 / 运维队 / 迭代队
  ├─ 审查部（横切）：只审查，不生产、不修复
  └─ 整合部（横切）：只合并，不审查、不返工
```

AgentArts 负责智能体构建、工作流编排、模型调用、运行时和可观测性；护廷十三队负责
组织关系、任务契约、施工方案、施工记录、独立审查、逐级整合、哈希印章和证据链。

一句话：

> **我们不是再造一个 Agent 平台，而是在 AgentArts 上把多个智能体组织成有层级、
> 有契约、有审查、有整合、有记录、能追责且不会无限返工的软件交付团队。**

---

## 2. 场景定义

### 2.1 目标场景

以一个“校园二手书交易平台”作为最小演示项目：

```text
用户提出需求
→ 总指挥一次性问清范围、登录、支付、技术约束和验收标准
→ 用户确认方案
→ 美化部、开发部、质量部、维护部按需激活
→ 各队提交施工方案，审查 PASS 后执行
→ 各队提交施工记录和产物，审查 PASS 后盖章
→ 部门整合，审查部复审并盖章
→ 项目整合，审查部复审并盖章
→ 总指挥终审全部印章和证据
→ 用户验收
```

选择这个场景的原因：

- 它包含前端、后端、数据库、测试、安全和部署等多个真实角色，不是“一个 Agent 写一段代码”。
- 它足够复杂，能暴露契约不一致、返工、审查缺失和证据不可追溯等真实问题。
- 它又足够小，可以在 3–5 分钟演示视频中讲清楚主链路。

### 2.2 真实痛点

| 痛点 | 典型表现 | 护廷十三队的解法 |
|---|---|---|
| 多 Agent 没有组织 | 各自输出，最后临时拼接 | 三级组织 + 固定部门/队职责 |
| 多队直接问用户 | 用户被大量对话淹没 | 只有总指挥能接触用户 |
| 契约容易分叉 | 前端和后端字段、错误码不一致 | TaskPacket + 版本化契约 + Peer Hub |
| 审查不独立 | 生产 Agent 自己宣布完成 | 审查部按 scope 独立审查，禁止自审 |
| 返工无限循环 | FAIL 后反复重做，没有预算 | attempt / retryBudget / blocked + 总指挥裁决 |
| 旧 PASS 被复用 | 产物改了，旧印章还在用 | 哈希绑定 + 修改后印章失效 |
| 过程不可追溯 | 只有最终结果，没有方案和记录 | 施工方案、施工记录、审查记录、证据链 |
| 平台能力不等于治理能力 | AgentArts 能跑 Agent，但项目责任仍混乱 | 在 AgentArts 之上补项目治理层 |

### 2.3 为什么单 Agent 不够

单 Agent 可以完成一个函数、一个页面或一段文案，但在完整软件项目中会遇到四个结构性限制：

1. **上下文过载**：需求、设计、前后端、数据库、测试、安全和部署全部塞进一个上下文，
   关键约束容易被冲淡。
2. **没有独立审查**：同一个 Agent 既生产又审查，无法发现自己的系统性偏差。
3. **没有责任边界**：出错后不知道是需求、设计、实现还是验收的问题。
4. **没有交付证据**：即使结果看起来不错，也无法证明中间产物经过了审查、整合和验收。

因此本项目不是“让一个 Agent 做完全部工作”，而是“让多个 Agent 在明确组织、契约和
门禁下协作交付”。

---

## 3. 设计目标

### 3.1 比赛目标

初赛评分由两部分组成：

| 评分项 | 权重 | 本项目的对应设计 |
|---|---:|---|
| 创新性 | 60% | 项目级治理模型：三级组织、双审、逐级整合、哈希印章、返工预算、证据链 |
| 应用价值 | 40% | 解决真实多 Agent 软件交付中的责任、质量、返工和可追溯问题 |

初赛不要求在线 Demo，但必须证明系统真实运行在 AgentArts 上。中国总决赛要求可访问、
可交互的 Demo，因此本设计从一开始就把“可运行、可观测、可复现”作为硬约束。

### 3.2 工程目标

- AgentArts 是主运行平台，核心 Agent 和工作流必须真实存在于 AgentArts。
- 所有生产责任 Agent 必须经过“方案审查 + 产物审查”。
- 所有整合输入必须带有效印章，印章必须绑定真实哈希。
- 所有失败必须 fail closed，不能把平台错误、超时或自然语言“通过”当成 PASS。
- 所有比赛结论必须有对应证据；没有证据的能力只能写成设计或待验证。

---

## 4. 组织模型

### 4.1 三级组织

整个团队只有三级：

```text
总指挥
└─ 部
   └─ 队
```

审查部和整合部是横切部门，不增加第四级。第一版不设置“队员”层，队是最小执行单位。

### 4.2 固定编制与按需激活

业务部固定为四个：美化部、开发部、质量部、维护部。每个部固定三个队：

| 部门 | 队 | 主要职责 |
|---|---|---|
| 美化部 | UI 队 | 页面视觉、栅格、色彩、字体、组件、设计系统 |
| 美化部 | UX 队 | 信息架构、用户流程、原型、交互、响应式、无障碍、文案结构 |
| 美化部 | 视觉队 | 品牌表达、图标、插画、动效和整体美化 |
| 开发部 | 前端队 | 页面结构、组件、路由、状态、接口对接、交互实现 |
| 开发部 | 后端队 | API、业务逻辑、鉴权、权限、输入校验、异步任务、日志 |
| 开发部 | 数据库队 | 表结构、关系、索引、数据迁移和数据约束 |
| 质量部 | 测试队 | 功能、边界、兼容性、自动化、接口和 E2E 测试 |
| 质量部 | 优化队 | 前端加载、包体积、后端查询、缓存、并发和量化指标 |
| 质量部 | 安全队 | 输入安全、鉴权、加密、限流、防注入和依赖漏洞 |
| 维护部 | 部署队 | 构建、环境、域名、HTTPS、CDN、备份和发布 |
| 维护部 | 运维队 | 日志、监控、告警、可用性和故障响应 |
| 维护部 | 迭代队 | 用户反馈、缺陷、版本节奏和后续迭代 |

具体项目只激活需要的部门和队。未激活的部门或队必须显式记录为 `skipped`，不创建
空任务、空审查或空印章。

### 4.3 两类横切部门

**审查部**

- 审查总指挥方案、部门方案、队施工方案。
- 审查部门产物、队产物、部门整合结果、项目整合结果。
- 只输出结构化 PASS/FAIL 和印章，不生产、不修复、不整合。
- 审查部不审查自己的工作，避免自审循环；其输出由 Code 硬门禁校验。

**整合部**

- 只合并已经通过审查并带有效印章的输入。
- 不审查、不返工、不直接联系用户。
- 部门整合和项目整合都必须由审查部复审并签发 `IntegrationStamp`。
- 整合部不整合自己的输出，避免自整合循环。

### 4.4 生产责任 Agent 与审查者

| Agent 类型 | 方案审查者 | 产物审查者 |
|---|---|---|
| 总指挥 | `review.commander.plan` | `review.commander.delivery` |
| 四个业务部 Agent | `review.department.<dept>.plan` | `review.department.<dept>.artifact` |
| 已激活的队 Agent | `review.team.<team>.plan` | `review.team.<team>.artifact` |
| 整合操作者 | `review.integration.<scope>.plan` | `review.integration.<scope>.artifact` |

原则：**生产者不能审查自己，审查者不能修复产物，整合者不能批准自己的整合结果。**

---

## 5. 编排架构

### 5.1 AgentArts 三层能力

| 层 | 在本项目中的职责 | 不能混淆为 |
|---|---|---|
| AgentStudio | 创建总指挥、四部门、十二队、审查、整合的 Agent 资产；版本化主/部门/队/审查/整合工作流 | 不是生产执行环境 |
| AgentRun | 在隔离运行时和安全沙箱中执行工作流与 Agent 实例，提供扩缩容、记忆、网关和网络控制 | 不负责业务审批，不能签发 PASS |
| AgentOps | 采集 trace、日志、耗时、Token、输入输出、评估、监控和告警 | 不是编排器，不能签发 PASS |

### 5.2 主工作流

```text
开始
→ 总指挥规划
→ 审查部审查方案并签发 PlanStamp
→ 用户确认
→ 并行派遣已激活部门
→ collect_all_active_departments
   ├─ 激活部门：部门整合 + 审查部复审 + IntegrationStamp
   └─ 未激活部门：skipped
→ 项目整合
→ 审查部复审项目整合并签发 IntegrationStamp
→ 总指挥终审全部印章、证据和最终交付
→ 用户验收
→ 结束
```

`collect_all_active_departments` 是硬门禁：只要有一个激活部门未完成部门整合复审，
项目整合就不能开始。

### 5.3 部门工作流

```text
部 Agent 生成部门方案
→ 审查部审查部门方案
→ PASS 后向已激活队分发
→ 并行执行各队
→ 汇总各队有效 PlanStamp / ArtifactStamp
→ 整合部执行部门整合
→ 审查部复审部门整合
→ PASS 后签发 IntegrationStamp
→ 输出带印章的部门成果
```

### 5.4 队工作流

```text
接收 TaskPacket
→ 生成施工方案
→ Code 校验 + 审查部方案审查
→ FAIL：回原队
→ PASS：签发 PlanStamp
→ 执行
→ 生成施工记录和 Artifact
→ Code 校验 + 审查部产物审查
→ FAIL：回原队
→ PASS：签发 ArtifactStamp
→ 输出已盖章 Artifact
```

### 5.5 审查与整合子工作流

审查输入：

- artifact
- plan
- record
- acceptance
- evidence
- attempt 和预算

审查输出：

- 结构化 decision
- `PlanStamp`、`ArtifactStamp` 或 `IntegrationStamp`
- failed criteria
- rework owner 和 rework instruction

整合输入：

- 所有来源 Artifact
- 所有有效印章
- 契约版本

整合输出：

- 部门/项目整合 Artifact
- conflicts
- evidence
- status
- 待审查部复审的整合结果

### 5.6 平台限制与分阶段执行

AgentArts 单次流式运行有 15 分钟上限。完整四部门链路如果放在一次长运行中，存在超时风险。
因此正式方案采用 **bounded stage execution**：

| 阶段 | 内容 | 目标 |
|---|---|---:|
| 1 | 队方案审查 | ≤ 720s |
| 2 | 队执行 + 产物审查 | ≤ 720s |
| 3 | 部门整合 + 审查部复审 | ≤ 720s |
| 4 | 项目整合 + 总指挥最终验证 | ≤ 720s |

阶段之间用持久化 token 串联。任何阶段失败都回到原责任 Agent；预算耗尽才进入 `blocked`。
平台超时属于 `failed_transport` 或显式阶段超时，不能当成 PASS。

---

## 6. 模型与资产选择

### 6.1 模型

| 用途 | 当前选择 | 说明 |
|---|---|---|
| 部门/队角色节点 | `deepseek-v4.1-flash` | 用于四部门分阶段试点和角色节点调用 |
| 十节点项目装配生产运行 | `glm-5.3-flash`（模型服务 `bce90276-6fb5-43f7-ab7c-4571c654d093`） | 2026-12-02 生产 PASS 的 3 个 LLM span 均使用该模型服务 |
| 自定义模型接入 | `lunpw` provider / OpenAI 兼容协议 | 已做最小可用性验证；不能把最小调用成功等同于工作流节点全部可用 |

模型选择原则：

- 结构化治理优先使用 Code 节点，不把 PASS/FAIL 完全交给 LLM。
- LLM 负责语义审查、方案生成和内容整合；哈希、印章、预算和分支由 Code/Branch 决定。
- 任何模型调用失败、超时或输出格式错误都必须 fail closed。

### 6.2 Agent 资产

- 12 个队身份已创建为 AgentStudio 单智能体资产，并提交版本。
- 当前 AgentArts 工作流面板没有原生单 Agent 节点，因此工作流中的队身份仍由 LLM 角色节点承载，
  不是通过 `agentId` 直接调用 12 个资产。
- 6 个原生多智能体应用已提交版本但未部署，形成“总指挥 → 部门多智能体 → 部门工作流”的
  补充拓扑；三级确定性路由探针成功运行 `46.59s`。
- 原生多智能体子项支持 workflow / multi-agent，暂不支持把 12 个单智能体队资产直接作为子项。

这部分是当前实现的关键边界：**资产已创建和版本化，不等于已经原生调用。**

### 6.3 Skills 与 MCP

- 四个部门 + 总指挥 + 审查部 + 整合部共 7 个 Skill 源包已构建并导入 AgentArts，
  平台显示 `Skill (7)`，均为可用/外部导入。
- 维护部做过一次 Agent 绑定，但调用链显示 Skill 正文没有进入模型输入，`functions=[]`。
  因此“已导入/已绑定”不能写成“Skill 已真实调用”。
- 当前采用“Skill 资产保留 + Token 经济规则内嵌提示词”的兼容方案；12 个团队 Agent 已写入
  规则并提交版本，均未部署。
- MCP ARM64 镜像 smoke 和 AgentArts MCP 绑定仍未验证，不作为已完成的比赛能力。

### 6.4 为什么这样选

- **AgentArts 原生工作流**保证比赛要求的构建、编排、部署和运行都在平台上完成。
- **Code 节点**保证治理规则确定性，不依赖 LLM 是否“愿意”遵守。
- **AgentStudio 资产**保留真实组织身份，便于后续接入原生 Agent 节点或 API 桥接。
- **分阶段执行**绕开 15 分钟平台限制，同时保留每阶段的独立审查和证据。
- **Skill/MCP 边界诚实记录**，避免把平台未打通的能力写成已完成。

---

## 7. 任务、契约与通信

### 7.1 TaskPacket

每个任务以结构化 TaskPacket 下发，至少包含：

- taskId、workflowId、department、team
- 目标、范围、readScope、writeScope
- 输入契约、输出契约、验收标准
- 依赖任务、预算、attempt
- 证据要求和交付位置

Agent 不能靠自由聊天猜任务边界。

### 7.2 单一用户通道

只有总指挥可以：

- 向用户提问
- 请求用户确认方案
- 请求用户做重大取舍
- 提交最终验收

部门、队、审查部、整合部都不得直接联系用户。非总指挥的 `target=user` 消息由 Code 节点拒绝。

### 7.3 同级协作

同级 Agent 可以通过 Peer Hub 对齐接口、设计令牌、测试数据和部署约束，但不得：

- 改变项目范围
- 修改验收标准
- 签发 PASS
- 批准整合
- 替代上级裁决

影响契约的横向沟通必须形成版本化 `PeerCommunicationRecord`，并通知双方所属部门。

### 7.4 问题升级

队先向部升级，部能解决就记录解决，不能解决再交总指挥。总指挥聚合并去重问题，一次向用户
询问，避免多个 Agent 反复打扰用户。

---

## 8. 审查与印章机制

### 8.1 为什么需要印章

自然语言“通过”、HTTP 200 或 `DECISION:PASS` 都不能证明产物真的经过审查。印章把
“谁在什么范围、对哪个哈希、哪条验收标准、第几次尝试”绑定在一起，下游只接受有效印章。

### 8.2 Artifact 包装

```json
{
  "artifact_id": "T-FE-001-A1",
  "content_hash": "sha256:...",
  "producer_agent_id": "development.frontend",
  "attempt": 1,
  "plan_hash": "sha256:...",
  "record_hash": "sha256:...",
  "criteria_hash": "sha256:...",
  "plan_stamp_id": "PS-T-FE-001-A1",
  "plan_ref": "...",
  "record_ref": "..."
}
```

### 8.3 三类印章

| 印章 | 绑定内容 | 签发者 |
|---|---|---|
| `PlanStamp` | 方案阶段、方案哈希、验收标准哈希、attempt、生产者、审查者、撤销状态 | 审查部 |
| `ArtifactStamp` | artifact id、产物哈希、方案哈希、记录哈希、验收标准哈希、有效 PlanStamp、审查者、attempt | 审查部 |
| `IntegrationStamp` | 整合产物哈希、全部输入印章 id、来源哈希、方案哈希、验收标准哈希 | 审查部 |

### 8.4 下游验章

整合前 Code 节点必须验证：

- 每个输入都有有效 PASS 印章
- 印章类型、目标类型、workflowId、taskId、attempt 一致
- 方案、记录、验收标准和产物哈希全部匹配
- 印章未被撤销、未过期、未绑定旧版本
- 没有 blocked 或非法状态输入

任何一项不满足，整合拒绝执行。

### 8.5 修改后印章失效

产物、方案、记录、验收标准任一变化，都会导致相关哈希变化，旧印章失效。下游不能继续使用
旧 PASS，必须重新审查和盖章。

### 8.6 返工预算

```text
审查 FAIL
→ 回原责任 Agent
→ attempt + 1
→ 重新提交方案/产物
→ 重新审查
```

当 `nextAttempt > retryBudget` 时：

```text
status = blocked
→ 总指挥裁决
→ resume | reduce scope | re-plan | replace owner | terminate
```

总指挥不能在没有记录的情况下把 blocked 改成 PASS。`waiting_for_user`、`escalated` 和
`failed_transport` 也不会被映射成 blocked。

### 8.7 最终确定性门禁

项目装配最后有一个 Code 节点做确定性终审，检查：

- 部门证据门禁 token 是否为 PASS
- 项目整合审查是否 PASS
- 项目整合印章和项目产物印章是否匹配
- 总指挥终审是否 PASS
- 四个部门是否全部验证
- 拓扑验证是否 passed
- `runtime_validation`、`artifact_validation`、`final_artifact_hash` 是否一致
- `verification_backlog` 和 `unresolved_risks` 是否存在

较早的生产 PASS 中这三个验收字段是：

```text
runtime_validation = not_run
artifact_validation = not_provided
final_artifact_hash = not_provided
execution_status = not_run
```

因此旧 trace 只能称为**设计级 PASS**。P0-1 已在本地完成真实 `campus-book-market` 产物的
build、7 项测试、6 项 HTTP 运行时检查和 artifact hash，并把更新后的门禁发布为
`v20261202-acceptance-gate-v2` 部署到 AgentArts。生产重跑使用真实 `artifact_acceptance`
输入，新 trace 的字段已是：

```text
runtime_validation = passed
artifact_validation = passed
final_artifact_hash = sha256:9191f88...
execution_status = executed
validation_source = artifact_acceptance
```

新 execution 为 `aeca7c20-0760-4c3b-acc2-c339223c9674`，trace 为
`be16c486622053c271a656b41c1fde56`。四部门历史 verification backlog 和 unresolved
risks 仍保留，不能把 P0-1 闭环等同于全部 backlog 已执行。

---

## 9. 证据链

### 9.1 证据层级

| 结论 | 需要什么证据 | 仅有这些不够 |
|---|---|---|
| 本地仓库行为 | 测试/构建输出、命令、提交、fixture | 终端截图、Dashboard 截图 |
| AgentArts 构建 | 工作流/Agent 版本 + 真实调用 | 配置截图、DSL 导出、版本截图 |
| AgentArts 编排 | 真实调用 + 可观测节点调用链 | 设计文档、本地 fake runner |
| AgentArts 部署 | 对已部署 endpoint/runtime 的真实调用 | Dockerfile、构建成功 |
| 真实多 Agent 执行 | 调用链中可见每个声称的 Agent 和输出 | 一个模型自称扮演多个角色 |
| AgentArts trace | 真实调用 + 可持久化查询的 traceId | 工作流资源 ID |
| 方案/产物/整合审查 | 结构化 decision、印章、哈希校验、运行引用 | LLM 文本“PASS” |
| 单一用户通道 | 调用链和事件日志只出现总指挥到用户的事件 | Prompt 声明 |

### 9.2 当前生产证据

2026-12-02 的十节点项目装配生产调用：

| 项目 | 值 |
|---|---|
| 工作流 | `AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native` |
| 工作流资源 | `4d4f2317-5485-4d89-8216-4f5cd279ddad` |
| Session | `at-proj-assembly-final-prod-20261202-14` |
| Execution | `244377f7-bf75-4ea4-9385-018f94ac2455` |
| Trace | `a490826363f061bcfff862ddad14dcf` |
| HTTP | 200 |
| 响应大小 | 5,514 bytes |
| 耗时 | 34,117 ms |
| Trace 状态 | `STATUS_CODE_OK` |
| Span | 10（Start 1、Code 3、LLM 3、Branch 1、Workflow 1、End 1） |
| 模型服务 | `bce90276-6fb5-43f7-ab7c-4571c654d093`（`glm-5.3-flash`） |
| 业务结果 | `__GATE_PASS__`，四部门验证通过，`topology_validation=passed` |

证据文件：

- `docs/competition/evidence/2026-12-02-project-assembly-production-pass.md`
- `docs/competition/evidence/bounded-stage-execution/final-production-trace-2026-12-02.json`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/final-production-output-2026-12-02.json`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/final-production-run-2026-12-02.sse.txt`

### 9.3 Mission Control

Mission Control 是只读可视化层，展示：

- 组织树和任务板
- 质量关卡和审查/整合状态
- 事件时间线
- AgentArts trace、execution 和证据引用

它不能签发 PASS、不能修改产物、不能替代 AgentArts 运行。

---

## 10. 当前实现状态与真值边界

### 10.1 已验证

- 十节点 fail-closed 项目装配已部署到现有 IAM 运行时。
- 真实生产调用 HTTP 200，生成 execution 和 trace。
- 最终业务 token 为 `__GATE_PASS__`。
- 美化、开发、质量、维护四个部门均验证通过。
- `topology_validation=passed`。
- trace 中 10 个 span、3 个 LLM span，3 个 LLM span 均使用 GLM 模型服务。
- 四部门分阶段试点已完成：六节点 `4.08min`、十一节点 `7.31min`、十九节点 `4.26min`。
- 7 个 Skill 已导入 AgentArts 并完成远端字节哈希核对。
- P0-1 本地真实产物验收已完成：`campus-book-market` 通过 build、7 项测试和 6 项 HTTP
  运行时检查，artifact hash 为 `sha256:9191f88b...`；更新后的最终门禁本地回放通过，
  并已用真实 acceptance 值完成生产重跑。
- 生产重跑 execution `aeca7c20-0760-4c3b-acc2-c339223c9674`，trace
  `be16c486622053c271a656b41c1fde56`，生产输出 `runtime_validation=passed`、
  `artifact_validation=passed`、`final_artifact_hash=sha256:9191f88...`、
  `execution_status=executed`。
- P0-2 Mission Control 已展示真实生产 trace、execution、PASS 状态、span 统计和十节点调用链。
- P0-3 已完成 3 次真实 `deepseek-v4.1-flash` 单 Agent 基线；单 Agent 3/3 通过门禁但
  0/3 独立审查，治理判定为 `fail_self_review`。

### 10.2 未完成或未验证

- 四部门历史 verification backlog 和 unresolved risks 仍保留；P0-1 生产重跑证明的是
  artifact acceptance 值已进入生产门禁，不代表全部 backlog 已执行。
- 12 个 AgentStudio 队资产尚未通过原生 Agent 节点直接调用。
- 7 个 Skill 中只有一次维护部绑定记录，且 Skill 正文未进入模型输入；没有 Skill 真实调用 trace。
- MCP ARM64 镜像 smoke 和 AgentArts MCP 绑定未验证。
- 完整部门 Fast/Native 流程仍触及 15 分钟上限，当前使用分阶段执行规避。
- 单 Agent 基线已完成并暴露关键边界：同一模型可以照着 schema 输出 reviewer/Commander
  字段并通过门禁，说明门禁本身不能证明独立审查；执行身份和 provenance 仍需 P1-2/P1-1。

### 10.3 不能对外宣称的内容

- 不能把设计级 PASS 说成真实测试、部署或最终产物验收完成。
- 不能把“12 个资产已创建”说成“12 个队已原生调用”。
- 不能把“7 个 Skill 已导入”说成“Skill 已注入模型上下文并产生收益”。
- 不能把控制台试运行说成生产 trace。
- 不能把本地测试通过说成 AgentArts 真实运行通过。
- 不能把单 Agent 3/3 通过确定性门禁说成治理 PASS；它是同一模型自审，治理判定为 `fail_self_review`。

---

## 11. 与初赛评分的对应

### 11.1 创新性 60%

| 创新点 | 说明 |
|---|---|
| 项目级治理 | 不只编排 Agent，还管理组织、责任、契约、审查、整合和交付 |
| 双审 + 逐级整合 | 每个生产 Agent 都有方案审查和产物审查；部门和项目逐级整合复审 |
| 哈希印章 | PASS 绑定真实产物哈希、方案哈希、记录哈希和验收标准哈希 |
| 返工预算 | FAIL 回原责任 Agent，超预算 blocked，由总指挥裁决 |
| fail-closed 终审 | 项目装配最终由 Code 门禁验证，不依赖 LLM 自报 PASS |
| 施工方案/记录 | 无方案不得开工，无记录不得提交审查 |
| 证据链 | AgentArts trace + execution + SSE + 产物哈希 + 印章 |

### 11.2 应用价值 40%

| 价值 | 说明 |
|---|---|
| 降低协作混乱 | 三级组织、固定部门和队、单一用户通道 |
| 提高交付质量 | 独立审查、契约对齐、质量部证据、审查部判断 |
| 控制返工成本 | attempt/retryBudget、blocked 裁决、返工后重新验章 |
| 提高可追溯性 | 施工方案、施工记录、审查记录、印章、trace |
| 可迁移 | 同一治理层可复用到其他软件项目，不只校园二手书 |

---

## 12. 演示建议

3–5 分钟演示按以下顺序讲：

1. **问题（30s）**：多 Agent 没组织、责任不清、契约分叉、旧 PASS 复用、返工无限循环。
2. **定位（30s）**：AgentArts 负责构建/编排/运行/观测；护廷十三队负责治理。
3. **总指挥规划（60s）**：唯一用户通道、需求包、任务 DAG、部门激活、方案审查、用户确认。
4. **组织执行（75s）**：四部门、十二队、Peer Hub、施工方案审查、产物审查。
5. **审查与返工（60s）**：一个 FAIL 回原队、attempt 增加、超预算 blocked、总指挥裁决。
6. **整合与证据（60s）**：部门整合复审、项目整合复审、总指挥终审、trace/execution/印章。
7. **对比（30s）**：与单 Agent 基线对比质量、返工、token/耗时和证据完整性。

演示必须真实展示：

- 真实并行或明确的分阶段并行
- 横向契约对齐
- 审查 FAIL 回原 Agent
- 有效 PASS 印章
- 修改产物后旧印章失效
- 返工超限 blocked
- 总指挥唯一询问用户
- 施工方案与记录可追溯
- AgentArts 真实 trace

---

## 13. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| AgentArts 15 分钟上限 | 完整链路可能超时 | 分阶段执行，阶段 token 串联，每阶段独立审查 |
| LLM 审查不可靠 | 可能把不合格产物判 PASS | LLM 语义审查 + Code 哈希/印章/预算门禁；最终确定性终审 |
| 12 个资产不能原生调用 | 组织身份与执行身份不完全一致 | 当前用 LLM 角色节点承载；材料中明确边界，后续接原生 Agent/API 桥接 |
| Skill 未注入上下文 | 不能声称 Skill 已产生收益 | 规则内嵌提示词作为兼容方案；保留 Skill 资产，继续验证绑定 |
| MCP ARM64 未验证 | 证据服务部署受限 | 初赛不把它写成已完成能力；决赛前补 smoke |
| 产物验收未闭环 | 只能算设计级 PASS | 产出真实小作品、build/test、artifact hash，回填真实验收字段 |
| 单 Agent 基线已运行 | 单 Agent 可能更快更省，但它是自审 | 在材料中明确 3/3 过门禁但 0/3 独立审查，强调治理层的价值是独立性与可追溯性 |
| 文档与实现分叉 | 答辩口径不一致 | 以 `docs/策划案.md` 和证据文件为准；每次能力变化同步更新 |

---

## 14. 结论

护廷十三队的核心不是“Agent 数量多”，而是把多 Agent 放进一套可执行的项目治理制度：

- 有组织：三级组织、四业务部、两横切部门。
- 有责任：每个生产 Agent 都有方案审查和产物审查。
- 有契约：TaskPacket、版本化契约、Peer Hub。
- 有门禁：哈希印章、返工预算、fail-closed 终审。
- 有证据：施工方案、施工记录、审查记录、trace、execution、SSE、产物哈希。
- 有边界：设计目标、已验证能力和未验证项分开表述。

这套治理层运行在 AgentArts 上，使用 AgentArts 的 AgentStudio、AgentRun、AgentOps、工作流、
模型、Skill 和 MCP 能力，但不把平台能力当成治理能力本身。

最终目标不是做一个“看起来像多 Agent”的演示，而是证明：

> **多个智能体可以在 AgentArts 上像真实软件团队一样分工、审查、返工、整合和交付，
> 并且整个过程可运行、可观测、可追溯、可验收。**
