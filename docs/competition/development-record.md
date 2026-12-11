# 护廷十三队开发与提交记录

> 历史提交信息保留当时名称 Agent Team；当前项目名为护廷十三队。

> 本文件由 `scripts/export-development-record.ps1` 根据 Git 历史生成。提交历史是比赛可复现性的第一手证据，不应用整理后的截图替代。

## 仓库状态

- 仓库：https://github.com/Naruto650/agent-team.git
- 分支：main
- 记录生成时提交：`3e11019a111dbdf1cc780d371539d018e057622d`
- 记录生成时短提交：`3e11019`
- 当前标签：无（提交后可添加比赛检查点标签）
- 生成时间：2026-12-02 18:06:06 +08:00

## 记录规则

1. 每个可验证的功能、文档和修复单独提交，避免把大量无关修改塞进一个提交。
2. 不重写已经公开的 `main` 历史，不使用强制推送覆盖提交记录。
3. 每个比赛阶段建立检查点标签，例如初赛提交、中国总决赛演示和全球总决赛演示。
4. 测试、构建、部署和答辩材料的验证结果保存在独立验收文档中。
5. Git 提交记录只证明开发过程，不能替代代码、部署地址、运行 trace 和现场演示。
6. 手工历史只能写入 MANUAL HISTORY 标记区块（BEGIN/END）；生成器会原样保留该区块。

<!-- BEGIN MANUAL HISTORY -->

## 2026-11-24 实施与验证记录

- 设计提交：`e535c2c`（`docs: define agent team operating model`）。
- 实施计划：旧版文档已完成并从活动树移除，Git 历史保留。
- 已实施 Task 1、2、3、4、5、6、7、7A、8、9；Task 10 完成运行手册、提交清单、进度记录和本地最终验证。
- 本地验证：`pnpm test` 通过 31 个测试文件和 138 个测试；`pnpm typecheck` 和 `pnpm build` 通过；`pnpm demo:competition` 退出码为 `0` 并以 `done` 结束。
- Mission Control：`/health` 返回 `{"status":"ok"}`；本地 Demo 页面已验证组织树、任务板、质量关卡、AgentArts 证据面板和事件时间线。
- AgentArts workflow ID：`cfff86d4-0ba2-43f4-83d0-18fa953ea857`。草稿已加入 `task_packet_json`、`session_id` 输入，需求分析提示词已加入 `primary_task_type`、任务验收和角色映射，结果整合输出为 `result_integration`，结束节点 `final_output` 使用 input 表达式 `{{result_integration}}`。
- 修正前试跑耗时 1.34 分钟，仅执行开始 -> 大模型 -> 结束，输出为结构化需求，并在 `final_output` 追加字面量 `{{result_integration}}`。该次运行不是完整治理链路证据。
- AgentArts 控制台已完成 12 节点全链路真实试运行：开始 → 需求分析 → 角色分派 → 开发执行 → 三轮审查 → 结果整合 → 结束；2026-11-24 23:17:41 至 23:29:50，耗时 12.15 分钟，状态成功。
- 已修复 AgentArts 分支运算符，将非法值 `contains` 更正为规范值 `contain`，并将开发、三轮审查和结果整合节点改为显式引用上游变量。
- 最终输出为完整交付 JSON，结束节点正确引用 `result_integration`，未出现字面量 `{{result_integration}}`。已提交版本 `v20261124234841`，并归档运行结果、完整调用链、版本截图和最终 DSL。
- 当前机器没有 Docker，ARM64 MCP 镜像 smoke 未验证。
- AgentArts 观测仅上报生产环境调用；当前未部署运行时且没有生产 Model API Key，因此本次控制台试运行没有生产 trace ID。结论：本地治理、确定性 Demo 和 AgentArts 控制台全链路已验证，生产 trace 仍待完成。


## 2026-11-25 多 Agent V6 真实运行

- 工作流升级为 18 节点、22 条边：需求分析后同时扇出设计、前端、后端三个独立 Agent。
- 三个角色 Agent 耗时均为 7.88 分钟，证明是真实并行，而不是串行执行。
- 部门整合后执行测试 Agent；测试包包含 4 个测试文件、18 条用例和验收矩阵，并明确标注 `execution_status=not_run`。
- 三轮审查均输出 `DECISION:PASS`，耗时分别为 11.43 s、5.89 s、4.46 s；失败路径连接到独立返工节点。
- V6 全链路于 2026-11-25 02:43:57 至 03:01:49 成功完成，总耗时 17.87 分钟，最终项目整合输出完整交付 JSON。
- 已提交版本 `v20261125030544`；稳定回退基线 `v20261124234841` 保留。
- 已归档 V6 成功截图、调用链、版本截图、运行摘要和 DSL。
- 边界：返工不会自动回环到原责任 Agent，也没有自动限次；当前是控制台试运行，没有生产 trace ID。

## 2026-11-26 AgentStudio 与 V7 四部门证据

- 提交 `c803ba5`：Hardened Master 四部门拓扑真实运行成功，部门整合复审、项目整合复审和 Commander 最终审查均通过，`execution_status=not_run`。
- 提交 `2755788`：创建并版本化 12 个 AgentStudio 单智能体队资产；平台列表核验为 `单智能体 (12)`，全部取消部署。
- 新增逐队双审本地强化试点：计划审查、机器 PlanStamp、执行、成品审查、机器 ArtifactStamp、每阶段一次有界返工和显式 blocked/invalid。
- 修正 AgentStudio 导入载荷：草稿 ID 按队身份确定性派生，清除模板继承的平台 Agent ID，并校验 `metadata.agent_id`、`trace_id`、`dsl_path`、`ir_path` 全部绑定本地草稿；连续两次生成哈希一致。
- 创建并提交 6 个原生 AgentArts 多智能体应用：正式总指挥、证据用探针总指挥、美化部、开发部、质量部、维护部；全部关闭部署。新增 `Native Route Probe` 子工作流并修复终止语义后，三级路由探针成功运行 `46.59s`，最终输出 `route_depth=3`、`route_status=traced`；完整部门 Fast 与并行 Native 流程仍触及 15 分钟上限。
- 新工作流导入返回 `服务内部错误`：3 节点 Code 控制、17 节点 LLM-only 试点、改名的已知可用 10 节点 Team 工作流，以及清理草稿身份后的 28 节点逐队双审试点均失败；2026-11-27 复测仍返回同一内部错误，证据截图 `2026-11-27-team-review-import-retry.png` 已归档，因此逐队双审未取得平台运行证据。
- 全量验证：56 个测试文件、380 项测试通过；强制 TypeScript 构建通过。

## 2026-11-27 分阶段执行协议

- 复核平台 31 个工作流，确认没有 `AgentTeam-V7-Team-Native` 和独立 Integration 工作流；原始 10 节点 Team DSL 再次导入仍返回 `服务内部错误`，未创建资源。
- 新增 `docs/competition/bounded-stage-execution.md`：定义计划审查、执行/成品审查、部门整合审查、项目整合/总指挥最终验证四个 720 秒阶段。
- 新增机器可读清单 `docs/competition/evidence/bounded-stage-execution/manifest.json`，固定生产/审查分离、整合者不得自审、四类 gate token、阶段信封、返回原责任 Agent、`blocked` 与 `failed_transport` 语义。
- 新增 `tests/agentarts-v7-bounded-stage-execution.test.ts`，8 项契约测试通过；该测试只验证本地协议和真实边界证据，不证明平台阶段已运行。
- 新增 `BoundedStageEnvelopeSchema` 与 `evaluateBoundedStageGate`，并用 11 项核心测试覆盖前驱 token、生产/审查分离、原责任 Agent、预算耗尽、超时和阶段戳。
- 当前结论：`protocol_implemented / local_gate_verified / platform_stage_run_pending`。
- 全量验证：58 个测试文件、404 项测试通过；强制 TypeScript 构建通过；git diff --check 通过。
## 2026-11-28 Bounded-Stage AgentArts 试运行

- 在 AgentArts 完成 `AgentTeam-V7-Bounded-Stage-Pilot-Native` 真实控制台试运行，工作流资源 ID `4d4f2317-5485-4d89-8216-4f5cd279ddad`，提交版本 `v20261128232207`，未部署。
- 六个 LLM 节点按真实上游 raw_output 串联：计划 `26.88s`、计划审查 `29.67s`、执行 `1.07min`、成品审查 `31.86s`、部门整合 `1.14min`、整合审查 `23.80s`；总耗时 `4.08min`。
- 最终输出为 `__GATE_PASS__`，包含 `integration_stamp_id=IS-DEMO-1`、`criteria_all_passed=true` 和 `execution_status=not_run`；未声称真实测试或部署。
- 归档结果、成功页、调用链、版本提交截图和机器可读 `pilot-run.json`；所有截图已脱敏。
- 边界：该试点证明单队六节点分阶段链路可在 15 分钟内完成，不证明完整四部门交付、第四阶段项目整合、12 个 AgentStudio 资产的直接 Agent API 调用、真实测试或生产 trace。
- 全量验证：58 个测试文件、406 项测试通过；强制 TypeScript 构建通过。
## 2026-11-29 施工记录整理

- 新增 `docs/competition/construction-record.md`，集中记录从本地治理 MVP 到 bounded-stage 平台试运行的施工时间线、关键决策、真实边界和下一步验收标准。
- 修复 `docs/PROGRESS.md` 中 `BoundedStageEnvelopeSchema`、`evaluateBoundedStageGate` 和分阶段验证表格的格式损坏。
- 下一步首要任务明确为：补齐第四阶段 `project_assembly_final_validation`，闭合单队完整四阶段链路。
- 施工记录明确区分“已证明能力”和“未证明能力”，不以本地测试、截图或角色化 LLM 节点替代生产 trace、真实 Agent API 调用和真实测试。
## 2026-12-01 第四阶段项目整合与最终验证试点

- 将 `AgentTeam-V7-Bounded-Stage-Pilot-Native` 从六节点扩展为 11 节点、10 条串行边，新增项目整合、独立项目整合审查和总指挥最终验证。
- 通过平台保存接口校正拓扑，清除全部绕过项目阶段的旧旁路，并将结束节点绑定到总指挥最终验证输出。
- 真实控制台运行成功，总耗时 `7.31min`（438 秒）；9 个 LLM 角色节点全部成功。
- 最终输出为 `__GATE_PASS__`，包含 `reviewed_project_integration_stamp_id=PIS-DEMO-1`、`final_artifact_hash_demo=0x9f3a7c2e1b8d4f6a`、`unresolved_risks=["declared_with_mitigation_plan"]` 和 `execution_status=not_run`。
- 提交版本 `v20261201-bounded-stage4-project-stage`（版本 ID `1796056477000`），未部署。
- 新增 `stage4-project-assembly-run.json` 和 `2026-12-01-stage4-project-assembly.md`，并归档成功页、调用链与版本历史截图。
- 边界：这是单队、单部门项目级试点；完整四部门分阶段交付、12 个 AgentStudio 资产直接调用、真实业务测试、生产部署与 AgentOps trace 仍未完成。
- 全量验证：58 个测试文件、407 项测试通过；强制 TypeScript 构建通过。

## 2026-12-01 美化部三队分阶段试点

- 将分阶段试点扩展为 19 节点、20 条边、17 个 LLM 角色节点，建立美化部 UI、UX、视觉三条计划/审查/执行/成品审查分支，三路汇入部门整合，再进入项目整合/审查和总指挥最终验证。
- 首次三队运行 `4.51min` 得到 `GATE_BLOCKED`，根因是部门整合保留已可由契约闭合的 UI 设计调整。修正 canonical 契约归属后复跑 `4.26min` 得到 `__GATE_PASS__`、`PIS-DEMO-1`、`topology_validation=passed`。
- 发布 `v20261201-beautification-three-team-stage`（版本 ID `1796096405589`），未部署。新增 `2026-12-01-beautification-three-team-stage.md`、`beautification-three-team-run.json`、截图/服务端导出及证据一致性测试。
- 边界：这是单部门三队 LLM 角色节点试点，不是完整四部门交付、12 个 AgentStudio 资产直接调用、确定性 Code 印章校验、真实运行验证或生产 trace。
- 本次归档验证：58 个测试文件、408 项测试通过；`pnpm exec tsc --build --force` 通过；`git diff --check` 通过。

## 2026-12-01 四部门分阶段草稿与限流改造

- 新增四部门 AgentArts 草稿构建器，生成 62 节点、70 条边、59 个 LLM 角色节点和 1 个四部门 Code 齐备性门禁。
- 部门内三队各自保留计划/计划审查/执行/成品审查，部门均有整合和独立整合审查；Code 门禁验证四部门 PASS 与 IntegrationStamp 后才允许项目整合。
- 新增 `departmentStageProof` 与 `evaluateDepartmentStageGate`，要求完整三阶段链、执行阶段计划/成品戳、项目内前驱 token 一致；缺少质量部证据或跨项目旧证据均 fail-closed。
- 首次平台运行因 12 队同时启动触发 4 请求/秒限流；改为部门串行、部门内三队并行，首波仅 3 个队。
- 平台校验从 13 个问题清零；第二次真实运行 `13:43:06–14:05:01`、`21.91min`，四部门均执行完成且无限流。
- Code 门禁返回 `__GATE_INVALID__`，总指挥输出 `__GATE_BLOCKED__`；根因是 Markdown 围栏、美化部 JSON 语法损坏和成品 token 截断。已加强严格 JSON 契约、提高执行预算并保留 fail-closed，待重跑正向路径。
- 加强版单体图再次运行至 `15.10min` 时被平台终止（“系统异常，运行终止”）。已归档平台终止证据，并新增四个 16 节点部门阶段流和一个 6 节点项目装配流，放弃继续重试单体 62 节点长链路。
- 本地验证：64 个测试文件、439 项测试通过；强制 TypeScript 构建通过。

## 2026-12-02 ZCode 清理与 P0-1～P0-4

- 提交 `671881d`：删除 `packages/zcode-adapter`、`packages/zcode-plugin` 和 `zcode-marketplace`，清理 CLI、TypeScript references、Vitest alias、Codex 插件文档和多语言 README；测试为 63 个文件、440 项通过。
- 提交 `b1dd6b7`：新增 `examples/campus-book-market` 真实产物（前端 + Node HTTP API + 7 项测试），完成 build/test/6 项 HTTP 运行时检查和 artifact hash `sha256:9191f88b...`；新增 Mission Control 生产 Trace 面板、比赛指标和 Agent 设计方案；最终门禁升级为接受真实 runtime/artifact 值并完成本地 replay。
- 提交 `3e11019`：完成 3 次真实 `deepseek-v4.1-flash` 单 Agent 基线；门禁 3/3 PASS，但独立审查 0/3，治理判定 `fail_self_review`；中位耗时 9,523 ms、中位 total token 3,794。
- 当前验证：65 个测试文件、447 项测试通过；`campus-book-market` 另有 2 个测试文件、7 项测试通过；强制 TypeScript 构建通过。
- 真值边界：生产 trace 仍是设计级 PASS；生产侧尚未用更新后的门禁重跑。单 Agent 基线暴露了门禁无法单独证明独立审查，P1-2/P1-1 仍需补执行身份和 provenance。
<!-- END MANUAL HISTORY -->

## 提交历史

| 提交 | 时间 | 说明 |
|---|---|---|
| `1f872d3` | 2026-11-20T21:39:56+08:00 | docs: add Agent Team development planning baseline |
| `0732a1d` | 2026-11-20T21:44:34+08:00 | docs: add phase 0 implementation plan |
| `1077569` | 2026-11-20T21:47:47+08:00 | chore: scaffold pnpm workspace |
| `13c8a73` | 2026-11-20T21:48:51+08:00 | feat: add shared domain schemas |
| `3fae26e` | 2026-11-20T21:49:31+08:00 | feat: add project guard membership verification |
| `1df61ad` | 2026-11-20T21:50:11+08:00 | feat: add append-only workflow event log |
| `e9b9f78` | 2026-11-20T21:51:16+08:00 | feat: add local event server |
| `710042e` | 2026-11-20T21:58:03+08:00 | feat: add codex app-server adapter spike |
| `ba308c5` | 2026-11-20T21:59:13+08:00 | feat: add codex plugin skeleton |
| `46b4393` | 2026-11-20T22:01:30+08:00 | feat: add minimal read-only dashboard |
| `dd61c35` | 2026-11-20T22:02:09+08:00 | test: add plugin-only workflow simulation |
| `9f694a3` | 2026-11-20T22:05:36+08:00 | docs: complete phase 0 verification baseline |
| `8bc096a` | 2026-11-20T22:11:16+08:00 | merge: complete agent team phase 0 |
| `d388931` | 2026-11-20T22:15:45+08:00 | docs: add agent team mvp implementation plan |
| `34d70b7` | 2026-11-20T22:16:45+08:00 | feat: add workflow store |
| `33a7710` | 2026-11-20T22:17:54+08:00 | feat: add workflow state service |
| `9ab5c34` | 2026-11-20T22:18:51+08:00 | feat: add agent runner interface and fake runner |
| `996859c` | 2026-11-20T22:22:01+08:00 | feat: add codex turn runner |
| `a9d9402` | 2026-11-20T22:24:22+08:00 | feat: add agent-team cli |
| `9b1e814` | 2026-11-20T22:26:40+08:00 | feat: add workflow snapshot dashboard |
| `2fcbefd` | 2026-11-20T22:26:50+08:00 | test: cover snapshot API |
| `94053f7` | 2026-11-20T22:27:49+08:00 | feat: connect plugin skill to cli workflow |
| `8f82205` | 2026-11-20T22:35:40+08:00 | feat: complete agent team first mvp |
| `817a608` | 2026-11-20T22:36:21+08:00 | merge: deliver agent team first mvp |
| `853dbac` | 2026-11-21T00:27:12+08:00 | docs: add zcode runner plan |
| `3e4350b` | 2026-11-21T00:30:23+08:00 | feat: add zcode cli runner |
| `1a4da56` | 2026-11-21T13:04:01+08:00 | feat: add zcode runner to cli |
| `592be86` | 2026-11-21T13:32:34+08:00 | docs: record zcode runner acceptance |
| `26be2f9` | 2026-11-21T13:32:44+08:00 | merge: add zcode runner |
| `27e7570` | 2026-11-21T13:33:30+08:00 | fix: ignore non-json app server logs |
| `d2d158a` | 2026-11-21T13:40:27+08:00 | feat: add installable zcode plugin |
| `9cddad6` | 2026-11-21T13:46:14+08:00 | feat: bundle cli into zcode plugin |
| `04a9508` | 2026-11-21T14:20:01+08:00 | feat: add mission control dashboard |
| `ff060ef` | 2026-11-21T15:18:24+08:00 | docs: convert project plan to AgentArts competition edition |
| `4cfba7e` | 2026-11-21T15:18:34+08:00 | feat: add AgentArts runner adapter and trace evidence |
| `9f35b4b` | 2026-11-21T15:25:06+08:00 | docs: add auditable development record |
| `26efcd6` | 2026-11-21T15:32:49+08:00 | docs: consolidate competition rules into canonical policy |
| `70a43b7` | 2026-11-21T15:43:48+08:00 | docs: add multilingual README entry points |
| `21d8b7d` | 2026-11-21T15:43:49+08:00 | docs: refresh development record for multilingual README |
| `4685bfd` | 2026-11-22T09:05:01+08:00 | chore: reorganize documentation and archive local artifacts |
| `e961b1f` | 2026-11-22T09:05:02+08:00 | docs: refresh development record after repository cleanup |
| `9ca400b` | 2026-11-22T09:50:19+08:00 | docs: add dated project progress report |
| `cebca5a` | 2026-11-22T09:50:19+08:00 | docs: refresh development record for progress report |
| `fd87b05` | 2026-11-24T12:42:35+08:00 | docs: record competition registration confirmation |
| `f03b986` | 2026-11-24T12:55:09+08:00 | docs: archive redacted competition registration evidence |
| `e535c2c` | 2026-11-24T13:12:01+08:00 | docs: define agent team operating model |
| `2caaad8` | 2026-11-24T13:28:45+08:00 | docs: plan agent team operating model implementation |
| `8eb71e9` | 2026-11-24T13:50:52+08:00 | feat: define governed task packet and scope contracts |
| `7de90a5` | 2026-11-24T14:09:56+08:00 | feat: validate workflow task dependencies and contracts |
| `c47eada` | 2026-11-24T14:25:33+08:00 | feat: enforce task dependencies evidence and write scopes |
| `5e19b9c` | 2026-11-24T14:44:02+08:00 | fix: serialize handoffs and narrow evidence checks |
| `19be6b2` | 2026-11-24T15:24:05+08:00 | feat: route failed reviews and require user acceptance |
| `5ff74d5` | 2026-11-24T15:48:05+08:00 | fix: harden review rework and acceptance gates |
| `52cf2ff` | 2026-11-24T16:00:20+08:00 | fix: enforce terminal workflow state and rework attempts |
| `0fa830b` | 2026-11-24T16:12:14+08:00 | feat: support AgentArts workflow transport and retries |
| `abac62a` | 2026-11-24T16:27:02+08:00 | fix: complete AgentArts workflow session transport |
| `13bb543` | 2026-11-24T16:42:49+08:00 | feat: expose explicit review integration and acceptance gates |
| `10b2be7` | 2026-11-24T16:56:53+08:00 | fix: validate review gates and demo rework target |
| `230bb7e` | 2026-11-24T17:04:35+08:00 | feat: show AgentArts evidence in mission control |
| `a696079` | 2026-11-24T17:17:33+08:00 | fix: cover mission control evidence rendering |
| `4dcbc0c` | 2026-11-24T17:35:34+08:00 | feat: add state and evidence MCP service |
| `6196638` | 2026-11-24T17:58:54+08:00 | fix: harden state MCP transport and deployment |
| `36db752` | 2026-11-24T18:13:17+08:00 | docs: codify AgentArts workflow inputs and branch contract |
| `e1be43b` | 2026-11-24T18:23:34+08:00 | fix: tighten AgentArts contract and demo fixtures |
| `9bb6b99` | 2026-11-24T20:45:49+08:00 | feat: calculate competition delivery metrics |
| `7d8197e` | 2026-11-24T21:05:05+08:00 | fix: correct competition metrics evaluation |
| `0ec75b2` | 2026-11-24T21:19:49+08:00 | docs: record implementation and AgentArts demo runbook |
| `b6a6f88` | 2026-11-24T21:44:04+08:00 | fix: correct AgentArts links and gate runbook |
| `887d4b3` | 2026-11-24T22:20:58+08:00 | fix: close final review findings |
| `774490f` | 2026-11-24T23:57:09+08:00 | docs: capture full AgentArts live run evidence |
| `7ac595b` | 2026-11-24T23:58:07+08:00 | docs: refresh development record for AgentArts live run |
| `820b7a6` | 2026-11-25T00:03:16+08:00 | docs: sanitize AgentArts evidence artifacts |
| `7777906` | 2026-11-25T00:03:32+08:00 | docs: refresh development record after evidence sanitization |
| `a738d3f` | 2026-11-25T00:05:00+08:00 | docs: record AgentArts topology limitations |
| `04af9b6` | 2026-11-25T00:05:01+08:00 | docs: refresh development record after topology note |
| `c699cfe` | 2026-11-25T03:34:47+08:00 | docs: archive multi-agent AgentArts V6 run |
| `81a22bc` | 2026-11-25T05:57:19+08:00 | docs: rewrite planning baseline for AgentArts team model |
| `6c53a62` | 2026-11-25T06:34:20+08:00 | docs: consolidate planning docs and refresh README |
| `7c55a7c` | 2026-11-25T07:24:40+08:00 | docs: align V7 governance and evidence runbook |
| `528f15f` | 2026-11-25T07:28:20+08:00 | docs: add V7 governance implementation plan |
| `53a61da` | 2026-11-25T07:36:57+08:00 | feat: add V2 organization contracts |
| `eda7dd4` | 2026-11-25T08:16:01+08:00 | fix: enforce on-demand organization activation |
| `74fb30f` | 2026-11-25T08:21:28+08:00 | feat: add V2 artifact and stamp contracts |
| `66cd998` | 2026-11-25T08:23:20+08:00 | feat: add V2 communication contracts |
| `0f7bf90` | 2026-11-25T08:38:33+08:00 | feat: add V2 hash and communication policies |
| `86b00e4` | 2026-11-25T08:51:00+08:00 | feat: add V2 gates and state machine |
| `6582e6b` | 2026-11-25T09:06:41+08:00 | feat: add V2 evidence store and PeerHub |
| `76d7020` | 2026-11-25T10:46:20+08:00 | fix: harden V2 evidence and governance gates |
| `fbff825` | 2026-11-25T13:25:06+08:00 | fix: close V7 governance proof-chain bypasses |
| `5e79d9d` | 2026-11-25T13:34:26+08:00 | feat: expose V2 governance tools through MCP |
| `b63e7fc` | 2026-11-25T13:39:29+08:00 | feat: add V2 governance CLI commands |
| `85e587e` | 2026-11-25T13:49:28+08:00 | feat: define AgentArts V7 contract and capability spike |
| `663842b` | 2026-11-25T13:54:30+08:00 | feat: build AgentArts V7 runtime workflow artifacts |
| `a19c627` | 2026-11-25T22:07:26+08:00 | docs: map V7 to AgentStudio AgentRun and AgentOps |
| `202a6a4` | 2026-11-25T23:51:22+08:00 | feat: import four-department AgentArts workflows |
| `c34e3f9` | 2026-11-26T00:58:24+08:00 | feat: build native master child-workflow topology |
| `2cee3e7` | 2026-11-26T05:57:18+08:00 | feat: prove rate-safe four-department AgentArts run |
| `322a1db` | 2026-11-26T07:05:23+08:00 | feat: enforce bounded review blocked path |
| `20cb565` | 2026-11-26T10:28:01+08:00 | feat: advance structured quality review path |
| `c803ba5` | 2026-11-26T10:59:01+08:00 | feat: complete hardened four-department AgentArts run |
| `2755788` | 2026-11-26T12:04:38+08:00 | feat: add AgentStudio team assets and review pilot |
| `18f2f85` | 2026-11-26T12:28:44+08:00 | fix: harden AgentStudio team asset evidence |
| `2556014` | 2026-11-26T14:30:57+08:00 | feat: archive native multi-agent topology evidence |
| `1427fce` | 2026-11-27T00:39:26+08:00 | feat: prove native three-level AgentArts route probe |
| `6199585` | 2026-11-27T00:54:28+08:00 | docs: record AgentArts import retry failure |
| `60e92e3` | 2026-11-27T01:47:34+08:00 | docs: record native department timeout boundary |
| `04fefa2` | 2026-11-27T02:56:30+08:00 | feat: implement bounded AgentArts stage gates |
| `c0e352f` | 2026-11-28T23:44:49+08:00 | feat: archive bounded AgentArts stage pilot |
| `87cb037` | 2026-11-29T09:06:22+08:00 | docs: add competition construction record |
| `e141047` | 2026-12-01T08:29:07+08:00 | feat: prove AgentArts project assembly stage |
| `84afad8` | 2026-12-01T16:23:31+08:00 | Codex worktree snapshot: new-branch-cleanup |
| `8635bc4` | 2026-12-01T16:25:42+08:00 | feat: add bounded four-department AgentArts stages |
| `f09d266` | 2026-12-01T16:35:25+08:00 | fix: record AgentArts model access blocker |
| `9ed4186` | 2026-12-01T16:36:10+08:00 | fix: record validated DeepSeek stage draft |
| `20c688d` | 2026-12-01T16:37:07+08:00 | docs: archive split stage validation |
| `5b0a773` | 2026-12-01T22:38:50+08:00 | docs: record custom model availability failure |
| `dcb1806` | 2026-12-01T22:45:55+08:00 | docs: record custom model retest success |
| `d41c68f` | 2026-12-01T23:56:38+08:00 | feat: add department skills and bind stage models |
| `43887fe` | 2026-12-02T00:57:18+08:00 | feat: run and archive four-department bounded stages |
| `efde246` | 2026-12-02T08:55:45+08:00 | feat: add governance role skills |
| `9933f3c` | 2026-12-02T09:03:25+08:00 | docs: archive seven skill platform imports |
| `4d3dab9` | 2026-12-02T09:12:55+08:00 | feat: add ponytail and caveman token economy to skills |
| `c360851` | 2026-12-02T11:43:34+08:00 | feat: roll out team token economy rules |
| `8904ea7` | 2026-12-02T11:56:12+08:00 | fix: enforce fail-closed project assembly gates |
| `447d4e9` | 2026-12-02T11:58:48+08:00 | refactor: retire legacy monolithic pilot flow |
| `d137964` | 2026-12-02T12:06:58+08:00 | test: validate fail-closed assembly on AgentArts |
| `eee633f` | 2026-12-02T12:27:49+08:00 | test: archive ten-node fail-closed assembly run |
| `cf567ee` | 2026-12-02T13:25:03+08:00 | docs: record project assembly runtime deployment and auth blocker |
| `dd17b0a` | 2026-12-02T16:45:06+08:00 | docs: archive glm production run and trace |
| `3676308` | 2026-12-02T17:03:32+08:00 | docs: archive ten-node project assembly production pass |
| `5a8d6cf` | 2026-12-02T17:14:56+08:00 | docs: add remaining work plan and priorities |
| `671881d` | 2026-12-02T17:28:52+08:00 | refactor: remove legacy zcode integration |
| `3a15a67` | 2026-12-02T17:29:38+08:00 | docs: record zcode removal in progress log |
| `b1dd6b7` | 2026-12-02T17:49:40+08:00 | feat: deliver P0-1 to P0-4 competition evidence |
| `3e11019` | 2026-12-02T17:58:45+08:00 | test: add real single-agent baseline and metrics |

## 关联证据

- [比赛规则与执行总纲](COMPETITION_RULES.md)
- [执行路线](roadmap.md)
- [参赛材料清单](submission-checklist.md)
- [Demo 与效果评估](demo-and-evaluation.md)
- [AgentArts 技术架构](agentarts-architecture.md)
- [主策划案](../策划案.md)
