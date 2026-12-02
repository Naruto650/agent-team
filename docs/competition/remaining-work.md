# 剩余工作清单

> 记录日期：2026-12-02
>
> 当前基线：十节点 fail-closed 项目装配已真实部署并通过生产 API 返回
> `__GATE_PASS__`，trace 为 `a490826363f061bcfff862ddad14dcf`。
> 这是设计级 PASS：`runtime_validation=not_run`、
> `artifact_validation=not_provided`、`final_artifact_hash=not_provided`。

## 结论

工程底座和初赛主业务链路已经完成初版；距离“可提交的初赛作品”还差
P0 项，距离“完整生产版”还差 P1/P2 项。P0 是初赛关键路径，P1 不阻塞初赛。

## P0：初赛必须完成

| 序号 | 工作项 | 预计工期 | 完成标准 |
|---|---|---:|---|
| P0-1 | 真实产物验收闭环 | 2–3 天 | 🟡 本地已完成：真实小作品、build/test、运行时检查和 artifact hash 均已产出；生产 AgentArts trace 仍需用新门禁重跑后回填 |
| P0-2 | 生产 trace 接入 Mission Control | 0.5–1 天 | 面板显示真实 trace `a490826363f061bcfff862ddad14dcf`、execution、PASS 状态和调用链 |
| P0-3 | 量化指标与单 Agent 对比 | 1–2 天 | ✅ 已完成：指标快照 + 3 次真实单 Agent 基线；单 Agent 3/3 通过门禁但 0/3 独立审查 |
| P0-4 | Agent 设计方案文档 | 1–2 天 | 场景定义、三级组织、编排思路、工作流架构、模型/资产选择、审查与印章机制 |
| P0-5 | 作品信息表、简介与团队介绍 | 1 天 | 按官方模板完成 Word/表单，内容与仓库证据一致 |
| P0-6 | 作品介绍 PPT、架构图与关键截图 | 1–2 天 | 10–15 页，讲清问题、方案、AgentArts 使用、创新点和证据 |
| P0-7 | 3–5 分钟 Demo 视频与备用录屏 | 1–2 天 | 视频能证明系统真实运行在 AgentArts 上，包含生产 PASS 和 trace |
| P0-8 | 提交自检与合规 | 0.5–1 天 | 文件命名/模板合规；API Key 不入库；不夸大未完成能力；非开发成员按步骤复现一次 |

P0 合计约 8–11 个工作日；压缩到 6–8 天时，P0-3 和 P0-6 需要并行。

### P0-1 当前进展（2026-12-02）

- ✅ 已产出 `examples/campus-book-market`：前端、Node HTTP API、7 项 vitest 测试。
- ✅ 真实执行 build、7 项测试和 6 项 HTTP 运行时检查，全部通过。
- ✅ Artifact hash：`sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`（5 个文件，25,563 bytes）。
- ✅ 更新后的最终门禁已用真实 acceptance 值完成本地 replay，返回 `__GATE_PASS__`，并保留真实 `runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash`、`execution_status=executed`。
- 🚫 生产 trace 仍是设计级 PASS：`runtime_validation=not_run`、`artifact_validation=not_provided`、`final_artifact_hash=not_provided`。必须在 AgentArts 重新部署更新后的门禁并用真实 acceptance 值重跑，才能把生产输出字段改为真实值。
- 证据：`docs/competition/evidence/2026-12-02-artifact-acceptance.md`、`docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json`、`docs/competition/evidence/artifact-acceptance/final-gate-replay-2026-12-02.json`。

### P0-3 当前进展（2026-12-02）

- ✅ 已生成 `docs/competition/metrics.md` 和 `docs/competition/evidence/metrics-2026-12-02.json`。
- ✅ 已完成 3 次真实单 Agent 基线：`deepseek-v4.1-flash`，OpenAI 兼容接口，温度 0。
- ✅ 单 Agent 3/3 通过确定性最终门禁；中位耗时 9,523 ms，中位 total token 3,794。
- ✅ 单 Agent 的独立审查为 0/3，治理判定为 `fail_self_review`。
- ✅ 关键发现：门禁本身不能区分自审和独立审查；必须结合执行身份、provenance 和真实独立节点，这与 P1-2/P1-1 直接相关。
- ✅ 证据：`docs/competition/evidence/2026-12-02-single-agent-baseline.md`、`docs/competition/evidence/single-agent-baseline-2026-12-02.json`。

## P1：强烈建议，但不阻塞初赛

| 序号 | 工作项 | 预计工期 | 说明 |
|---|---|---:|---|
| P1-1 | 12 个 AgentStudio 资产原生调用 | 3–5 天 | 当前仍由 LLM 角色节点承载队身份；平台导入/原生 Agent 节点有风险，需准备桥接或边界说明兜底 |
| P1-2 | 队/部门印章确定性校验 | 2–3 天 | 把 LLM 自报 PASS 进一步收紧为 Code 校验；项目级最终门禁已是确定性的 |
| P1-3 | MCP ARM64 镜像与 AgentArts 绑定 | 2–3 天 | 需要 Docker 环境；不做时必须在材料中明确边界 |
| P1-4 | 完整部门流程 15 分钟内 | 3–5 天 | 当前用 bounded-stage 分阶段规避；决赛演示可继续使用分阶段方案 |

## P2：中国总决赛前完成

| 序号 | 工作项 | 预计工期 |
|---|---|---:|
| P2-1 | 在线可交互 Demo 页面 | 3–5 天 |
| P2-2 | 决赛答辩 PPT、完整设计文档和英文材料 | 3–5 天 |
| P2-3 | 社区分享帖、部署复现说明和现场故障预案 | 1–2 天 |

## 建议的 10 天排期

| 天 | 工作 |
|---|---|
| D1–D3 | P0-1 真实产物验收 + P0-2 trace 接入 |
| D4–D5 | P0-3 指标对比 + P0-4 Agent 设计方案 |
| D6–D7 | P0-5 信息表 + P0-6 PPT/架构图 |
| D8–D9 | P0-7 Demo 视频 + 备用录屏 |
| D10 | P0-8 合规/复现/缓冲 |

## 赛程边界

- 初赛：2026-12，不要求在线 Demo，但视频必须证明系统真实运行在 AgentArts 上。
- 中国总决赛：2027-03，要求可访问、可交互的 Demo。
- 学校可能有早于官网的内部截止时间，需单独确认。

## 真值边界

- ✅ 生产调用、trace、十节点项目装配和确定性最终门禁均已真实执行。
- ✅ 生产 PASS 的业务 token 为 `__GATE_PASS__`，四部门均验证通过。
- 🚫 `runtime_validation=not_run`、`artifact_validation=not_provided`、
  `final_artifact_hash=not_provided`，不能宣称真实测试、部署或最终产物验收完成。
- 🚫 12 个 AgentStudio 资产直接调用、MCP ARM64 smoke 和完整在线 Demo 仍未完成。

## 下一步

P0-1 本地闭环和 P0-3 基线已完成；下一步是把更新后的十节点门禁重新部署到 AgentArts，
用真实 acceptance 值重跑生产调用并回填生产 trace。之后继续 P0-5～P0-8 的比赛材料。
