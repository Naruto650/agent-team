# Agent Team Operating Model Design

> Status: Draft for user review
> Date: 2026-11-24
> Scope: Agent Team 参赛版的任务组织、协作协议、质量门禁与 AgentArts 落地方式
> Supersedes: 无
> Related: `docs/protocol/workflow.md`, `docs/protocol/agentarts.md`, `docs/competition/agentarts-architecture.md`

## 1. 背景

当前仓库已经具备项目工作流骨架：

- 任务包含 `department`、`team`、`writeScope`、`acceptance`；
- 任务完成后提交 `TaskHandoff`；
- 工作流记录三次审查和两次整合；
- AgentArts adapter 可以把任务发送到真实或 mock endpoint；
- Mission Control 可以展示任务、事件和证据。

但这套能力目前仍容易被误解为“把多个 Agent 串起来”。真正像一个团队，还需要解决四个问题：

1. 谁有权决定，谁只能建议；
2. 任务如何被清晰地分派和隔离；
3. 多个 Agent 如何并行而不互相覆盖；
4. 审查失败后如何确定性返工，而不是由模型自行放行。

本设计把 Agent Team 定义为一个**项目治理系统**：AgentArts 运行智能体，治理层运行团队制度。模型负责理解和判断，代码负责身份、权限、门禁、返工和证据。

## 2. 目标与非目标

### 2.1 目标

- 用总指挥、部门、队三级组织完成软件交付。
- 每个任务都有唯一负责人、输入、写入范围、依赖和验收标准。
- 独立任务可以并行，依赖任务必须等待交接。
- 生产者、审查者和整合者分离。
- 三次审查和两次整合不可跳过。
- 审查失败必须路由到责任方并留下返工记录。
- 最终交付必须同时包含可运行产物、验收证据和 AgentArts trace。
- 同一流程可以由 fake runner 复现，也可以由真实 AgentArts runner 执行。

### 2.2 非目标

- 不让多个 Agent 通过自由聊天自行决定项目范围。
- 不用 Agent 数量衡量团队能力。
- 不复制 AgentArts 已有的模型、工具、部署和 trace 能力。
- 不允许 Agent 绕过写入范围直接修改整个项目。
- 不把隐藏推理、密钥或未脱敏的个人信息写入日志。
- 不在第一阶段实现无限层级、任意动态创建 Agent 或市场发布。

## 3. 核心原则

1. **任务，不是聊天。** 跨 Agent 通信以任务包、契约、交接和审查记录为主，不依赖共享自由聊天上下文。
2. **最小可用团队。** 只激活当前项目需要的部门和队，不为每个职能固定创建一个 Agent。
3. **单一写入者。** 同一受保护文件在任一时刻只能有一个任务拥有写权限。
4. **证据先于完成。** 没有 changed files、验收结果或 trace 的交接不能推进门禁。
5. **审查独立。** 审查者不能是同一产物的生产者，也不能自行修改后宣布通过。
6. **确定性治理。** LLM 输出结构化判断；状态机根据字段和规则决定是否通过、返工或阻塞。
7. **可恢复执行。** 所有任务、事件、审查、整合和证据都有稳定 ID，可从崩溃或超时中恢复。
8. **一次方案审批。** 用户只在需求确认和方案审批阶段介入；执行阶段除停止条件外不再逐步确认。

## 4. 组织模型

### 4.1 MVP 编制

```text
总指挥 Commander
├── 产品设计部 Product Design
│   └── 体验与内容队
├── 工程部 Engineering
│   ├── 前端队
│   ├── 后端队
│   └── 测试队
├── 质量部 Quality
│   └── 独立审查员
└── 证据与运维 Evidence / Ops
    └── 项目状态、事件、契约和 trace 证据
```

部门是否激活由任务 DAG 决定。例如纯文档项目只激活产品设计部和质量部；纯前端项目不激活后端队。

### 4.2 权限边界

| 角色 | 可以做什么 | 不可以做什么 |
|---|---|---|
| 总指挥 | 需求访谈、生成方案、分派任务、处理阻塞、终审、项目整合 | 不直接实现业务任务；不能跳过质量部 |
| 部门负责人 | 拆解部门任务、发布部门契约、部门审查和整合 | 不能修改其他部门文件；不能自行终审 |
| 队 Agent | 在 `writeScope` 内完成单一交付物、提交 handoff | 不能扩大范围；不能批准自己的产物 |
| 独立审查员 | 按验收标准检查产物、输出结构化审查结论 | 不能替生产队修复；不能把失败改成通过 |
| 证据/Ops | 记录状态、事件、证据索引、AgentArts trace | 不能参与业务验收决策 |
| 用户 | 确认需求、审批方案、最终验收 | 不需要在执行中逐步确认普通任务 |

### 4.3 AgentArts 与治理层的职责

AgentArts 负责：

- 运行总指挥、部门和队 Agent；
- 提供模型、MCP、Skill、知识库和记忆；
- 托管工作流、运行时和部署；
- 产生 AgentOps trace、耗时和 token 数据。

治理层负责：

- 项目身份和权限；
- 任务包生成和 DAG；
- 写入范围检查；
- 门禁、返工和重试；
- 事件日志与证据索引；
- Mission Control 展示。

## 5. 工作对象

### 5.1 WorkflowPlan

方案必须包含：

```json
{
  "workflowId": "WF-001",
  "goal": "构建校园二手书交易平台 MVP",
  "assumptions": [],
  "departments": [],
  "tasks": [],
  "contracts": [],
  "acceptance": []
}
```

方案审批后冻结为当前版本。执行中若范围、技术栈或验收标准变化，必须创建新版本并重新审批。

### 5.2 TaskPacket

任务包是不可变的任务输入。每个任务至少有：

```json
{
  "taskId": "T-003",
  "workflowId": "WF-001",
  "departmentId": "engineering",
  "teamId": "frontend",
  "ownerAgentId": "agentarts-frontend",
  "goal": "实现书籍列表页",
  "inputs": ["设计规范", "API schema", "示例数据"],
  "writeScope": ["src/pages/books/**"],
  "dependencies": ["T-002"],
  "contracts": ["design-tokens-v1", "api-books-v1"],
  "deliverable": "可运行的书籍列表页",
  "acceptance": ["构建通过", "空状态可用", "390px 与 1440px 无横向溢出"],
  "evidenceRequired": ["changedFiles", "test-result", "screenshot", "agentArtsTraceId"],
  "retryBudget": 2
}
```

规则：

- `taskId` 在工作流内唯一；
- `dependencies` 必须引用已存在的任务；
- `writeScope` 不能是空数组；
- `acceptance` 不能为空；
- `ownerAgentId` 必须属于允许的 Agent 清单；
- 任务包生成后，普通执行 Agent 不能修改验收标准。

### 5.3 ConsistencyContract

契约用于解决并行 Agent 的一致性问题。MVP 支持四类契约：

| 类型 | 示例 | 所有者 |
|---|---|---|
| 设计契约 | 颜色、字体、间距、组件规范 | 产品设计部 |
| API 契约 | 路径、请求、响应、错误码 | 后端队或部门负责人 |
| 数据契约 | 实体、字段、必填约束 | 后端队 |
| 依赖契约 | 框架、版本、构建命令 | 工程部 |

契约变更必须产生新版本，并通知所有依赖任务；不能由某个队 Agent 静默修改。

### 5.4 TaskHandoff

交接记录是任务完成的唯一入口：

```json
{
  "taskId": "T-003",
  "status": "completed",
  "summary": "完成书籍列表页与空状态",
  "changedFiles": ["src/pages/books/index.tsx"],
  "evidence": ["build:pass", "test:books-list", "screenshot:books-list"],
  "decisions": ["复用共享卡片组件"],
  "risks": [],
  "agentArts": {
    "agentId": "agentarts-frontend",
    "runtimeId": "runtime-123",
    "traceId": "trace-456",
    "model": "model-name"
  }
}
```

`status` 只允许 `completed`、`failed`、`blocked`。`completed` 仍不等于审查通过，只表示生产队提交了产物和证据。

### 5.5 ReviewDecision

审查结论必须结构化：

```json
{
  "reviewId": "R-002",
  "scope": "department",
  "targetId": "T-003",
  "result": "failed",
  "criteria": [
    { "id": "responsive", "passed": false, "evidence": "390px screenshot" }
  ],
  "reason": "移动端导航溢出",
  "owner": "frontend",
  "reworkInstruction": "修复 390px 下导航布局并补充截图",
  "createdAt": "2026-11-24T12:00:00+08:00"
}
```

规则：

- `result` 只允许 `passed` 或 `failed`；
- 所有必验项必须出现在 `criteria` 中；
- `failed` 必须给出责任方和可执行返工说明；
- 审查员不能同时是任务生产者；
- 失败记录不可被删除，只能追加后续通过记录。

### 5.6 IntegrationRecord 与 EvidenceRecord

- 部门整合：合并同部门多个队的产物，解决文件、接口和风格冲突。
- 项目整合：生成最终可运行工程和交付说明。
- 证据记录：保存测试、截图、构建结果、AgentArts trace 和关键决策的引用。
- 整合失败必须创建返工任务，不能直接把项目状态设为完成。

## 6. 工作流与门禁

### 6.1 主流程

```text
intake
  -> planning
  -> awaiting_approval
  -> executing
  -> reviewing
  -> integrating
  -> awaiting_user_acceptance
  -> done
```

`blocked` 是唯一的工作流级异常状态；任务失败、审查失败和整合失败分别记录在任务、审查和整合对象中，不新增顶层 `failed` 状态。第一阶段新增 `awaiting_user_acceptance`，其余粗粒度状态保持现有定义。部门审查、部门整合、项目整合和终审通过 `reviews`、`integrations` 记录派生，不要求每个子门禁都变成新的顶层状态。

### 6.2 执行规则

1. 方案未审批，不能生成可执行任务。
2. 依赖未完成，任务不能开始。
3. 没有任务包，不能调用 AgentArts。
4. `writeScope` 越界，任务失败。
5. 交接缺少必需证据，任务不能进入审查。
6. 三次审查未全部通过，不能进入最终验收。
7. 两次整合未完成，不能进入 `done`。
8. 用户未验收，不能宣称交付完成。

### 6.3 并行与依赖

- 无依赖任务可以并行。
- 共享契约必须先发布，再允许依赖它的任务执行。
- 同一文件只能有一个写入者。
- 任务依赖形成环时，方案审批失败。
- 部门整合必须等待该部门所有激活任务完成或明确失败。
- 项目整合必须等待所有部门整合完成。

### 6.4 停止条件

执行阶段遇到以下情况必须进入 `blocked`：

- 破坏性文件操作；
- 需要新密钥或外部账号；
- 需要对外发布；
- 写入范围或验收标准发生变化；
- 技术栈、数据源或部署方式发生变化；
- 重试预算耗尽；
- 连续两次同一审查失败且没有新的修复证据。

## 7. 审查与返工

### 7.1 三审

| 轮次 | 审查者 | 重点 | 失败路由 |
|---|---|---|---|
| 队内自检 | 生产队自己 | 产物是否符合任务包的最低要求 | 本队 |
| 部门审查 | 部门负责人或独立部门审查 Agent | 跨队契约、接口、风格一致性 | 责任队或契约所有者 |
| 总指挥终审 | 总指挥 | 是否满足用户方案和全局验收标准 | 责任部门或项目整合任务 |

### 7.2 两整合

1. 部门整合：部门负责人合并本部门产物。
2. 项目整合：总指挥合并所有部门产物，生成最终交付。

整合不是“复制摘要”。整合记录必须列出输入任务、冲突处理、执行命令、最终证据和未解决风险。

### 7.3 返工策略

- 第一次失败：创建原责任队的返工任务，附带失败条目和证据。
- 第二次失败：升级到部门负责人，要求给出根因和修复计划。
- 超出重试预算：工作流进入 `blocked`，等待用户或总指挥决策。
- 返工任务不能修改原任务的历史记录，必须追加新任务或新版本。

## 8. 通信协议

团队内部只认可以下协作消息：

| 消息 | 生产者 | 消费者 | 必填内容 |
|---|---|---|---|
| `TaskAssigned` | 总指挥/部门负责人 | 队 Agent | TaskPacket |
| `ContractPublished` | 契约所有者 | 依赖任务 | 契约版本和变更说明 |
| `HandoffSubmitted` | 队 Agent | 部门负责人 | TaskHandoff |
| `ReviewDecided` | 审查员 | 责任方/总指挥 | ReviewDecision |
| `ReworkRequested` | 审查员/总指挥 | 责任队 | 失败项、证据、重试次数 |
| `IntegrationCompleted` | 部门/总指挥 | 总指挥/用户 | IntegrationRecord |
| `RiskRaised` | 任一 Agent | 总指挥 | 风险、影响、建议动作 |
| `ProjectAccepted` | 用户 | 总指挥 | 验收结论和备注 |

事件日志只追加，不覆盖。Mission Control 从事件日志派生展示状态，不成为业务真相来源。

## 9. AgentArts 落地映射

### 9.1 第一阶段资产

MVP 不创建无限多个 Agent，先创建以下 AgentArts 资产：

| AgentArts 资产 | 职责 |
|---|---|
| AgentTeam-Governance-Pipeline | 总指挥主工作流，完成需求分析、分派和门禁串联 |
| Product-Design Agent | 产出设计规范和内容结构 |
| Frontend Agent | 实现前端任务 |
| Backend Agent | 实现后端任务 |
| Test Agent | 产出测试和验证证据 |
| Independent-Review Agent | 执行三审中的结构化审查 |
| Project-State MCP | 读取任务、提交 handoff、查询门禁 |
| Evidence MCP | 写入证据引用和 trace 元数据 |
| Contract-Check Skill | 检查设计、API、数据和依赖契约 |

如果平台对资产数量有限制，可以先把产品、前端、后端、测试合并为一个部门工作流，但审查者仍必须与生产者分离。

### 9.2 条件分支

AgentArts 工作流中的 IF 节点必须读取结构化字段，而不是自由文本：

```text
角色分派：
  task.type == "design"    -> Product-Design
  task.type == "frontend"  -> Frontend
  task.type == "backend"   -> Backend
  task.type == "test"      -> Test
  otherwise                -> Block / Unknown role

第一轮审查：
  review_1.passed == true  -> 第二轮
  review_1.passed == false -> Rework / Frontend/Owner

第二轮审查：
  review_2.passed == true  -> 第三轮
  review_2.passed == false -> Rework / Contract owner

第三轮审查：
  review_3.passed == true  -> 结果整合
  review_3.passed == false -> Rework / Department owner
```

### 9.3 结束节点

结束节点的 `final_output` 必须引用结果整合节点的输出，不能引用需求分析节点。最终输出至少包含：

- 最终交付摘要；
- 已通过的三次审查；
- 已完成的两次整合；
- AgentArts trace 或运行证据；
- 未解决风险；
- 用户验收状态。

### 9.4 MCP 与 Skill 边界

- MCP 提供确定性工具：读取任务、写 handoff、记录证据、检查写入范围、检查契约。
- Skill 提供可复用方法：需求拆解、代码审查、整合检查、返工说明生成。
- AgentArts 负责模型调用和工具编排。
- 治理服务负责门禁和状态转换，不能把最终状态判断完全交给模型。

## 10. 数据与安全

- 所有任务、事件和证据使用稳定的工作流 ID、任务 ID、审查 ID 和 trace ID。
- API Key 只从环境变量读取，不进入请求体、事件、Dashboard 或仓库。
- 不保存隐藏推理；只保存结构化结论、决策摘要和证据引用。
- 文件写入必须经过路径归一化并验证仍在项目根目录内。
- 日志中的授权头、个人联系方式和证件信息必须脱敏。
- AgentArts 调用失败、超时或响应无效时，任务不能标记为完成。

## 11. 实施切片

### 切片 1：协议与校验

- 定义 `TaskPacket`、`ReviewDecision`、`IntegrationRecord` 和 `EvidenceRecord`；
- 增加依赖环检测、写入范围校验和证据完整性校验；
- 为现有 `TaskHandoff` 增加兼容映射。

### 切片 2：确定性门禁与返工

- 由代码计算 `reviews`、`integrations` 和用户验收是否满足；
- 增加失败路由和重试预算；
- 增加追加式返工记录；
- 保证缺少门禁时不能进入 `done`。

### 切片 3：AgentArts 工作流

- 配置角色分派和三轮审查 IF 条件；
- 将结束节点 `final_output` 切换到结果整合输出；
- 用结构化审查 JSON 驱动分支；
- 保存 runtime ID、trace ID 和调用耗时。

### 切片 4：状态与证据 MCP

- 实现任务读取、handoff 提交和证据记录；
- 接入契约检查和写入范围检查；
- 让 Mission Control 展示真实 AgentArts 证据。

### 切片 5：评测与复现

- 运行同一需求的单 Agent 基线和 Agent Team 流程；
- 记录首次可运行时间、总耗时、返工次数、用户介入次数、契约通过率和复现成功率；
- 用 fake runner 做确定性回归，用 AgentArts runner 做真实运行证据。

## 12. 验收标准

设计落地后必须满足：

1. 任意任务都能追溯到 TaskPacket。
2. 任意完成声明都能追溯到 Handoff 和证据。
3. 任务写入越界会被拒绝。
4. 生产者和审查者不能是同一 Agent。
5. 三次审查和两次整合缺一不可。
6. 审查失败会自动创建返工请求并回到责任方。
7. 重试预算耗尽会进入 blocked，而不是继续重试。
8. 结束节点的最终输出来自结果整合。
9. 至少一次真实 AgentArts 运行产生可核验的 trace。
10. 同一场景可重复运行，并通过 fake runner 回归。

## 13. 风险与控制

| 风险 | 控制 |
|---|---|
| Agent 互相认可、审查流于形式 | 独立审查员 + 结构化 criteria + 禁止自审 |
| 多个 Agent 同时修改同一文件 | 单一写入者 + 文件锁 + 写入范围检查 |
| 模型输出格式漂移 | JSON schema 校验 + 无效响应失败 |
| AgentArts 超时或限流 | 超时、重试预算、idempotency key 和 blocked 状态 |
| 成本失控 | 最小团队、依赖调度、重试上限、token 记录 |
| 证据造假或缺失 | trace + changedFiles + 验收输出交叉验证 |
| 范围不断膨胀 | 方案版本冻结，变更必须重新审批 |
| 演示环境不稳定 | fake runner 回归 + 真实 AgentArts 证据双轨 |

## 14. 已确定决策

- MVP 使用三级组织，但只激活任务需要的部门。
- 跨 Agent 通信以结构化任务包和交接为主，不以自由聊天为主。
- 审查者必须独立于生产者。
- 顶层状态保持粗粒度，具体门禁由审查和整合记录派生。
- AgentArts 负责 Agent 运行，治理服务负责团队制度。
- 第一阶段使用 allowlist Agent，不允许任意动态创建。
- 最终输出必须来自结果整合节点。
- 真实 AgentArts 证据和 fake runner 回归同时保留。

## 15. 后续文档

本设计通过用户评审后，下一步创建实施计划：

`docs/superpowers/plans/2026-11-24-agent-team-operating-model.md`

实施计划将按五个切片拆分任务、测试和验收证据，不直接在本设计文档中展开代码级步骤。
