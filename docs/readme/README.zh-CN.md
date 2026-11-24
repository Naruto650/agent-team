# Agent Team

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

Agent Team 是面向 **第十一届华为 ICT 大赛创新赛 · 赛题 2：基于华为云 AgentArts 智能体开发平台的 Agent 设计和应用** 的多智能体软件交付治理平台。

AgentArts 负责智能体的构建、编排、运行和观测；Agent Team 负责把这些 Agent 组织成真实软件交付团队。

## 组织模型

```text
总指挥
├─ 美化部
│  ├─ UI队
│  ├─ UX队
│  └─ 视觉队
├─ 开发部
│  ├─ 前端队
│  ├─ 后端队
│  └─ 数据库队
├─ 质量部
│  ├─ 测试队
│  ├─ 优化队
│  └─ 安全队
├─ 维护部
│  ├─ 部署队
│  ├─ 运维队
│  └─ 迭代队
├─ 审查部（横切）
└─ 整合部（横切）
```

只有三级：**总指挥 → 部 → 队**。审查部和整合部是部级共享能力，不是第四级。

## 不可跳过的规则

- 只有总指挥可以面向用户。
- 队向所属部汇报，部向总指挥汇报。
- 同级 Agent 可以直接沟通，用于契约、接口和一致性对齐。
- 同级沟通不能改变范围、审批状态、验收标准或签发审查印章。
- 每个 Agent 先提交施工方案，再执行，最后提交施工记录和产物。
- 每个 Agent 产物都由审查部独立审查。
- 部门整合和项目整合由整合部执行。
- 整合输入必须带有效 PASS 印章，印章绑定产物哈希。
- 产物修改后旧印章自动失效。
- 审查失败直接回原责任 Agent。
- 返工预算由总指挥控制，超限任务进入 `blocked`。
- 施工方案、施工记录和证据必须持久化并可在 Mission Control 查看。
- 主工作流必须原生运行在 AgentArts；本地 runner 只用于回归测试。

## AgentArts 落地

V7 目标设计使用：

- AgentArts 任务型主工作流和可复用子工作流；
- 总指挥、部、队对应 LLM/Agent 节点；
- 审查子工作流：LLM 语义审查 + Code 节点确定性门禁；
- 整合子工作流：只接收带有效印章的产物；
- Branch 实现 PASS/FAIL；
- Loop 和变量实现有限返工；
- Code 节点计算 SHA-256 并验证印章；
- MCP/HTTP 持久化同级通信、施工方案、施工记录、状态和证据；
- AgentOps 保存运行 trace。

AgentArts 是运行和编排主平台，Agent Team 是项目治理模型。Dashboard 可选且只读。

## 当前状态

- 稳定基线：`v20261124234841`，保留用于回退。
- 扁平 18 节点并行原型：`v20261125030544`，验证了 AgentArts 并行扇出，但不符合最终组织模型。
- V7 目标：按主策划案实现完整的“总指挥 → 四业务部 + 两横切部 → 队”模型。
- 控制台试运行不等于生产 trace；生产 trace 需要部署和真实运行时调用。

## 快速开始

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

本地确定性工作流：

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

AgentArts 配置：

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

不要在仓库、日志或 UI 中保存 API Key、隐藏推理和敏感用户数据。

## 核心文档

- [主策划案 v2.0：唯一执行基线](../策划案.md)
- [比赛规则](../competition/COMPETITION_RULES.md)
- [项目进度](../PROGRESS.md)
- [文档索引](../README.md)
- [AgentArts 技术架构](../competition/agentarts-architecture.md)
- [工作流协议](../protocol/workflow.md)
- [开发与提交记录](../competition/development-record.md)
- [比赛证据](../competition/evidence/README.md)
- [参赛材料清单](../competition/submission-checklist.md)

## 历史材料

旧 Codex/ZCode 验收记录保留在 [`docs/legacy`](../legacy/README.md) 中，仅用于历史追溯。已完成的旧实施计划、旧 operating model 和旧 PRODUCT 文档已从当前树中移除，避免与新策划案竞争定义。

英文 [README](../../README.md) 是主要入口，本中文版本与主策划案同步更新。
