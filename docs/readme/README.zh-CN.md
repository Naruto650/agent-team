# Agent Team

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

Agent Team 是面向 **第十一届华为 ICT 大赛创新赛 · 赛题 2：基于华为云 AgentArts 智能体开发平台的 Agent 设计和应用** 的多智能体软件项目治理平台。

它不是替代 AgentArts，而是把 AgentArts 上的智能体组织成真正的软件交付团队，并补充项目层能力：

- 总指挥 → 部 → 队三级组织；
- 按项目需要自适应派遣部门与队；
- 明确的任务包和写入范围；
- 统一设计、API 和依赖契约；
- 三次审查、两次整合；
- 施工记录、决策、风险和证据；
- AgentArts 运行时与 trace 关联；
- 可选的 Mission Control 可视化监控台。

## 职责边界

| 层级 | 职责 |
|---|---|
| AgentArts | Agent 构建、编排、运行、模型、工具、知识、MCP/Skills、AgentOps |
| Agent Team | 项目状态机、任务包、派遣、一致性契约、审查、返工、整合、证据链、可视化 |

## 当前状态

仓库已经具备可运行的项目治理基线和 Mission Control 监控台。Codex 和 ZCode runner 作为**历史/本地开发适配器**保留；AgentArts adapter 是当前主线集成目标。

在没有真实 AgentArts endpoint、runtime 和 trace 证据前，不声称已经完成 AgentArts 线上部署。

## 快速开始

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

本地工作流：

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

API Key 只从 `apiKeyEnv` 指定的环境变量读取，不写入 `agentarts.json`。

## 核心文档

- [比赛规则总纲](../competition/COMPETITION_RULES.md)
- [主策划案](../策划案.md)
- [AgentArts 技术架构](../competition/agentarts-architecture.md)
- [执行路线](../competition/roadmap.md)
- [参赛材料清单](../competition/submission-checklist.md)
- [Demo 与效果评估](../competition/demo-and-evaluation.md)
- [AgentArts 接口协议](../protocol/agentarts.md)
- [开发与提交记录](../competition/development-record.md)

## 核心原则

- AgentArts 承载智能体，Agent Team 承载项目。
- 必须显式启动工作流。
- 需求访谈一次问清，方案只确认一次。
- 每个任务必须有写入范围、验收标准和证据。
- 三次审查、两次整合不可跳过。
- 监控台可选，当前版本只读。
- 不在日志或 UI 中暴露 API Key、隐藏推理和敏感数据。
- 不在比赛材料中写未经验证的结论。
