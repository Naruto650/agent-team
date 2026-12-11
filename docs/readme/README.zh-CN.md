# 护廷十三队

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队是面向 **第十一届华为 ICT 大赛创新赛 · 赛题 2：基于华为云 AgentArts 智能体开发平台的 Agent 设计和应用** 的多智能体软件交付治理平台。

AgentArts 负责智能体的构建、编排、运行和观测；护廷十三队负责把这些 Agent 组织成真实软件交付团队。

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
- 每个生产责任 Agent 必须遵守 **方案提交 → 审查部独立审查 PASS → 执行 → 施工记录/产物提交 → 独立产物审查**。
- 总指挥、激活业务部、激活队和整合操作者都有方案审查与产物审查。
- 每个激活业务部的部门整合由审查部复审并盖章；项目整合也由审查部复审并盖章。
- 整合输入必须带有效印章，印章绑定方案、记录、验收标准和产物哈希。
- 总指挥终审只验证全部印章、证据和最终交付，不替代审查部复审。
- 方案、记录、验收标准或产物修改后，旧印章及下游整合印章自动失效。
- 审查失败直接回原责任 Agent。
- 返工预算由总指挥控制；只有返工超限才进入 `blocked`，随后进入 `commander_review`。
- `waiting_for_user`、`escalated` 和 `failed_transport` 与 `blocked` 分开表示。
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

AgentArts 是运行和编排主平台，护廷十三队是项目治理模型。Dashboard 可选且只读。

## 当前状态

- 稳定基线：`v20261124234841`，保留用于回退。
- 扁平 18 节点并行原型：`v20261125030544`，验证了 AgentArts 并行扇出，但不符合最终组织模型。
- **历史设计级 PASS**：较早的十节点生产调用返回 `__GATE_PASS__`，trace 为 `a490826363f061bcfff862ddad14dcf`，execution 为 `244377f7-bf75-4ea4-9385-018f94ac2455`，但字段仍是 `runtime_validation=not_run`、`artifact_validation=not_provided`、`final_artifact_hash=not_provided`。
- **生产验收 PASS 与 trace**：更新后的门禁 `v20261202-acceptance-gate-v2` 已部署到现有 IAM 运行时，并使用真实 `artifact_acceptance` 输入重跑；execution 为 `aeca7c20-0760-4c3b-acc2-c339223c9674`，trace 为 `be16c486622053c271a656b41c1fde56`，生产输出为 `runtime_validation=passed`、`artifact_validation=passed`、真实 artifact hash 和 `execution_status=executed`。
- **P0-1 真实产物验收**：`examples/campus-book-market` 通过 build、7 项测试和 6 项 HTTP 运行时检查，产物 hash 为 `sha256:9191f88b...`；本地门禁回放和生产重跑均已完成。
- **P0-2 Mission Control**：生产 Trace 面板已展示新 trace、execution、PASS 状态、真实验证值、span 统计和十节点调用链。
- **P0-3 量化指标**：`docs/competition/metrics.md` 已记录生产指标和 3 次 `deepseek-v4.1-flash` 单 Agent 基线；单 Agent 3/3 通过门禁但 0/3 独立审查，说明门禁本身不能证明独立性。
- **P0-4 Agent 设计方案**：`docs/competition/agent-design.md` 已按初赛提交稿完成。
- **ZCode 已移除**：ZCode adapter、plugin 和 marketplace 已于 2026-12-02 从当前树删除；Codex 是唯一保留的本地开发 adapter。
- 控制台试运行不等于生产 trace；生产 trace 需要部署和真实运行时调用。

## 快速开始

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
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
- [AgentArts V7 操作手册](../competition/agentarts-v7-runbook.md)
- [剩余工作与 P0 优先级](../competition/remaining-work.md)
- [Agent 设计方案](../competition/agent-design.md)
- [比赛量化指标](../competition/metrics.md)
- [P0-1 真实产物验收](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [单 Agent 基线](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [历史稳定基线 / V6 操作手册](../competition/agentarts-demo-runbook.md)（仅历史）
- [工作流协议](../protocol/workflow.md)
- [开发与提交记录](../competition/development-record.md)
- [比赛证据](../competition/evidence/README.md)
- [参赛材料清单](../competition/submission-checklist.md)

## 历史材料

旧 Codex/ZCode 验收记录保留在 [`docs/legacy`](../legacy/README.md) 中，仅用于历史追溯。已完成的旧实施计划、旧 operating model 和旧 PRODUCT 文档已从当前树中移除，避免与新策划案竞争定义。

英文 [README](../../README.md) 是主要入口，本中文版本与主策划案同步更新。
