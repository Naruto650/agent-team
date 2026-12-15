# 护廷十三队项目进度

> 本文档记录项目在比赛周期内的真实进度。每次重要开发、联调、材料准备或规则变化后更新，并单独提交保存。

## 基本信息

| 项目 | 内容 |
|---|---|
| 项目名称 | 护廷十三队 |
| 比赛 | 第十一届华为 ICT 大赛 · 创新赛 · 赛题 2 |
| 产品定位 | 基于华为云 AgentArts 的多智能体软件项目治理与可视化指挥平台 |
| 仓库 | https://github.com/Naruto650/agent-team |
| 分支 | `main` |
| 记录日期 | 2026-12-14 |
| 记录时实施基线提交 | `4ce880a`（当前 HEAD）；初赛正式交付件为工作区产物，尚未单独提交 |
| 当前阶段 | 初赛 6 件材料已按官网命名规则打包，于 2026-12-13 18:16:05 上传；2026-12-14 归档平台回执；等待初赛评审结果 |
| 总体状态 | 🟢 本地治理闭环、四部门真实运行、十节点项目装配、独立审查、最终确定性门禁、运行时部署、生产 trace、真实产物验收、生产 Trace 面板、量化指标、单 Agent 基线、Agent 设计方案和初赛材料已验证并提交；🟡 P1/P2（原生 Agent 直调、确定性部门印章、ARM64 MCP smoke、决赛在线 Demo）仍待完成 |

## 状态标记

- ✅ 已完成并有仓库证据
- 🟡 部分完成
- ⏳ 尚未开始
- 🚫 被外部条件阻塞

## 当前进度总览

| 模块 | 状态 | 说明 |
|---|---|---|
| 比赛规则与执行总纲 | ✅ | 已整合为 `docs/competition/COMPETITION_RULES.md` |
| AgentArts 参赛版策划案 | ✅ | v2.0 已重写为四业务部 + 两横切部、三级组织和逐 Agent 审查/逐级整合模型 |
| AgentArts 技术架构 | ✅ | v2 已改为 AgentArts 主工作流 + 可复用子工作流 + Code/Branch/Loop/MCP 的门禁架构 |
| 历史本地治理核心 | ✅ | 旧三次审查/两次整合基线仍通过测试，仅作为历史实现和回归基线，不代表 V7 最终组织模型 |
| Mission Control 监控台 | ✅ | 组织树、任务板、质量关卡、AgentArts 证据面板、生产 Trace 只读面板和事件流已用本地工作流数据与真实生产 trace 摘要验证 |
| AgentArts adapter | ✅ | 配置、调用、重试、超时、错误处理和 trace 元数据已实现并有 mock 测试；真实端点调用未验证 |
| CLI AgentArts 接入 | 🟡 | `agentarts check`、`--runner agentarts`、显式质量门和 metrics 已实现；未完成真实端点全链路调用 |
| AgentArts 实际 Agent | 🟡 | V7 Hardened Master 已完成四部门拓扑真实运行；12 个队身份已创建为 AgentStudio 单智能体资产；另有 6 个原生多智能体应用（正式总指挥、探针总指挥和四部门）已提交版本，三级路由探针成功，12 个单智能体仍不是原生多智能体的直接子项 |
| AgentArts MCP/Skill | 🟡 | 7 个 Skill ZIP 已导入 AgentArts 并通过远端字节哈希核对；Agent 绑定、调用和 AgentOps trace 未完成；MCP ARM64 镜像 smoke 未完成 |
| AgentArts 真实运行证据 | ✅ | 已归档稳定基线、V6、Hardened Master、四部门拆分阶段和十节点 fail-closed 项目装配的成功结果、调用链、版本和失败记录；十节点版本已部署为 IAM 运行时；2026-12-02 先取得 GLM 生产 trace `261ae3494df061a03b9eb2bb6932d91c`（`__GATE_RETRY__`），随后十节点项目装配生产调用返回 `__GATE_PASS__`，trace `a490826363f061bcfff862ddad14dcf` |
| P0-1 真实产物验收 | ✅ | `campus-book-market` 已验证 build、7 项测试、6 项 HTTP 运行时检查和 artifact hash（`sha256:9191f88b...`）；更新后的门禁已部署到 AgentArts，生产重跑返回 `__GATE_PASS__`，新 execution `aeca7c20-...`、trace `be16c486...`，生产输出 `runtime_validation=passed`、`artifact_validation=passed`、`execution_status=executed` |
| P0-2 生产 Trace 面板 | ✅ | Mission Control 已显示真实 trace `be16c486622053c271a656b41c1fde56`、execution `aeca7c20-0760-4c3b-acc2-c339223c9674`、PASS 状态、span 统计和 10 节点调用链 |
| P0-3 量化指标 | ✅ | 已生成 `docs/competition/metrics.md` 和机器记录；生产指标、token A/B 和 3 次真实单 Agent 基线已归档；单 Agent 3/3 过门禁但 0/3 独立审查 |
| P0-4 Agent 设计方案 | ✅ | 已生成 `docs/competition/agent-design.md`，覆盖场景、组织、编排、模型/资产、审查印章、证据链和真值边界 |
| 比赛报名 | ✅ | 已提交脱敏报名证据；报名页已确认，个人联系方式与证件信息不在仓库中保留 |
| 初赛材料 | ✅ | 已于 2026-12-13 18:16:05 提交官方 zip（6 个文件、15.3 MB）；平台回执已归档，提交记录见 `docs/competition/submission/2026-12-14-初赛提交记录.md` |
| 在线可视化 Demo | ⏳ | 中国总决赛阶段必需，当前仅有本地监控台 |
| 多语言 README | ✅ | 英文、简体中文、繁体中文、日语、韩语、西班牙语、法语、德语、葡萄牙语、俄语、阿拉伯语 |
| 仓库整理 | ✅ | 文档分区、历史归档、临时文件外移、证据目录 |
| 完整提交记录 | ✅ | GitHub 历史、开发记录和比赛检查点标签已保存 |
| 施工记录 | ✅ | 已建立 docs/competition/construction-record.md，记录时间线、关键决策、真实边界和 8 步后续计划 |

## 已完成工作

### 2026-11-20

- ✅ 建立 pnpm workspace。
- ✅ 完成共享领域模型、ProjectGuard、事件日志和本地事件服务。
- ✅ 完成 Codex 本地适配器和插件骨架。
- ✅ 完成最小只读监控台。
- ✅ 完成第一版工作流引擎、任务交接、三次审查和两次整合。
- ✅ 完成护廷十三队第一版 MVP。
- ✅ 完成 ZCode CLI runner 和插件安装验证。

### 2026-11-21

- ✅ 将监控台升级为 Mission Control 战情界面。
- ✅ 完成组织树、任务板、任务详情、质量关卡和实时事件流。
- ✅ 将主策划案切换到 AgentArts 参赛版。
- ✅ 建立比赛规则、架构、路线、材料清单和评测文档。
- ✅ 新增 `packages/agentarts-adapter`。
- ✅ 支持 AgentArts endpoint 配置、API Key 环境变量、超时、HTTP 错误和响应归一化。
- ✅ 将 AgentArts `agentId`、`runtimeId`、`traceId`、模型和 token 信息写入交接记录。
- ✅ 新增 `agentarts.run.completed` 事件。
- ✅ CLI 新增 `agentarts check` 和 `--runner agentarts`。
- ✅ 整合比赛规则唯一总纲。
- ✅ 增加多语言 README。
- ✅ 建立开发与提交记录。
- ✅ 推送远程并创建比赛检查点标签。

### 2026-11-22

- ✅ 整理项目目录，将临时文件移出仓库。
- ✅ 将历史 Codex/ZCode 文档归档到 `docs/legacy/`。
- ✅ 新增 `docs/README.md` 文档总索引。
- ✅ 新增比赛证据目录 `docs/competition/evidence/`。
- ✅ 保存桌面端和移动端 Mission Control 证据截图。
- ✅ 完成当前项目进度记录。


### 2026-11-23

- ✅ AgentArts 公测资格开通（账号 redacted-user，区域 西南-贵阳一）。
- ✅ 在 AgentArts 控制台创建任务型工作流 `AgentTeam-Governance-Pipeline`（id: `cfff86d4-0ba2-43f4-83d0-18fa953ea857`）。
- ✅ 需求分析大模型节点系统提示词配置完成：输出结构化任务清单 JSON（含 project_name 与 tasks，type 字段支持 design/frontend/backend/test）。
- ✅ 输出参数重命名：`raw_output` → `requirements_json`。
- ✅ 完整治理工作流节点骨架搭建完成，节点清单：
  - 开始（query 输入）
  - 大模型：需求分析（`requirements_json` 输出）
  - 判断：角色分派（IF/ELSE 骨架）
  - 大模型_1：开发执行
  - 判断_1：第一轮质量审查（IF/ELSE 骨架）
  - 判断_2：第二轮质量审查（IF/ELSE 骨架）
  - 判断_3：第三轮质量审查（IF/ELSE 骨架）
  - 大模型_2：结果整合
  - 结束（result 输出）
- ✅ 完成工作流节点骨架和连线配置，目标主拓扑为：开始 → 需求分析 → 角色分派 → 开发执行 → 三轮质量审查 → 结果整合 → 结束；后续试跑证实当时实际执行仍经过直接旁路。
- ✅ 补齐开发执行节点提示词：按 `requirements_json` 的 project_name/tasks 输出结构化开发结果 JSON。
- ✅ 补齐结果整合节点提示词：汇总需求分析、开发执行与三轮审查上下文，输出最终交付说明 JSON。
- ✅ 补齐结束节点 result/raw_output 引用，消除试运行前校验错误。
- ✅ 完成 AgentArts 控制台试运行：校园二手书交易平台最小 MVP 查询成功返回结构化任务清单 JSON，耗时 50.67s。
- ✅ 结束节点新增 `final_output` 引用参数，指定回复模板切换为 `{{result}} {{final_output}}`。
- ✅ 提交 AgentArts 工作流版本 `v20261123125641`，版本描述记录主拓扑连线、提示词与结束节点引用补齐。
- 🟡 遗留项：角色分派与三轮质量审查的 IF 条件尚未配置；`final_output` 当前仍引用需求分析输出，待切换为结果整合输出。

### 2026-11-24

- ✅ 用户确认已完成华为 ICT 大赛报名。
- ✅ 归档脱敏报名证据：`docs/competition/evidence/2026-11-24-registration-confirmation-redacted.png`。
- ✅ 完成 operating model 设计，设计提交：`e535c2c`（`docs: define agent team operating model`）。
- ✅ 完成旧版历史实施计划；该文档已从活动树移除，Git 历史保留。
- ✅ 完成实施计划 Tasks 1、2、3、4、5、6、7、7A、8、9；Task 10 完成运行手册、记录与最终本地验证。
- ✅ AgentArts 工作流存在，工作流 ID 为 `cfff86d4-0ba2-43f4-83d0-18fa953ea857`。
- ✅ 草稿开始节点已新增 `task_packet_json` 和 `session_id` 输入，`query` 继续作为用户需求文本。
- ✅ 需求分析提示词已加入 `primary_task_type`、任务验收标准和角色映射要求。
- ✅ 结果整合输出已从 `raw_output` 重命名为 `result_integration`。
- ✅ 结束节点 `final_output` 类型已改为 input，表达式为 `{{result_integration}}`。
- 🟡 早期修正前控制台试跑仅执行开始 -> 大模型 -> 结束，不能作为完整治理链路证据；该问题现已通过全链路试运行解决。
- ✅ 工作流拓扑为开始 → 需求分析 → 角色分派 → 开发执行 → 审查_1 → 审查_2 → 审查_3 → 结果整合 → 结束。
- ✅ 已修复分支运算符和历史校验问题：规范 DSL 运算符为 `contain`，四个判断节点均可正常执行。
- ✅ 已提交最终版本 `v20261124234841`；控制台 12 节点全链路真实试运行成功，耗时 12.15 分钟，并归档调用链截图。
- 🟡 AgentArts 观测仅上报生产环境调用；当前未部署运行时，暂无生产 trace ID。
- 🚫 当前机器没有 Docker，ARM64 MCP 镜像 smoke 仍未验证。
- ✅ 新增 `docs/competition/agentarts-demo-runbook.md`，并补充提交清单、文档索引和竞赛指标/证据检查项。

### 2026-11-25

- ✅ 将 AgentArts 工作流从 12 节点串行治理版升级为 18 节点多 Agent 编排版。
- ✅ 需求分析后同时扇出设计、前端、后端三个独立角色 Agent；三者真实并行，耗时均为 7.88 分钟。
- ✅ 部门整合后执行测试 Agent，避免测试节点拿不到开发产物。
- ✅ 三轮审查均输出 `DECISION:PASS`，分别耗时 11.43 s、5.89 s、4.46 s，并走 PASS 分支。
- ✅ 审查失败路径连接到独立返工节点；当前返工节点不会自动回环到原责任 Agent，也没有自动限次。
- ✅ V6 全链路成功：2026-11-25 02:43:57 至 03:01:49，总耗时 17.87 分钟。
- ✅ 测试 Agent 产出 4 个测试文件、18 条用例和验收矩阵，但明确标注 `execution_status=not_run`，未虚报测试已执行。
- ✅ 已提交新版本 `v20261125030544`；稳定回退基线 `v20261124234841` 保留。
- ✅ 已归档成功截图、调用链截图、版本截图、运行摘要和最终 DSL：`docs/competition/evidence/2026-11-25-agentarts-multi-agent-v6.md`。
- ✅ 完成新版 v2.0 主策划案，统一四业务部、两横切部、同级协作、唯一用户通道、哈希印章、施工方案与记录和 AgentArts 子工作流架构。
- ✅ 清理已完成的旧 PRODUCT、旧 implementation plans 和旧 operating-model 文档，避免与新主策划案竞争定义。

### 2026-11-26

- ✅ 创建 12 个独立 AgentStudio 单智能体资产，覆盖美化、开发、质量、维护四部各三队；平台列表核验为 `单智能体 (12)`。
- ✅ 12 个队资产均提交独立版本，部署开关全部取消；没有创建收费实例。
- ✅ Hardened Master 完成四部门拓扑演示运行：`16.82min`，部门整合审查、项目整合审查和 Commander 最终审查全部 PASS，正常结束，`execution_status=not_run`。
- ✅ 新增逐队双审本地强化试点：计划审查、机器 PlanStamp、执行、成品审查、机器 ArtifactStamp、每阶段一次有界返工、显式 blocked/invalid 终止。
- 🚫 新工作流导入被 AgentArts 返回 `服务内部错误`：3 节点 Code 控制、17 节点 LLM-only 试点、改名的已知可用 10 节点 Team 工作流，以及清理草稿身份后的 28 节点逐队双审试点均失败；2026-11-27 复测仍返回同一内部错误，截图与哈希已归档，因此逐队双审尚未取得平台运行证据。
- ✅ 创建 6 个原生 AgentArts 多智能体应用：正式总指挥、证据用探针总指挥、美化部、开发部、质量部、维护部；全部提交版本且未部署，列表核验为 `多智能体 (6)`。
- ✅ 原生结构验证为 `总指挥多智能体 → 四个部门多智能体 → 部门工作流`；新增确定性 `Native Route Probe`，修复子项终止语义后，三级链路成功运行 `46.59s`，最终输出 `route_depth=3`、`route_status=traced`。
- 🟡 完整美化部 Fast 和并行 Native 工作流均触及 AgentArts 15 分钟流式上限并返回 `流式返回超时`；成功证据仅属于轻量路由探针，不能据此声称四部门完整交付或真实测试已执行。
- ✅ 全量测试 56 个文件、384 项通过；强制 TypeScript 构建通过。
### 2026-11-27

- ✅ 复核平台工作流列表：31 个工作流中没有 `AgentTeam-V7-Team-Native`，也没有独立的 Integration 工作流，因此不能把尚未创建的组件描述成可绑定子工作流。
- 🚫 再次导入原始 10 节点 `AgentTeam-V7-Team-Native.jsonl`：平台解析为 `新增资源`，提交仍返回 `1个workflow导入失败` 和 `服务内部错误`；没有创建新工作流。
- ✅ 新增正式 bounded-stage execution 协议：`team_plan_review`、`team_execute_artifact_review`、`department_integration_review`、`project_assembly_final_validation` 四阶段，每阶段目标 720 秒并保留 180 秒安全边际。
- ✅ 阶段协议强制以下不变量：生产者和审查者分离、整合者不能批准自己的输出、总指挥不能替代审查戳、阶段依赖持久化 token、审查失败回原责任 Agent、预算耗尽进入 `blocked`、平台超时映射为 `failed_transport` 而不是 PASS。
- ✅ 新增 `BoundedStageEnvelopeSchema` 和 `evaluateBoundedStageGate`，在代码层拒绝跳阶段、旧前驱 token、生产/审查重叠、错误责任 Agent、阶段预算耗尽、缺失阶段戳和把平台超时提升为 PASS。
- ✅ 新增机器可读阶段清单与 21 项阶段/清单测试，验证阶段顺序、审查/整合分离、四类 gate token、阶段信封字段、局部 gate、超时/探测证据边界。
- 🟡 当前状态是 `protocol_implemented / local_gate_verified / platform_stage_run_pending`；尚未声称任何完整分阶段项目已在 AgentArts 真实完成。
### 2026-11-28

- ✅ 在 AgentArts 完成 `AgentTeam-V7-Bounded-Stage-Pilot-Native` 真实控制台试运行：计划 `26.88s`、计划审查 `29.67s`、执行 `1.07min`、成品审查 `31.86s`、部门整合 `1.14min`、整合审查 `23.80s`，总计 `4.08min`。
- ✅ 六个 LLM 节点按真实上游输出串联，最终输出为 `__GATE_PASS__`，包含 `integration_stamp_id=IS-DEMO-1`、`criteria_all_passed=true`、`execution_status=not_run`。
- ✅ 工作流已提交版本 `v20261128232207`，未部署；运行结果、成功页、调用链和版本提交截图已脱敏归档。
- ✅ 该真实结果证明单队六节点分阶段链路能在 15 分钟限制内完成；不证明完整四部门交付、第四阶段项目整合、12 个 AgentStudio 资产的直接 Agent API 调用、真实测试、生产部署或 AgentOps trace。

### 2026-12-01

- ✅ 将 `AgentTeam-V7-Bounded-Stage-Pilot-Native` 从六节点扩展为 11 节点、10 条串行边，补齐项目整合、独立项目整合审查和总指挥最终验证。
- ✅ 清理旧旁路，最终链路严格为：开始 → 队计划 → 计划审查 → 队执行 → 成品审查 → 部门整合 → 部门整合审查 → 项目整合 → 项目整合审查 → 总指挥最终验证 → 结束。
- ✅ 真实控制台试运行成功：总耗时 `7.31min`（438 秒），9 个 LLM 角色节点全部成功。
- ✅ 最终输出包含 `__GATE_PASS__`、`reviewed_project_integration_stamp_id=PIS-DEMO-1`、`final_artifact_hash_demo=0x9f3a7c2e1b8d4f6a`、`unresolved_risks=["declared_with_mitigation_plan"]` 和 `execution_status=not_run`。
- ✅ 提交版本 `v20261201-bounded-stage4-project-stage`（版本 ID `1796056477000`），未部署；成功页、调用链和版本历史截图已脱敏归档。
- ✅ 新增 `stage4-project-assembly-run.json` 与 `2026-12-01-stage4-project-assembly.md`，机器记录和说明文档同步。
- 🟡 边界：该运行只覆盖单队、单部门项目级试点，不证明完整四部门分阶段交付、12 个 AgentStudio 资产直接调用、真实业务测试、生产部署或 AgentOps trace。
- ✅ 将同一工作流扩展为 19 节点、20 条边、17 个 LLM 角色节点，建立美化部 UI、UX、视觉三队独立计划/计划审查/执行/成品审查分支，并汇合至部门整合。
- ✅ 首次运行 `4.51min` 后因部门整合未闭合 UI 设计调整而得到 `GATE_BLOCKED`；修正跨队契约归属后复跑成功，耗时 `4.26min`（256 秒），最终 `__GATE_PASS__`、`PIS-DEMO-1`、`topology_validation=passed`。
- ✅ 发布 `v20261201-beautification-three-team-stage`（版本 ID `1796096405589`），未部署；运行记录、调用链、最终输出、版本截图、服务端导出和哈希已归档。
- 🟡 三队平台试点使用 LLM 角色节点，尚未直接调用 12 个 AgentStudio 资产或证明 Code 节点确定性印章校验；`runtime_validation=not_run`、`final_artifact_hash=not_provided`。
- ✅ 新增四部门构建器：62 节点、70 条边、59 个 LLM 角色节点和 1 个 Code 齐备性门禁；四部各有三队双审、部门整合/审查，项目层在 Code 校验后继续整合/审查/总指挥验证。
- ✅ 修复三队扩展中的开发部节点引用错位和 9 个队计划输入变量错误，平台“试运行”校验从 13 个问题清零。
- 🟡 首次四部门运行因 12 个队同时启动触发 `ModelArts.81101` 4 请求/秒限流，未记为成功。
- 🟡 已改为部门串行、部门内三队并行；第二次真实运行 `13:43:06–14:05:01`、`21.91min`，四部门均执行完成，但 Code 门禁返回 `__GATE_INVALID__`，总指挥输出 `__GATE_BLOCKED__`。
- 🟡 阻断根因是 Markdown 代码围栏、美化部 JSON 语法损坏和成品 token 截断；已修严格输出契约并把执行预算提高到 `3000` token，待重跑正向路径。
- 🟡 加强版单体图再次运行至 `15.10min` 时被平台以“系统异常，运行终止”中止；美化部完成、开发部部分完成。已新增四个 16 节点部门阶段流和一个 6 节点项目装配流，下一轮按部门分次执行。
- 🟡 美化部门阶段流在 `UI_Plan` 首节点分别以 `GLM 5.2-ArkTS-SPARK` 和 `GLM-5.3` 失败，错误均为 `AgentArts.02501024`；MaaS 模型接口显示 11 个模型全部 `is_subscribed=false`。两次失败已归档为模型访问阻断证据，不能记为部门审查结果或 PASS。
- 🟡 已将分割阶段定义的可复现模型配置切换为按量计费的 `DeepSeek-V4.1-Flash-1017`，并增加模型一致性测试；该模型尚未开通，真实部门运行仍待用户确认可能产生的 token 费用。
- ✅ 四个 16 节点部门草稿和 6 节点项目装配草稿均已同步为 DeepSeek 配置，AgentArts `/validate` 逐份返回 `200`、`success=true`、`errors=[]`，随后恢复美化部草稿；该结果只证明五份配置可被平台接受，不证明模型调用或任何审查通过。
- 🚫 使用已接入的自定义 OpenAI 兼容模型 `deepseek-v4.1-flash-1017` 做 Managed Agents Playground 最小测试：AgentArts 请求返回 HTTP `200` 并建立 SSE，但上游返回 `503`，错误为“个人智能路由池没有活跃候选”；最终正文为空，因此该模型当前不可用于真实部门运行。
- ✅ 同一自定义模型复测成功：SSE 返回 `chat.delta: "OK"`，页面最终正文为 `OK`，输入 `45,868`、输出 `3` tokens，耗时约 `12.91s`；成功结果单独归档，不覆盖上次 503 失败记录。
- 🟡 该成功只证明 `托管与运行 → 模型` 的 Playground 调用可用；该 provider 仍未出现在“开发中心 → 开发配置 → 自定义模型”，因此尚未证明可绑定到四部门工作流 LLM 节点。
- ✅ 已在“开发中心 → 开发配置 → 自定义模型”重新接入 `lunpw`，发布 `deepseek-v4.1-flash`（模型服务 ID `82b924a6-0236-4053-8a5a-3a15d365af6d`）；旧 `deepseek-v4.1-flash-1017` 服务已删除。
- ✅ `deepseek-v4.1-flash` 直连上游返回 HTTP `200` 与正文 `OK`，AgentArts 模型调测同样返回 `OK`；证据已归档，不回写或覆盖较早的 `1017` 503 失败记录。
- ✅ 五份阶段定义已按新模型重新生成、保存到工作流 `4d4f2317-5485-4d89-8216-4f5cd279ddad` 并逐份通过 `/validate`：四份部门流各 `16` 节点，项目装配流 `6` 节点，全部 `200/success=true/errors=[]`；仅证明定义可被平台接受，尚不代表任何部门运行完成。
## 当前验证结果

| 检查项 | 结果 |
|---|---|
| `pnpm test` | ✅ 65 个测试文件，447 个测试通过（2026-12-02；覆盖生产 Trace 面板、比赛指标、七个 Skill、平台导入证据、四部门运行归档、串行拓扑、阻断证据、分割阶段、Team Agent Token 经济、十节点运行与平台失败分离证据）；`campus-book-market` 另有 2 个测试文件、7 项测试单独通过 |
| `pnpm typecheck` | ✅ 通过（`pnpm exec tsc --build --force`，2026-12-02） |
| `pnpm build` | ✅ 通过 |
| AgentArts V7 Hardened Master | ✅ 四部门并行、部门整合复审、项目整合复审、Commander 最终审查通过；`16.82min`，`execution_status=not_run` |
| AgentStudio 队资产 | ✅ 12 个独立单智能体均提交版本，平台列表核验为 `单智能体 (12)`，未部署 |
| AgentArts 原生多智能体 | 🟡 6 个应用已提交版本；三级确定性路由探针 `46.59s` 成功；完整部门 Fast/Native 流程仍触及 15 分钟上限，AgentOps trace 待归档 |
| 逐队双审试点 | 🟡 本地结构测试通过；平台导入被 `服务内部错误` 阻塞 |
| 分阶段执行协议 | ✅ `BoundedStageEnvelopeSchema` 与 `evaluateBoundedStageGate` 完成，11 项核心门禁测试通过 |
| 项目装配 fail-closed | ✅ 10 节点定义、部门证据分支阻断、最终确定性门禁和真实 Python 执行测试已完成；新定义待平台重跑 |
| 分阶段平台运行 | ✅ 六节点三阶段 `4.08min`；单队四阶段 `7.31min`；单部门三队 `4.26min` |
| 项目整合与总指挥最终验证 | ✅ 单队、单部门三队和完整四部门项目装配均已真实运行；最新四部门装配为设计级 PASS |
| 完整四部门分阶段运行 | ✅ 美化、开发、质量、维护四部均真实运行并归档 `__GATE_PASS__`；6 节点项目装配流通过 Code 门禁、项目审查与 Commander 最终验证（设计级，`runtime_validation=not_run`） |
| `pnpm demo:competition` | ✅ 退出码 `0`，最后输出 `done`；仅证明确定性回归 Demo |
| Mission Control `/health` | ✅ 返回 `{"status":"ok"}` |
| Mission Control 页面 | ✅ 本地 Demo 已验证组织树、任务板、质量关卡、AgentArts 证据面板和事件时间线 |
| AgentArts 稳定基线 | ✅ `v20261124234841`，12 节点，耗时 12.15 分钟 |
| AgentArts V6 多 Agent | ✅ `v20261125030544`，18 节点，耗时 17.87 分钟；三角色真并行 |
| AgentArts V6 最终输出 | ✅ 完整交付 JSON；三轮审查均 PASS；测试如实标注未执行 |
| AgentArts 版本 | ✅ 稳定基线与 V6 均已提交 |
| AgentArts 调用链证据 | ✅ 已归档稳定基线和 V6 的成功截图、调用链、版本截图与 DSL |
| 生产 trace ID | ✅ 最终项目装配 `a490826363f061bcfff862ddad14dcf`（`__GATE_PASS__`）；另保留 GLM RETRY trace `261ae3494df061a03b9eb2bb6932d91c` |
| ARM64 MCP 镜像 smoke | 🚫 当前机器无 Docker，未验证 |
| 远程分支 | ✅ `main` 已推送；最新提交以 `git ls-remote` 复核为准 |

## 2026-12-02 四部门 bounded-stage 真实运行

四部门与项目装配阶段均复用一个 AgentArts 工作流资源
`4d4f2317-5485-4d89-8216-4f5cd279ddad`。为规避自定义模型并发导致的长时间
`node_wait`，部门内三队改为串行通道，但每队仍保留独立的计划、计划审查、执行、
成品审查和独立审查身份。执行模型为 `deepseek-v4.1-flash`
（模型服务 `82b924a6-0236-4053-8a5a-3a15d365af6d`）。

| 阶段 | 会话 / 执行 | 最终结果 |
|---|---|---|
| 美化部 | `68f2ef54-4738-4f8c-bf74-8489383e6d0d` / `53b386d2-7230-40c4-ae9d-99251c6aa32f` | `__GATE_PASS__`，`IS-BEAUTIFICATION-DEMO-1` |
| 开发部 | `50fb0b22-4096-4da1-ac45-c3bfc98c1838` / `36d3b63f-8ebe-4f60-87cb-f202cd038793` | `__GATE_PASS__`，`IS-DEVELOPMENT-DEMO-1` |
| 质量部 | `848b4d90-1334-4647-821f-d0833ce0c686` / `0058ffdb-a816-4f40-81a5-1af7f2c8c689` | `__GATE_PASS__`，`IS-QUALITY-DEMO-1` |
| 维护部 | `b26e8180-8386-4441-8d4c-cfb66edee631` / `cf0c2e00-8572-4fa3-bf4e-6de7f1c6eea2` | `__GATE_PASS__`，`IS-MAINTENANCE-DEMO-1` |
| 项目装配 | `6ed19745-7b95-43b4-bb2e-8cb6c9c1af05` / `a0afde47-9c48-4393-901f-c3fd3868c4f3` | Code 门禁 `__GATE_PASS__`；项目审查与 Commander `__GATE_PASS__` |

失败和停滞运行同样保留，不覆盖为成功：开发部第 2、3、4、5、6、7、8 次记录分别覆盖
业务门禁失败、平台无终态、范围误用、传输停滞和 token 截断；第 9 次才真实通过。所有最终结果均为设计级，
`execution_status=not_run`；未执行真实实现、测试、构建、迁移、EXPLAIN、部署或
运行时无障碍验证。AgentStudio Skill 已完成本地构建、平台导入和远端字节哈希核对。

本地 Skill 已扩展为 7 个：美化、开发、质量、维护四个部门 Skill，以及总指挥、
审查部、整合部三个治理角色 Skill。角色 Skill 覆盖唯一用户通道、独立审查、
整合复审分离、GateReceipt、印章撤销和 blocked 裁决。七个 Skill 在 AgentArts
均为 `developed / 可用 / 外部导入`，状态更新为
`platformState=imported`、`runtimeState=not_invoked`；绑定和真实调用仍需完成。

七个 Skill 均已加入 Token 经济规则：Ponytail 负责 YAGNI、复用已有、最小正确
产物和删除优先；Caveman 默认 `full` 压缩状态与内部说明，但代码、JSON 键、
错误消息、结构化发现和安全告警不压缩。上游分别报告约 22% 和 75% 的 token
节省，本项目尚未独立测量；同名覆盖导入后平台保存包与本地包哈希仍为 7/7 一致。

### 2026-12-02 Team Agent Token 经济 A/B 与推广

- ✅ 在同一 `AgentTeam-V7-Team-Iteration`、同一 `deepseek-v4.1-flash`、同一提示词下完成单轮 A/B；基线版本 `v20261202112322`，规则版本 `v20261202113209`。
- ✅ 基线 trace `078de18e-db0a-4e97-9da8-27d88de758ac`：输入 `425`、输出 `1347`、总 `1772` tokens，耗时 `11.22s`。
- ✅ 规则 trace `817828de-c1ba-41ef-bad9-a744325e496e`：输入 `532`、输出 `419`、总 `951` tokens，耗时 `4.98s`；总 token 下降 `46.33%`，耗时下降 `55.61%`。
- 🟡 两个版本均保留维护部 Skill 绑定，但调用链模型输入只含 Agent 系统提示词和用户消息，`functions=[]`；独立 Skill 正文没有进入上下文，不能把本次收益归因于 Skill。
- ✅ Ponytail+Caveman 规则已直接写入 12 个团队 Agent 提示词，全部通过服务端 GET 核验并提交新版本，部署保持关闭。
- 🟡 首次批量为 7 个 Agent 生成了“版本成功但提示词未保存”的结果；已逐项重做、服务端核验并重新提交，未把第一次提交误记为规则生效。
- ✅ 证据：`docs/competition/evidence/agentarts-team-token-economy.json`；说明：`docs/competition/2026-12-02-team-agent-token-economy.md`。

### 2026-12-02 工程底座：项目装配 fail-closed

- ✅ 项目装配定义从顺序直连升级为 10 节点 fail-closed 链：部门证据 Code 门禁 → PASS/BLOCKED 分支 → 项目整合 → 独立审查 → Commander → 最终确定性 Code 门禁 → 结果汇合 → End。
- ✅ 部门证据门禁现在要求四份 JSON 的 stage、department、reviewer、decision、IntegrationStamp、三队 PlanStamp 集合、三队 ArtifactStamp 集合、verification_backlog、unresolved_risks 和 execution_status 全部匹配；重复或伪造戳直接 `__GATE_INVALID__`。
- ✅ 非法部门证据走 blocked 分支，不再进入项目整合；Commander 的 PASS 还要经过最终 Code 门禁，检查项目整合戳、四部门集合、topology/runtime 真值和最终 artifact hash 字段。
- ✅ 新增真实执行 Python 门禁的回归测试，覆盖合法四部门、缺部门、重复戳、错误 reviewer、非法 query、伪造 Commander PASS、错误项目整合戳和虚报 runtime validation。
- ✅ 新 10 节点定义已在 AgentArts 保存并通过 `/validate`：`200 / success=true / errors=[]`；定义 SHA-256 为 `8f89a957b1193b9f4a7a938ca699a4d90bc6192c24c85d06a7b6ca8f71d84535`。
- ✅ 2026-12-02 12:14:51–12:15:13 完成一次真实控制台运行：Conversation `4c2dc5aa-2d83-41a3-b1bd-e318b839f3ca`，Execution `b05c8544-0157-4410-956b-58bb4eb65511`；PASS 分支、项目整合、独立项目审查、Commander 和最终确定性 Code 门禁全部成功，最终 `__GATE_PASS__`。
- ✅ 本次运行执行 9/10 个节点，blocked-result 节点因四部门证据全部通过而未执行；调用链耗时 `22.39s`，最终 `verification_backlog` 20 项、`unresolved_risks` 12 项。
- ✅ 首次运行在 12:13:20 因平台 Code 沙箱禁止 `type(exc).__name__` 而在部门证据门禁处失败；已改为静态 `invalid_query` 并单独归档为平台失败，不计为业务 `GATE_INVALID`、`GATE_RETRY` 或 `GATE_BLOCKED`。
- ✅ 新版本 `v20261202-fail-closed-project-assembly`（版本 ID `1796185301756`）已提交，未勾选部署；发布后草稿恢复为开发部 16 节点、15 条边，原“6 节点、5 条边”记录已过时。
- ✅ 成功页、调用链、版本历史、成功运行机器记录和平台失败记录已归档；证据说明为 `docs/competition/evidence/2026-12-02-project-assembly-fail-closed.md`。
- 🟡 本次仍是设计级运行：`runtime_validation=not_run`、`artifact_validation=not_provided`、`final_artifact_hash=not_provided`、`execution_status=not_run`，不能宣称真实实现、测试、部署或生产 trace。
- ✅ 62 节点单体试点已标记为 `retired` 模板，不再作为可执行项目链；其项目级尾部缺少 fail-closed 分支和最终确定性门禁，后续只保留队/审查节点作为分割阶段构建模板。
- ✅ 12:53:38 已将同一版本部署为运行时 `53ecc38c-938e-4617-92ef-1e888eb49188`（Gateway `f8a771f3-5c84-476a-9d3c-88547a0675b0`），入站认证 IAM，日志、指标、调用链均已开启。
- 🚫 两次生产调用（Session `at-proj-assembly-prod-20261202-01`、`-02`）均到达网关但返回 401 `Authentication failed!`，模型未执行，无生产 trace；部署记录见 `docs/competition/evidence/2026-12-02-project-assembly-runtime-deployment.md`。

## 2026-12-02 GLM 生产调用与 trace

- ✅ 使用 IAM AK/SK 的 `V11-HMAC-SHA256` 签名调用生产接口，HTTP 200，响应 55,037 bytes。
- ✅ Session `at-proj-assembly-iam-prod-20261202-13`，Execution `1cac7cc2-779c-4d1d-bd6e-f88d4c1b003b`，Trace `261ae3494df061a03b9eb2bb6932d91c`。
- ✅ 工作流 `AgentTeam-V7-Bounded-Stage-Pilot-Native` 执行完成，9 个 LLM span 全部使用 GLM 模型服务 `bce90276-6fb5-43f7-ab7c-4571c654d093`。
- ✅ 业务结论为 `__GATE_RETRY__`、`criteria_all_passed=false`；这是 fail-closed 的正确结果，不是 PASS。
- ✅ 证据：`docs/competition/evidence/2026-12-02-glm-production-run.md`、`bounded-stage-execution/four-department-stages/runs/glm-production-run-2026-12-02.json`、同名 `.sse.txt` 和 `bounded-stage-execution/glm-production-trace-2026-12-02.json`。
- 🟡 本次运行的是开发部 bounded-stage 工作流；四部门项目装配的最终 PASS 仍待完成。

## 2026-12-02 十节点项目装配生产 PASS

- ✅ 将 `project-assembly-glm.json`（10 节点、10 条边、3 个 LLM 节点全部 GLM）保存到工作流并部署到现有 IAM 运行时。
- ✅ 生产调用 HTTP 200，响应 5,514 bytes；Session `at-proj-assembly-final-prod-20261202-14`，Execution `244377f7-bf75-4ea4-9385-018f94ac2455`，Trace `a490826363f061bcfff862ddad14dcf`。
- ✅ 工作流 `AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native` 返回 `__GATE_PASS__`；四部门均通过，`topology_validation=passed`。
- 🟡 `runtime_validation=not_run`、`artifact_validation=not_provided`、`final_artifact_hash=not_provided`、`execution_status=not_run`；这是设计级 PASS，不是真实测试、部署或最终产物验收。
- ✅ 证据：`docs/competition/evidence/2026-12-02-project-assembly-production-pass.md`、`bounded-stage-execution/four-department-stages/runs/final-production-output-2026-12-02.json`、同名 `.sse.txt` 和 `bounded-stage-execution/final-production-trace-2026-12-02.json`。

## 2026-12-02 P0-1 真实产物验收（本地闭环）

- ✅ 新增 `examples/campus-book-market`：校园二手书交易平台最小作品，包含前端、Node HTTP API 和 7 项 vitest 测试。
- ✅ 真实执行 build、7 项测试和 6 项 HTTP 运行时检查（health、静态页、发布、检索、下单、售罄 409），全部通过。
- ✅ Artifact hash：`sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`（5 个文件，25,563 bytes）。
- ✅ 十节点最终门禁已升级为接受真实 `runtime_validation=passed`、`artifact_validation=passed`、真实 `sha256:` hash 和 `execution_status=executed`，同时保留 fail-closed 一致性校验；本地 replay 返回 `__GATE_PASS__`。
- ✅ 更新后的门禁发布为 `v20261202-acceptance-gate-v2` 并部署到现有 IAM 运行时；生产重跑使用真实 `artifact_acceptance` 输入，返回 `__GATE_PASS__`。
- ✅ 生产 execution `aeca7c20-0760-4c3b-acc2-c339223c9674`、trace `be16c486622053c271a656b41c1fde56`；HTTP 200；10 个 span、3 个 GLM LLM span。
- ✅ 生产输出：`runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88...`、`execution_status=executed`、`validation_source=artifact_acceptance`。
- 🚫 四部门历史 verification backlog 和 unresolved risks 仍保留；P0-1 闭环不等于所有 backlog 已执行。
- ✅ 证据：`docs/competition/evidence/2026-12-02-artifact-acceptance-production-pass.md`、`bounded-stage-execution/final-acceptance-trace-2026-12-02.json`、`bounded-stage-execution/four-department-stages/runs/acceptance-production-2026-12-02.sse.txt`。

## 2026-12-02 P0-3 单 Agent 基线

- ✅ 使用 `deepseek-v4.1-flash`（`https://lun.pw/v1`）完成 3 次真实单 Agent 调用；HTTP 与 JSON 解析均为 3/3。
- ✅ 单 Agent 3/3 通过确定性最终门禁；中位耗时 9,523 ms（min 9,069 / max 11,493），中位 total token 3,794（min 3,665 / max 3,807）。
- ✅ 独立审查为 0/3，治理判定为 `fail_self_review`。
- ✅ 关键发现：单 Agent 可以照着契约伪造 `reviewer_id` 和 `commander_id` 并通过门禁，说明门禁本身不能证明独立审查；必须结合执行身份、provenance 和真实独立节点（对应 P1-2/P1-1）。
- ✅ 证据：`docs/competition/evidence/2026-12-02-single-agent-baseline.md`、`docs/competition/evidence/single-agent-baseline-2026-12-02.json`、`docs/competition/metrics.md`。

## 2026-12-02 移除 ZCode 遗留集成

- ✅ 删除 `packages/zcode-adapter`、`packages/zcode-plugin` 和 `zcode-marketplace`，并清理 CLI、TypeScript references、Vitest alias、Codex 插件文档和多语言 README 中的 ZCode 入口。
- ✅ 保留 `docs/legacy/zcode-acceptance.md` 作为历史证据，并明确标注其不再是当前运行手册。
- ✅ `pnpm exec tsc --build --force` 通过；`pnpm test` 为 63 个测试文件、440 项测试全部通过。
- ✅ 变更提交为 `671881d`（`refactor: remove legacy zcode integration`），已推送远端 `main`；两个本地工作树已同步。

## 2026-12-13 初赛材料提交（2026-12-14 归档回执）

- ✅ 按官网《创新赛初赛上传作品操作指导》完成最终合规：作品信息表文件名改为官方规则 `赛题2-作品信息收集表-山东外国语职业技术大学-胧夜月华-朱博琛-13723936530.docx`。
- ✅ 6 件正式材料打包为 `赛题2-山东外国语职业技术大学-胧夜月华-朱博琛-13723936530.zip`，大小 16,020,950 bytes，SHA-256 `79503C39A2D5C2C916788ECC4BDB80F974259E547E2640CE92A538017470E0CD`。
- ✅ 压缩包内 6 个文件已逐一解压并比对 SHA-256，全部与 `docs/正式交付件/` 中的正式件一致。
- ✅ zip 创建时间 2026-12-13 18:14:22，官网记录上传时间 2026-12-13 18:16:05，间隔约 1 分 43 秒，来源一致。
- ✅ 官网“附件上传”页面已生成 1 条记录：队伍“胧夜月华”、文件名前缀 `赛题2-山东外国语职业技术大学-胧夜月华...`、上传时间 `2026-12-13 18:16:05`。
- ✅ 平台回执已脱敏归档为 `docs/competition/submission/platform-receipt-2026-12-13.png`。
- ✅ 官方规则：初赛截止 2026-12-15 18:00；截止前可重复上传，最终以最后一次上传的版本为准。
- ✅ 提交记录与逐文件哈希见 `docs/competition/submission/2026-12-14-初赛提交记录.md`。

## 当前未完成项与阻塞

### 1. 生产部署与生产 trace

状态：✅ 十节点设计级 PASS 与 P0-1 生产 acceptance 重跑均已完成；四部门历史 backlog 仍保留

- ✅ 已部署提交版本为 IAM 运行时，调用地址和可观测性配置已核验。
- ✅ 使用 IAM AK/SK 完成 V11 签名调用，HTTP 200，生成 execution 和 trace。
- ✅ 最终项目装配生产 trace 的 3 个 LLM span 均使用 GLM 模型服务。
- ✅ 十节点设计级生产 PASS：`__GATE_PASS__`，四部门全部验证通过，trace `a490826363f061bcfff862ddad14dcf`（历史证据）。
- ✅ P0-1 生产 acceptance 重跑：execution `aeca7c20-0760-4c3b-acc2-c339223c9674`，trace `be16c486622053c271a656b41c1fde56`，HTTP 200，SSE 14 行，耗时 60,503 ms。
- ✅ 生产输出已回填 `runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88...`、`execution_status=executed`。
- [x] 解决 IAM 签名凭据。
- [x] 查询生产 trace ID。
- [x] 完成四部门项目装配生产 PASS。
- [x] 完成本地真实产物 runtime/artifact 验收（`campus-book-market`）。
- [x] 将生产 trace 接入 Mission Control 只读面板（P0-2）。
- [x] 用更新后的门禁重跑生产调用并回填生产字段（P0-1 生产侧）。

生产 trace 是真实调用，且本次 P0-1 生产输出已使用真实 artifact acceptance 值；历史 backlog 不能因此视为全部关闭。

### 2. MCP 镜像和 AgentArts 绑定

状态：🚫 未完成

本地状态与证据 MCP 服务已实现并通过测试；当前机器没有 Docker，ARM64 镜像 smoke 尚未执行，AgentArts 端 MCP 绑定也尚未完成。

### 3. AgentArts V7 多 Agent 拓扑与逐队审查

状态：🟡 四部门设计级分阶段运行已闭合，原生团队资产直接调用仍待补齐

- ✅ Hardened Master 已真实运行并通过四部门并行、部门整合复审、项目整合复审和 Commander 最终审查。
- ✅ 12 个队身份已创建并版本化为 AgentStudio 单智能体资产，没有创建收费实例。
- ✅ 本地逐队双审试点包含计划审查、机器 PlanStamp、成品审查、机器 ArtifactStamp、有界返工和显式 blocked/invalid。
- ✅ 单队四阶段试点和美化部 UI、UX、视觉三队分阶段试点均已跑通；三队包含独立配置的计划/成品审查、部门汇合及项目级审查。
- ✅ 美化、开发、质量、维护四部均完成三队计划双审、成品双审、部门整合和独立整合审查，四份 `department_integration_review` 均为 `__GATE_PASS__`。
- ✅ 6 节点项目装配流消费四份真实部门审查 JSON，Code 门禁诊断为空，项目整合审查与 Commander 最终验证均通过。
- 🟡 三队平台试点尚未证明确定性 Code 印章校验，也不是 12 个 AgentStudio 资产的直接调用。
- 🚫 新工作流导入对 3 节点 Code 控制、17 节点 LLM-only 试点和改名的 10 节点已知可用工作流均返回服务内部错误。
- 🟡 Hardened Master 和本次四部门运行仍用 LLM 节点承载队身份；需要未来原生 Agent 节点、可导入桥接工作流或部署 API 连接器。

### 4. 比赛材料

状态：✅ 初赛材料已提交（2026-12-13 18:16:05）；等待初赛评审结果

P0-5～P0-8 已完成：作品信息表、作品介绍 PPT、3 分 44 秒 Demo 视频、
非开发成员独立复现记录和 Submission 自检材料已打包提交。提交包、逐文件
SHA-256 和官方命名规则见
`docs/competition/submission/2026-12-14-初赛提交记录.md`。

中国总决赛材料仍未开始；P1/P2 能力缺口继续保留，不因初赛提交而视为完成。

## 下一步计划

### 2026-12-02 起（初赛关键路径）

- [x] P0-1 本地产物验收闭环 + 生产 acceptance 重跑（build/test、artifact hash、runtime/artifact validation）。
- [x] P0-2 生产 trace 接入 Mission Control。
- [x] P0-3 量化指标与单 Agent 对比。
- [x] P0-4 Agent 设计方案文档。
- [x] P0-5 作品信息表、简介与团队介绍（已随初赛 zip 提交）。
- [x] P0-6 作品介绍 PPT、架构图与关键截图（18 页 PPT 已随 zip 提交）。
- [x] P0-7 3 分 44 秒 Demo 视频与录屏证据（已随 zip 提交）。
- [x] P0-8 提交自检、合规与非开发成员独立复现（李荣浩签字记录、终端截图和自检报告已随 zip 提交）。

### 2026-12-14 起（初赛后）

- [x] 官网“附件上传”页面回执已脱敏归档为 `docs/competition/submission/platform-receipt-2026-12-13.png`。
- [ ] 关注初赛评审结果和官方通知，确认是否需要补充材料。
- [ ] 若进入中国总决赛，启动在线可交互 Demo、答辩 PPT 和完整设计文档（P2）。
- [ ] 继续 P1-2/P1-1：执行身份、provenance 和确定性印章校验。

完整优先级、工期、完成标准和 10 天排期见
[剩余工作清单](competition/remaining-work.md)。P1（原生 Agent 直调、确定性印章、
MCP、完整部门 15 分钟）不阻塞初赛；P2 面向中国总决赛。

### 2026-11-25 至 2026-11-27

- [x] 修复 AgentArts 分支条件并保存全链路工作流版本。
- [x] 完成 AgentArts 控制台 12 节点全链路真实试运行并归档调用链。
- [x] 完成 18 节点多 Agent V6 真实试运行，验证三角色并行、三轮审查 PASS 分支和最终整合。
- [x] 创建并版本化 12 个 AgentStudio 队资产，平台列表核验为 `单智能体 (12)`。
- [x] 完成 V7 Hardened Master 四部门真实运行并归档。
- [ ] 新工作流导入恢复后，导入并运行逐队双审试点。
- [ ] 补齐原生 Agent 节点或桥接路径，使 12 个 AgentStudio 资产成为可执行调用。
- [x] 部署运行时；[x] 解决生产调用认证并获取生产 trace ID；[x] 四部门最终 PASS；[x] 真实 runtime/artifact 验收。
- [ ] 在具备 Docker 的环境执行 ARM64 MCP 镜像 smoke 并记录结果。

### 2026-11-28 至 2026-11-30

- [x] 用真实运行结果更新提交清单和竞赛指标证据。
- [x] 准备 3—5 分钟 Demo 脚本和备用录屏。
- [x] 完成作品信息收集表和 Agent 设计方案。
- [x] 锁定初赛提交范围和截止时间。

### 2026-12

- [x] 把已跑通的单队四阶段试点扩展到美化部三队范围。
- [x] 为三个队分别配置 PlanStamp/ArtifactStamp 契约和独立审查节点，并归档成品审查、部门/项目审查的调用链与最终 PASS。
- [x] 将部门内分支扩展为开发、质量、维护三部的分阶段执行，再闭合四部门项目级证据。
- [x] 归档四部门与项目装配的真实设计级 PASS；保留失败、停滞与截断运行。
- [x] 完成初赛 MVP。
- [x] 完成演示视频。
- [x] 完成量化效果数据和单 Agent 对比。
- [x] 提交初赛材料（2026-12-13 18:16:05）。
