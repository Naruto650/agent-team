# 护廷十三队计划与剩余工作（P0 / P1 / P2）

> **文档定位：** 这是比赛执行计划，不是产品策划案。它回答三个问题：
> 现在做到哪了、下一步做什么、什么必须先做。
>
> **最后更新：** 2026-12-14
>
> **当前基线：** 十节点 fail-closed 项目装配已部署到现有 IAM 运行时，并使用真实
> `artifact_acceptance` 输入完成生产重跑。生产 execution
> `aeca7c20-0760-4c3b-acc2-c339223c9674`、trace
> `be16c486622053c271a656b41c1fde56`；业务结果 `__GATE_PASS__`，
> `runtime_validation=passed`、`artifact_validation=passed`、
> `final_artifact_hash=sha256:9191f88...`、`execution_status=executed`。
> 初赛 6 件材料已于 2026-12-13 18:16:05 按官网命名规则打包上传。

## 1. 一句话结论

工程底座、初赛主业务链路和初赛材料均已完成。P0-1～P0-8 全部完成，
作品信息表、PPT、Demo 视频、非开发成员独立复现记录和提交自检材料已按
官网命名规则打包，于 2026-12-13 18:16:05 上传。当前进入“等待初赛评审结果”阶段。

P1 不阻塞初赛，P2 面向中国总决赛；P1/P2 的能力缺口不因初赛提交而视为完成。

## 2. 状态总览

| 级别 | 含义 | 当前状态 |
|---|---|---|
| P0 | 初赛必须完成 | ✅ 8/8 完成；初赛材料已于 2026-12-13 18:16:05 上传 |
| P1 | 强烈建议，不阻塞初赛 | ⏳ 未开始；其中 P1-2 因单 Agent 基线发现而优先级上升 |
| P2 | 中国总决赛前完成 | ⏳ 未开始 |

## 3. P0：初赛必须完成

| 序号 | 工作项 | 状态 | 预计工期 | 完成标准 / 当前说明 |
|---|---|---|---:|---|
| P0-1 | 真实产物验收闭环 | ✅ | 2–3 天 | 本地真实产物 + 生产重跑均完成；生产 trace 已回填 `runtime_validation=passed`、`artifact_validation=passed`、真实 artifact hash 和 `execution_status=executed` |
| P0-2 | 生产 trace 接入 Mission Control | ✅ | 0.5–1 天 | 面板显示真实 trace `be16c486622053c271a656b41c1fde56`、execution `aeca7c20-0760-4c3b-acc2-c339223c9674`、PASS 状态、span 统计和十节点调用链 |
| P0-3 | 量化指标与单 Agent 对比 | ✅ | 1–2 天 | 指标快照 + 3 次真实单 Agent 基线；单 Agent 3/3 通过门禁但 0/3 独立审查 |
| P0-4 | Agent 设计方案文档 | ✅ | 1–2 天 | `docs/competition/agent-design.md` 已完成，覆盖场景、组织、编排、模型/资产、审查印章和真值边界 |
| P0-5 | 作品信息表、简介与团队介绍 | ✅ | 1 天 | 官方模板 6 页，团队合照已插入；按官网规则命名 |
| P0-6 | 作品介绍 PPT、架构图与关键截图 | ✅ | 1–2 天 | 18 页；覆盖问题、方案、AgentArts 使用、创新点和证据 |
| P0-7 | 3–5 分钟 Demo 视频与备用录屏 | ✅ | 1–2 天 | 3 分 44 秒；1920×1080、25fps；证明真实 AgentArts 运行 |
| P0-8 | 提交自检与合规 | ✅ | 0.5–1 天 | 自检报告、账号路径脱敏和李荣浩签字复现记录已完成并随包提交 |

P0 合计约 8–11 个工作日；P0-1～P0-8 已全部完成并提交。

### 3.1 P0-1 当前进展

- ✅ 已产出 `examples/campus-book-market`：前端、Node HTTP API、7 项 vitest 测试。
- ✅ 真实执行 build、7 项测试和 6 项 HTTP 运行时检查，全部通过。
- ✅ Artifact hash：`sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`（5 个文件，25,563 bytes）。
- ✅ 十节点最终门禁已升级为接受真实 `runtime_validation=passed`、`artifact_validation=passed`、真实 `sha256:` hash 和 `execution_status=executed`，同时保留 fail-closed 一致性校验；本地 replay 返回 `__GATE_PASS__`。
- ✅ 更新后的门禁已发布为 `v20261202-acceptance-gate-v2` 并部署到现有 IAM 运行时；生产重跑使用真实 `artifact_acceptance` 输入，返回 `__GATE_PASS__`。
- ✅ 生产 execution：`aeca7c20-0760-4c3b-acc2-c339223c9674`；trace：`be16c486622053c271a656b41c1fde56`；HTTP 200；10 个 span、3 个 GLM LLM span。
- ✅ 生产输出：`runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`、`execution_status=executed`、`validation_source=artifact_acceptance`。
- 🚫 这不代表四部门历史 verification backlog 已全部执行；20 个 backlog 项和 unresolved risks 仍保留。
- 证据：`docs/competition/evidence/2026-12-02-artifact-acceptance-production-pass.md`、`docs/competition/evidence/bounded-stage-execution/final-acceptance-trace-2026-12-02.json`、`docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/acceptance-production-2026-12-02.sse.txt`。

### 3.2 P0-2 当前进展

- ✅ Mission Control 新增只读“生产 Trace”面板。
- ✅ 展示真实 trace `be16c486622053c271a656b41c1fde56`、execution `aeca7c20-0760-4c3b-acc2-c339223c9674`、session、PASS 状态、10 个 span（3 个 LLM span）和十节点调用链。
- ✅ 显示真实 `runtime_validation=passed`、`artifact_validation=passed`、artifact hash 和 `execution_status=executed`。
- 证据：`apps/dashboard/data/agentarts-production-trace.json`、`apps/dashboard/test/production-trace.test.ts`。

### 3.3 P0-3 当前进展

- ✅ 已生成 `docs/competition/metrics.md` 和 `docs/competition/evidence/metrics-2026-12-02.json`。
- ✅ 已完成 3 次真实单 Agent 基线：`deepseek-v4.1-flash`，OpenAI 兼容接口，温度 0。
- ✅ 单 Agent 3/3 通过确定性最终门禁；中位耗时 9,523 ms，中位 total token 3,794。
- ✅ 单 Agent 的独立审查为 0/3，治理判定为 `fail_self_review`。
- ✅ 关键发现：门禁本身不能区分自审和独立审查；必须结合执行身份、provenance 和真实独立节点，这与 P1-2/P1-1 直接相关。
- ✅ 证据：`docs/competition/evidence/2026-12-02-single-agent-baseline.md`、`docs/competition/evidence/single-agent-baseline-2026-12-02.json`。

### 3.4 P0-4 当前进展

- ✅ `docs/competition/agent-design.md` 已完成，按初赛提交稿组织。
- ✅ 覆盖场景定义、真实痛点、三级组织、四业务部 + 两横切部、编排思路、模型/资产选择、审查与印章机制、证据链和真值边界。

## 4. P1：强烈建议，但不阻塞初赛

| 序号 | 工作项 | 状态 | 预计工期 | 说明 |
|---|---|---|---:|---|
| P1-1 | 12 个 AgentStudio 资产原生调用 | ⏳ | 3–5 天 | 当前仍由 LLM 角色节点承载队身份；平台导入/原生 Agent 节点有风险，需准备桥接或边界说明兜底 |
| P1-2 | 队/部门印章确定性校验与执行身份 | ⏳ | 3–5 天 | 单 Agent 基线证明“输出 schema + 最终门禁”不足以证明独立审查；需要 execution identity、provenance 和 Code 校验 |
| P1-3 | MCP ARM64 镜像与 AgentArts 绑定 | ⏳ | 2–3 天 | 需要 Docker 环境；不做时必须在材料中明确边界 |
| P1-4 | 完整部门流程 15 分钟内 | 🟡 | 3–5 天 | 当前用 bounded-stage 分阶段规避；决赛演示可继续使用分阶段方案 |

> P1-2 的优先级因单 Agent 基线结果上升：3 次自审都能通过门禁，说明“独立审查”不能只靠输出格式声明，必须有可验证的执行身份和 provenance。

## 5. P2：中国总决赛前完成

| 序号 | 工作项 | 状态 | 预计工期 | 说明 |
|---|---|---|---:|---|
| P2-1 | 在线可交互 Demo 页面 | ⏳ | 3–5 天 | 初赛不要求在线 Demo；中国总决赛要求可访问、可交互 |
| P2-2 | 决赛答辩 PPT、完整设计文档和英文材料 | ⏳ | 3–5 天 | 面向 2027-03 中国总决赛 |
| P2-3 | 社区分享帖、部署复现说明和现场故障预案 | ⏳ | 1–2 天 | 包括断网、超时、平台故障的备用方案 |

## 6. 建议排期（从 2026-12-03 起）

> 该排期已于 2026-12-13 执行完毕；保留作为实际工期对照。

| 天 | 工作 |
|---|---|
| D1–D2 | P0-5 作品信息表/简介/团队介绍 + P0-6 PPT 资料准备 |
| D3–D4 | P0-6 PPT、架构图和关键截图 |
| D5–D6 | P0-7 Demo 视频和备用录屏 |
| D7 | P0-8 合规/复现/缓冲 |
| D8–D10 | 缓冲；并行启动 P1-2 执行身份与确定性印章设计 |

## 7. 赛程边界

- 初赛：作品上传截止 **2026-12-15 18:00**（2026-12-04 核验），不要求在线 Demo，但视频必须证明系统真实运行在 AgentArts 上。材料已于 **2026-12-13 18:16:05** 上传；截止前仍可重复上传，最终以最后一次上传版本为准。
- 中国总决赛：2027-03，要求可访问、可交互的 Demo。
- 学校可能有早于官网的内部截止时间，需单独确认。

## 8. 真值边界

- ✅ 生产调用、trace、十节点项目装配和确定性最终门禁均已真实执行。
- ✅ 生产 PASS 的业务 token 为 `__GATE_PASS__`，四部门均验证通过。
- ✅ P0-1 本地真实产物验收和生产重跑均已完成，P0-2/P0-3/P0-4 已完成。
- ✅ P0-5～P0-8 已完成；初赛 zip（6 个文件、16,020,950 bytes）已提交，逐文件 SHA-256 已记录。
- ✅ 生产 trace 已携带 `runtime_validation=passed`、`artifact_validation=passed`、真实 artifact hash 和 `execution_status=executed`。
- ✅ 官网“附件上传”回执已归档：1 条记录、队伍“胧夜月华”、上传时间 `2026-12-13 18:16:05`；账号已打码。
- 🚫 四部门历史 verification backlog 和 unresolved risks 仍保留；不要把 P0-1 闭环等同于所有 backlog 已执行。
- 🚫 单 Agent 3/3 通过门禁不等于治理 PASS；它是 `fail_self_review`。
- 🚫 12 个 AgentStudio 资产直接调用、MCP ARM64 smoke 和完整在线 Demo 仍未完成。

## 9. 相关文档

- [比赛规则总纲](COMPETITION_RULES.md)
- [主策划案 v2.0](../策划案.md)
- [Agent 设计方案](agent-design.md)
- [比赛量化指标](metrics.md)
- [单 Agent 基线](evidence/2026-12-02-single-agent-baseline.md)
- [P0-1 真实产物验收](evidence/2026-12-02-artifact-acceptance.md)
- [初赛提交记录](submission/2026-12-14-初赛提交记录.md)
- [项目进度](../PROGRESS.md)
- [参赛材料清单](submission-checklist.md)
