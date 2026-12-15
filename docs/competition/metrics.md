# 比赛量化指标（2026-12-02）

> 本文件由 `scripts/collect-competition-metrics.mjs` 从仓库证据生成。它是比赛材料用的指标快照，不是新的生产运行。

## 结论

- 十节点项目装配生产结果：`__GATE_PASS__`，四部门均通过，`topology_validation=passed`。
- 生产 trace：`be16c486622053c271a656b41c1fde56`，execution `aeca7c20-0760-4c3b-acc2-c339223c9674`，10 个 span（3 个 LLM span）。
- 项目装配单次耗时：60.503s。
- 四部门归档阶段耗时之和：555s；加上项目装配后为 615.503s。它们不是同一条端到端运行，不能当作单次全流程延迟。
- 审查覆盖：团队计划审查 12/12，团队产物审查 12/12，部门整合审查 4/4，项目整合/终审 1/1、1/1。
- 印章：12 个 PlanStamp、12 个 ArtifactStamp、4 个部门 IntegrationStamp、1 个项目 ArtifactStamp、1 个项目 IntegrationStamp，合计 30。
- 真实产物验收：`available`，最终 hash `sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`。
- 单 Agent 基线：3/3 门禁 PASS，0/3 独立审查；中位 9,523 ms、3,794 total tokens；治理判定 `fail_self_review`。
- 生产 trace 真值边界：`runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`。这是 P0-1 生产 acceptance PASS；四部门历史 backlog 和 unresolved risks 仍未关闭。
- 两条证据链：生产 trace 的 hash 是 `sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`；本地真实产物验收的 hash 是 `sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`。两者一致，说明生产门禁确实接收了本地验收 hash。

## 生产运行

| 指标 | 值 |
|---|---|
| Trace ID | `be16c486622053c271a656b41c1fde56` |
| Execution ID | `aeca7c20-0760-4c3b-acc2-c339223c9674` |
| Session ID | `atprodaccept--519c26fsid4ksw3` |
| Workflow | AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native |
| Workflow resource | `4d4f2317-5485-4d89-8216-4f5cd279ddad` |
| HTTP 状态 | 200 |
| 响应大小 | 12008 bytes |
| 开始/结束 | 2026-12-02T10:44:55.146Z / 2026-12-02T10:45:55.649Z |
| 耗时 | 60503 ms |
| Trace 状态 | STATUS_CODE_OK |
| Span | 10（LLM 3） |
| 模型服务 | `bce90276-6fb5-43f7-ab7c-4571c654d093` |

## 四部门阶段运行

| 部门 | 耗时 | 模型 | Execution ID | 门禁 |
|---|---:|---|---|---|
| beautification | 179s | glm-5.3-flash | `53b386d2-7230-40c4-ae9d-99251c6aa32f` | __GATE_PASS__ |
| development | 120s | deepseek-v4.1-flash | `36d3b63f-8ebe-4f60-87cb-f202cd038793` | __GATE_PASS__ |
| quality | 127s | deepseek-v4.1-flash | `0058ffdb-a816-4f40-81a5-1af7f2c8c689` | __GATE_PASS__ |
| maintenance | 129s | deepseek-v4.1-flash | `cf0c2e00-8572-4fa3-bf4e-6de7f1c6eea2` | __GATE_PASS__ |

> 四部门是分别归档的阶段运行，不是一条连续的生产流水线；模型也不完全一致。Beautification 使用 GLM，其余三个部门使用 DeepSeek。汇总耗时只能作为工作量参考。

## 审查与印章

| 部门 | PlanStamp | ArtifactStamp | 部门 IntegrationStamp | Backlog | 风险 |
|---|---:|---:|---|---:|---:|
| beautification | 3 | 3 | `IS-BEAUTIFICATION-DEMO-1` | 5 | 3 |
| development | 3 | 3 | `IS-DEVELOPMENT-DEMO-1` | 5 | 3 |
| quality | 3 | 3 | `IS-QUALITY-DEMO-1` | 5 | 3 |
| maintenance | 3 | 3 | `IS-MAINTENANCE-DEMO-1` | 5 | 3 |

印章总数：30。

这里只做标识级证据：检查归档印章是否存在、是否符合预期 ID；本快照没有把印章与真实产物字节做密码学校验。

## Backlog 与风险

- 部门 verification backlog：20 项。
- 最终输出汇总 verification backlog：20 项。
- 部门 unresolved risks：12 项。
- 最终输出风险组：4 组，风险 ID 12 个，其中 advisory 组 0 组。

## Token 经济 A/B

同一 Agent、同一模型、同一提示词的单轮对照：

| 指标 | 基线 | 规则版 | 变化 |
|---|---:|---:|---:|
| 输入 token | 425 | 532 | +25.18% |
| 输出 token | 1347 | 419 | -68.89% |
| 总 token | 1772 | 951 | -46.33% |
| 耗时 | 11.22s | 4.98s | -55.61% |

Single-run same-agent A/B under one model and one prompt. The result is preliminary, not a statistical benchmark. Both versions retained the same Skill binding; only the inline token-economy prompt changed.

这是单轮对照，不是统计显著性实验，也不能承诺所有任务固定节省 46%。

## 真实产物验收

- 状态：`available`。
- 产物：campus-book-market。
- 最终 hash：sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b。
- runtime validation：passed。
- artifact validation：passed。

> 这是独立的本地产物验收证据，不是 AgentArts 生产工作流的同一次运行。生产 trace 的 `final_artifact_hash` 仍为 `sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`；两者不能混写。


## 单 Agent 基线

状态：`single_agent_baseline=completed`。

真实单 Agent 基线已完成；结果用于说明单 Agent 能模仿输出但不能提供独立审查。


### 结果

- 运行次数：3。
- 门禁 PASS：3/3。
- 独立审查：0/3。
- 中位耗时：9,523 ms（min 9,069 / max 11,493）。
- 中位 total token：3,794（min 3,665 / max 3,807）。
- 治理判定：Even if the deterministic gate accepts the single-agent output, the same agent produced the project review and Commander validation, so the governance verdict is fail_self_review. It cannot replace independent review.

> 关键发现：单 Agent 3 次都能通过确定性门禁，因为它可以照着 schema 输出 reviewer/Commander 字段；门禁本身不能证明审查独立性。治理层的价值必须建立在真实执行身份、provenance 和独立审查之上，而不能只靠输出格式。


### 协议

- 任务：把同样的四份部门整合审查 JSON 交给一个模型，让它在一次调用中同时产出项目整合审查和总指挥最终验证，不经过治理工作流节点，也没有独立审查。
- 同模型规则：必须与被比较治理运行使用同一模型/服务，不能拿不同模型或不同提示词做对比。
- 输出契约：输出一个 JSON 对象，字段包括 stage、decision、reviewed_project_integration_stamp_id、input_project_artifact_stamp_id、validated_departments、topology_validation、runtime_validation、artifact_validation、final_artifact_hash、verification_backlog、unresolved_risks、execution_status。
- 重复次数：3 次，报告中位数和 min/max。

### 评估项

- 用同一套确定性最终门禁代码检查单 Agent 输出。
- 记录通过/失败，以及每一个缺失、错误或伪造的印章/证据字段。
- 记录耗时、输入 token、输出 token 和总 token。
- 至少重复 3 次，报告中位数与 min/max；不能把单次运行当成普适结论。
- 单 Agent 自报 PASS 但没有独立审查印章时，应视为治理失败，而不是成功。

### 对照表

| 指标 | 治理层 | 单 Agent |
|---|---|---|
| final_gate_decision | __GATE_PASS__ | 3/3 PASS |
| independent_project_review_stamp | PIS-FOUR-DEPT-DEMO-1 | none (self-review) |
| plan_stamp_count | 12 | 0 (single call) |
| artifact_stamp_count | 12 | 0 (single call) |
| duration_ms | 60503 | 9523 |
| total_tokens | trace 摘要未提供 | 3794 |

### 运行命令

请求模板：`docs/competition/evidence/single-agent-baseline-request-2026-12-02.json`。

```powershell
$env:BASELINE_API_KEY = "<set outside repo>"; $env:BASELINE_BASE_URL = "<openai-compatible-base-url>"; $env:BASELINE_MODEL = "deepseek-v4.1-flash"
curl.exe "$env:BASELINE_BASE_URL/chat/completions" -H "Authorization: Bearer $env:BASELINE_API_KEY" -H "Content-Type: application/json" --data-binary "@docs/competition/evidence/single-agent-baseline-request-2026-12-02.json"
```

> 必须先由用户在自己的 shell 中设置 `BASELINE_API_KEY`。不要把 Key 写入仓库、请求文件、日志或截图。

## 真值边界

本快照包含 2026-12-02 P0-1 生产 acceptance trace、真实部门阶段证据和真实 artifact acceptance 记录。四部门阶段和项目装配是彼此独立的运行，其耗时不是单次端到端延迟。生产 trace 的 runtime/artifact/hash 字段以 businessResult 为准；四部门历史 verification backlog 和 unresolved risks 仍保留。 P0-1 真实产物验收已单独关联；以其自身证据文件为准。 单 Agent 基线 3 次均通过确定性门禁，但均为同一模型自审；这说明门禁本身不能证明独立审查，必须结合执行身份和 provenance 才有意义。

## 证据来源

- `docs/competition/evidence/bounded-stage-execution/final-acceptance-trace-2026-12-02.json` — `5915b045d93730bd389c39ece6fc2342b7e14ea7befab4ecd6f69bc3ab18d4b6`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/final-acceptance-output-2026-12-02.json` — `3afed9fe3eabfbbb4147413a7883fe4fe0e1d68e33d92aaf79e6be6b4f0f6730`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/project-assembly-run.json` — `250df1c170b65f0e786e118c055f4024d5ee00d416c3a5e9f5eef9e69df6583f`
- `docs/competition/evidence/agentarts-team-token-economy.json` — `1fefff376b59488cf731d9d75b5803721db63dc0f1a2ab6c5e734b373e51ea2e`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/beautification.json` — `1366315478a12db651ae3ad360e1bed6fdc4a73e45030222302d24691198482e`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/development.json` — `24eae309a3077892e97352fb0d304f10fbe0baa0641d26fde1628ea12172f81f`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/quality.json` — `a5fa42f51190ae74d3036bdf7677abbf7663e13deef75cd65b1456ded88f5402`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/maintenance.json` — `e557b20d11b7936f22456dfef9ce2c7d668ef6caed71d8525823d610cd6b7e09`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/beautification-run.json` — `05e679366c7bff3d3aef32ebb8013396847cf64a68bdc184860aab709c51c348`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/development-run.json` — `8e3293824d6c8b9b36dbfc6d3bea7be8fb4339a926c06100acd8b50a37a5a7c3`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/quality-run.json` — `b4f62c1d008683f5abfe4d80c8a47028b67828cdd8a9912190f5f728e49cd23f`
- `docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/maintenance-run.json` — `e8ea85ebb96b58a30fbc1fba9500a81bce42c5cc0f0c2873686ee72dc2c1062b`
- `docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json` — `0d6ef20bbdb5238b9cc7c3789ce19da5a63bed70f80be8d17394dc767d9ebe4f`
- `docs/competition/evidence/single-agent-baseline-2026-12-02.json` — `b2439c41af4f61710084ab81c0912ad10ab883584b43ea82be8f2781468a2f7b`
