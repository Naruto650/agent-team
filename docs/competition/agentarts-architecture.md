# AgentArts 参赛版技术架构

## 1. 结论

最终参赛形态采用 **AgentArts 原生能力 + Agent Team 项目治理层 + 外部可视化控制台** 的混合架构。

不采用以下两种极端方案：

- 只做一套 AgentArts 低代码配置，导致 Agent Team 自身没有技术贡献。
- 把 AgentArts 当作普通模型接口，核心智能体完全不部署在 AgentArts。

最终边界：

> AgentArts 负责“智能体怎么构建、编排、运行、调用工具、观测和评估”；Agent Team 负责“一个软件项目怎么被组织、分派、审查、返工、整合和交付”。

## 2. 四层架构

```text
┌──────────────────────────────────────────────┐
│ 体验层：Agent Team Mission Control Web        │
│ 需求确认、方案审批、组织树、任务板、证据链   │
└──────────────────────┬───────────────────────┘
                       │ HTTPS / SSE / Webhook
┌──────────────────────▼───────────────────────┐
│ 治理层：Agent Team Governance Service        │
│ 项目状态机、任务包、派遣、审查、返工、整合   │
└──────────────────────┬───────────────────────┘
                       │ AgentArts invocation API
┌──────────────────────▼───────────────────────┐
│ 智能体层：Huawei Cloud AgentArts             │
│ 总指挥、部门 Agent、队 Agent、审查、整合     │
│ MCP / Skills / Knowledge / Models / Memory   │
└──────────────────────┬───────────────────────┘
                       │ AgentOps traces / metrics
┌──────────────────────▼───────────────────────┐
│ 证据层：AgentOps + Agent Team Event Log      │
│ 调用链、模型、Token、运行状态、施工记录     │
└──────────────────────────────────────────────┘
```

## 3. 组件职责

### 3.1 AgentArts

AgentArts 必须承担：

- Agent 构建与配置。
- 单 Agent、工作流和多 Agent 编排。
- Runtime 托管与 API 调用。
- 模型和 MaaS 接入。
- 工具、MCP 和 Skill 编排。
- 知识库和记忆。
- AgentOps 运行日志、调用链和评估。
- 部署后的 Agent 版本管理。

AgentArts 中建议存在以下资产：

| AgentArts 资产 | Agent Team 对应概念 |
|---|---|
| 总指挥 Agent 或主工作流 | Commander |
| 设计 Agent / 工作流 | Design Department |
| 工程 Agent / 工作流 | Engineering Department |
| 内容 Agent | Content Team |
| 前端 Agent | Frontend Team |
| 后端 Agent | Backend Team |
| 审查 Agent / 工作流 | Team Review + Department Review |
| 整合 Agent / 工作流 | Department Integration + Project Integration |
| 自定义 MCP | 任务状态、施工记录、证据、契约校验 |
| 知识库 | 设计规范、技术栈规范、验收标准 |
| Skill | 需求访谈、任务拆解、代码审查、整合检查 |

### 3.2 Agent Team Governance Service

治理服务必须承担：

- 项目生命周期和状态机。
- 用户需求确认和一次方案审批。
- 自适应部门与队派遣。
- 任务包生成和写入范围控制。
- 跨队设计规范、接口契约和数据结构契约。
- 三次审查：
  1. 队内自检。
  2. 部门审查。
  3. 总指挥终审。
- 两次整合：
  1. 部门内多队成果整合。
  2. 跨部门项目整合。
- 返工路由和重试上限。
- 施工记录、决策记录和验收证据。
- 对 Dashboard 提供只读快照和 SSE 事件流。

治理服务可以部署在：

- AgentArts 支持的高代码运行时；
- AgentArts 可调用的华为云容器或函数服务；
- 比赛演示阶段的独立 Web 服务，但核心 Agent 调用必须真实发生在 AgentArts。

最终比赛版本优先选择第一种；如果平台环境暂不支持现有 TypeScript 服务直接托管，则保留薄 Web 服务并通过标准 API 调用 AgentArts。该降级方案必须在架构图和答辩中如实说明。

### 3.3 Mission Control

Dashboard 负责：

- 展示项目目标和当前阶段。
- 展示总指挥、部、队三级组织。
- 展示任务状态和当前负责人。
- 展示三次审查、两次整合质量关卡。
- 展示 AgentArts trace、runtime、agent、model、token 和运行证据。
- 展示施工记录、决策、风险和最终交付物。
- 提供方案确认和最终验收入口。

Dashboard 不负责：

- 保存模型密钥。
- 直接编排 Agent。
- 直接访问未授权项目文件。
- 展示隐藏推理。
- 作为插件运行的必要依赖。

## 4. 推荐运行模式

### 模式 A：AgentArts 原生多 Agent

适用于初赛 Demo 和早期连通验证：

```text
Web UI -> AgentArts multi-agent application -> role agents -> MCP tools
```

优点：

- 上线快。
- 平台能力展示直接。
- 容易生成 AgentOps 调用链。

缺点：

- 复杂项目状态和返工规则受平台编排能力限制。
- Agent Team 的自主技术贡献容易被弱化。

### 模式 B：混合治理架构

最终参赛采用：

```text
Web UI
  -> Agent Team governance service
  -> AgentArts Commander / Department / Team agents
  -> MCP state + evidence tools
  -> AgentOps
  -> SSE back to Web UI
```

优点：

- 核心智能体真实运行在 AgentArts。
- 项目管理、审查和整合由我们自己的代码控制。
- 可以把 Trace、任务和最终交付物串成完整证据链。
- 能回答“为什么不用一个 Agent 或平台自带编排就够了”。

缺点：

- 联调工作更多。
- 需要处理 AgentArts 认证、超时、重试和结果归一化。
- 需要证明治理服务不是一个绕过 AgentArts 的外部壳。

## 5. AgentArts 调用边界

具体 API 路径和认证字段以开通后的 AgentArts 实例和官方 API 文档为准。适配器不得把路径硬编码在业务代码中。

建议配置：

```json
{
  "baseUrl": "https://<agentarts-endpoint>",
  "invocationPath": "/v1/agents/<agent-id>/invocations",
  "apiKeyEnv": "AGENTARTS_API_KEY",
  "timeoutMs": 120000
}
```

请求必须携带：

- `taskId`
- `workflowId`
- `prompt`
- `projectContext`
- `department`
- `team`
- `writeScope`
- `acceptance`
- `consistencyContracts`
- `evidenceRequirements`

响应必须归一化为：

```json
{
  "taskId": "T-001",
  "status": "completed",
  "summary": "...",
  "changedFiles": ["src/page.tsx"],
  "evidence": ["artifact:..."],
  "decisions": ["..."],
  "risks": [],
  "agentArts": {
    "agentId": "...",
    "runtimeId": "...",
    "traceId": "...",
    "model": "...",
    "usage": {}
  }
}
```

遇到超时、限流、5xx、无效 JSON 或未完成的 Agent 调用时，治理服务必须记录失败事件并按策略重试，不能把未验证结果标记为完成。

## 6. 项目与 Agent 的上下文隔离

每个项目拥有独立：

- `projectId`
- 项目根目录或工作空间
- 需求与方案版本
- 任务包
- 设计规范
- 接口契约
- 事件日志
- 证据索引
- AgentArts trace 索引

每个 Agent 只能读取任务包允许的输入，只能写入 `writeScope` 指定范围。

同级 Agent 不共享自由聊天上下文，只共享显式契约和产物：

- 设计 token 和组件规范。
- API schema。
- 数据模型。
- 文件边界。
- 验收标准。
- 依赖版本。
- 变更记录。

## 7. 三次审查与两次整合

### 审查

1. 队内自检：队 Agent 按验收标准核对自身产物。
2. 部门审查：部门 Agent 检查多个队是否满足统一契约。
3. 总指挥终审：总指挥检查全项目是否满足用户方案和交付标准。

### 整合

1. 部门整合：合并同部门多队产物，解决文件、接口和风格冲突。
2. 项目整合：把各部门产物合成最终可运行项目。

审查失败必须回到责任队或责任部门，不能直接跳过。

## 8. 关键指标

- 首次可运行版本时间。
- 项目总交付时间。
- 用户介入次数。
- 审查通过率。
- 返工次数。
- 跨队风格一致性评分。
- 接口契约通过率。
- Token 和云资源成本。
- 复现成功率。
- 与单 Agent 基线的效率和质量对比。

## 9. 不可接受的做法

- 用静态页面冒充可交互 Demo。
- 只在本地运行 Agent，却声称部署在 AgentArts。
- 用伪造的 trace 或截图证明运行。
- 把隐藏模型推理原样写入日志。
- 将 API Key 写进前端、仓库或事件日志。
- 把第三方开源项目简单改壳后参赛。
