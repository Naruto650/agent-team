# 护廷十三队施工记录

> 记录日期：2026-12-01
> 记录基线：`e141047 feat: prove AgentArts project assembly stage`；本次追加单部门三队试点记录
> 用途：记录项目从本地治理原型到 AgentArts 真实运行证据的施工过程、关键决策、当前真实边界和下一步验收标准。
> 说明：Git 提交历史见 [development-record.md](development-record.md)，阶段状态见 [PROGRESS.md](../PROGRESS.md)。本文件面向比赛答辩和后续施工，不替代 AgentArts 运行证据。

## 1. 项目目标与不可偏离的组织规则

### 1.1 比赛目标

- 比赛：第十一届华为 ICT 大赛 · 创新赛 · 赛题 2。
- 方向：基于华为云 AgentArts 的多智能体软件项目治理与可视化指挥平台。
- 目标不是“让一个模型扮演多个角色”，而是让不同 Agent 具备明确职责、独立审查、整合、返工和机器可验证证据。

### 1.2 不可偏离的组织模型

```text
总指挥
├─ 美化部：UI队、UX队、视觉队
├─ 开发部：前端队、后端队、数据库队
├─ 质量部：测试队、优化队、安全队
├─ 维护部：部署队、运维队、迭代队
├─ 审查部（共享能力）
└─ 整合部（共享能力）
```

必须保持：

- 只有三级：总指挥 → 部 → 队。
- 四个业务部：美化、开发、质量、维护。
- 审查部和整合部是共享能力，不是第四级。
- 每个生产责任 Agent 都有方案审查和产物审查。
- 每个部有部门整合节点及独立整合审查。
- 项目有项目整合及独立项目整合审查。
- 审查失败回原责任 Agent。
- 返工预算由总指挥控制，超限才进入 `blocked`。
- 只有总指挥能面向用户；同级 Agent 可以横向沟通但不能互相批准。
- 施工方案、施工记录、审查戳和整合证据必须持久化。

## 2. 施工时间线

### 阶段 1：本地治理 MVP（2026-11-20 至 2026-11-21）

已完成：

- 建立 pnpm workspace。
- 完成共享领域模型、ProjectGuard、事件日志和本地事件服务。
- 完成本地工作流引擎、任务交接、审查、返工和验收状态。
- 完成只读 Mission Control。
- 建立 AgentArts adapter、CLI 接入和本地确定性 Demo。

阶段结论：

- 本地治理逻辑可回归。
- 本地成功不能替代 AgentArts 平台成功。

### 阶段 2：AgentArts 稳定基线（2026-11-24）

已完成：

- 12 节点任务工作流真实试运行成功，耗时 `12.15min`。
- 调用链覆盖需求分析、角色分派、开发执行、三轮审查、结果整合和结束。
- 最终输出为结构化 JSON。
- 提交版本 `v20261124234841`，保留为稳定回退基线。

阶段结论：

- 已有可工作的 AgentArts 基线。
- 该基线仍是串行链路，不等于最终四部门三级组织。

证据：

- `docs/competition/evidence/2026-11-24-agentarts-full-run.md`

### 阶段 3：多 Agent 并行与策划案重写（2026-11-25）

已完成：

- 18 节点并行原型真实运行成功，耗时 `17.87min`。
- 设计、前端、后端三个角色并行执行，耗时均为 `7.88min`。
- 三轮审查均走 PASS 分支。
- 提交版本 `v20261125030544`。
- 重写 v2.0 策划案，统一四业务部、两横切部、三级组织、独立审查与整合、印章和同级通信规则。

阶段结论：

- 证明 AgentArts 支持真实多出边并行。
- 该 18 节点原型不是最终组织模型，只作为并行能力证据。

证据：

- `docs/competition/evidence/2026-11-25-agentarts-multi-agent-v6.md`

### 阶段 4：AgentStudio、四部门拓扑与原生多智能体（2026-11-26）

已完成：

- 创建并版本化 12 个 AgentStudio 单智能体队资产，平台列表为 `单智能体 (12)`，均未部署。
- 创建并提交 6 个原生多智能体应用：
  - 1 个正式总指挥；
  - 1 个证据用探针总指挥；
  - 美化、开发、质量、维护 4 个部门控制器。
- `AgentTeam-V7-Master-Review-Hardened-Native` 完成四部门拓扑真实运行，耗时 `16.82min`，部门整合复审、项目整合复审、总指挥最终审查通过，`execution_status=not_run`。
- 三级路由探针成功：总指挥 → 美化部多智能体 → Native Route Probe，`46.59s`。

同时确认的平台边界：

- AgentArts 工作流节点面板没有原生单 Agent 节点。
- 原生多智能体子项只能是工作流或多智能体，不能直接选择 12 个 AgentStudio 单智能体卡片。
- 完整美化部 Fast/Native 工作流均触及 15 分钟流式上限。
- 新工作流导入多次返回 `服务内部错误`。

阶段结论：

- 12 个队身份和 6 个原生多智能体应用是真实存在的。
- Hardened Master 证明四部门拓扑和复审链可执行。
- 但其队节点仍由 LLM 承载，不是 12 个 AgentStudio 资产的直接 Agent API 调用。

证据：

- `docs/competition/evidence/2026-11-26-agentarts-native-multiagent.md`
- `docs/competition/evidence/agentarts-native-multiagent/manifest.json`
- `docs/competition/evidence/2026-11-26-agentarts-import-boundary.md`

### 阶段 5：分阶段执行协议与代码门禁（2026-11-27）

问题：

- 单体部门工作流无论 Fast 还是 Native 都超过 15 分钟。
- 继续重复运行同一完整链路没有工程价值。

决策：

- 不再把完整部门交付压成单次长时间运行。
- 改为 bounded-stage execution：每阶段独立运行、独立审查、持久化阶段令牌。

已完成：

- 新增四阶段协议：
  1. 队计划 + 计划审查；
  2. 队执行 + 成品审查；
  3. 部门整合 + 部门整合审查；
  4. 项目整合/最终验证。
- 每阶段目标 720 秒，保留 180 秒安全边际。
- 新增 `BoundedStageEnvelopeSchema`。
- 新增 `evaluateBoundedStageGate`。
- 代码门禁拒绝：
  - 跳阶段；
  - 旧前驱 token；
  - 生产者与审查者重叠；
  - 错误责任 Agent；
  - 缺失阶段戳；
  - 超时冒充 PASS；
  - 未耗尽预算却进入 `blocked`。

阶段结论：

- 分阶段协议已进入代码，不只是文档设计。
- 当时仍缺少真实 AgentArts 阶段运行证据。

提交：

- `04fefa2 feat: implement bounded AgentArts stage gates`

### 阶段 6：六节点 bounded-stage 真实试运行（2026-11-28）

已完成：

- 在 AgentArts 创建 `AgentTeam-V7-Bounded-Stage-Pilot-Native`。
- 六个 LLM 节点通过真实上游 `raw_output` 引用串联。
- 真实控制台运行成功：

| 顺序 | 角色 | 耗时 | 结果 |
|---:|---|---:|---|
| 1 | 队计划 | `26.88s` | 成功 |
| 2 | 独立计划审查 | `29.67s` | 成功 |
| 3 | 队执行 | `1.07min` | 成功 |
| 4 | 独立成品审查 | `31.86s` | 成功 |
| 5 | 部门整合 | `1.14min` | 成功 |
| 6 | 独立整合审查 | `23.80s` | 成功 |
| 7 | 结束 | `28.00ms` | 成功 |

- 总耗时 `4.08min`。
- 最终输出为 `__GATE_PASS__`，包含：
  - `integration_stamp_id=IS-DEMO-1`；
  - `criteria_all_passed=true`；
  - `execution_status=not_run`。
- 提交版本 `v20261128232207`，未部署。
- 结果、成功页、调用链和版本提交截图已脱敏归档。

阶段结论：

- 单队六节点分阶段治理链可在 15 分钟内完成。
- 已证明前三个阶段族可运行。
- 第四个 `project_assembly_final_validation` 阶段尚未纳入该试点。
- 六个 LLM 节点是角色化治理节点，不是 12 个 AgentStudio 单体的直接调用。

提交：

- `c0e352f feat: archive bounded AgentArts stage pilot`

证据：

- `docs/competition/evidence/2026-11-28-bounded-stage-pilot.md`
- `docs/competition/evidence/bounded-stage-execution/pilot-run.json`
- `docs/competition/evidence/bounded-stage-execution/manifest.json`

### 阶段 7：第四阶段项目整合与最终验证试点（2026-12-01）

已完成：

- 将六节点工作流扩展为 11 节点、10 条串行边。
- 新增项目整合、独立项目整合审查、总指挥最终验证三个 LLM 节点。
- 将结束节点绑定到总指挥最终验证的 `raw_output`。
- 清理所有绕过项目阶段的旧旁路，最终拓扑严格串行：

```text
开始 → 队计划 → 独立计划审查 → 队执行 → 独立成品审查
→ 部门整合 → 独立部门整合审查 → 项目整合
→ 独立项目整合审查 → 总指挥最终验证 → 结束
```

- 真实控制台运行成功，总耗时 `7.31min`（438 秒），低于 15 分钟平台流式上限。
- 9 个 LLM 角色节点全部成功：

| 顺序 | 角色 | 耗时 | 结果 |
|---:|---|---:|---|
| 1 | 队计划 | `1.17min` | 成功 |
| 2 | 独立计划审查 | `38.32s` | 成功 |
| 3 | 队执行 | `1.46min` | 成功 |
| 4 | 独立成品审查 | `1.10min` | 成功 |
| 5 | 部门整合 | `52.94s` | 成功 |
| 6 | 独立部门整合审查 | `22.18s` | 成功 |
| 7 | 项目整合 | `24.00s` | 成功 |
| 8 | 独立项目整合审查 | `51.91s` | 成功 |
| 9 | 总指挥最终验证 | `25.40s` | 成功 |

- 最终输出为 `__GATE_PASS__`：
  - `reviewed_project_integration_stamp_id=PIS-DEMO-1`；
  - `final_artifact_hash_demo=0x9f3a7c2e1b8d4f6a`；
  - `unresolved_risks=["declared_with_mitigation_plan"]`；
  - `execution_status=not_run`。
- 提交版本 `v20261201-bounded-stage4-project-stage`，版本 ID `1796056477000`，未部署。
- 成功页、调用链和版本历史截图已脱敏归档。

阶段结论：

- 单队、单部门范围的四阶段治理链已在 AgentArts 完整运行。
- 项目整合与总指挥最终验证不是同一节点，职责分离成立。
- 仍然不是完整四部门交付，也没有直接调用 12 个 AgentStudio 资产。

证据：

- `docs/competition/evidence/2026-12-01-stage4-project-assembly.md`
- `docs/competition/evidence/bounded-stage-execution/stage4-project-assembly-run.json`

### 阶段 8：美化部三队分阶段真实试运行（2026-12-01）

已完成：

- 将工作流扩展为 19 节点、20 条边、17 个 LLM 角色节点。
- 建立 UI、UX、视觉三条并行分支，每队都有独立的计划、计划审查、执行和成品审查节点。
- 三队分别使用 `PS-UI-DEMO-1/AS-UI-DEMO-1`、`PS-UX-DEMO-1/AS-UX-DEMO-1`、`PS-VISUAL-DEMO-1/AS-VISUAL-DEMO-1`。
- 三条成品审查分支汇入 `Beautification_Integration`，再进入部门整合审查、项目整合、独立项目整合审查和总指挥最终验证。
- 修正四个下游节点的名称持久化，保存并回读确认服务端拓扑。

失败与修正：

- 首次运行 `4.51min`，17 个 LLM 节点均执行成功，但部门整合把 UI 设计增强保留为未决风险，导致最终 `GATE_BLOCKED`。
- 没有放宽审查或伪造 PASS；修正部门整合的契约归属，以视觉 DesignToken/断点、UX 无障碍标准、UI 组件行为分别作为基准，将设计调整闭合为 `resolved_by_contract`。
- 修正后真实运行耗时 `4.26min`（256 秒），最终 `__GATE_PASS__`、`reviewed_project_integration_stamp_id=PIS-DEMO-1`、`topology_validation=passed`。

版本与证据：

- 版本 `v20261201-beautification-three-team-stage`，版本 ID `1796096405589`，发布时间 `2026-12-01 11:40:05 +08:00`，未部署。
- 证据说明：`docs/competition/evidence/2026-12-01-beautification-three-team-stage.md`。
- 机器记录：`docs/competition/evidence/bounded-stage-execution/beautification-three-team-run.json`。
- 截图、服务端导出及图片 SHA-256 均由 `manifest.json` 索引。

阶段结论：

- 单部门三队双审分支、部门汇合与项目级审查已在 AgentArts 控制台真实运行。
- 运行仍是 LLM 角色节点试点，不是 12 个 AgentStudio 资产的直接调用，也没有证明 Code 节点执行了确定性印章验证。
- `runtime_validation=not_run`、`execution_status=not_run`、`final_artifact_hash=not_provided`，不能表述为真实业务测试、生产部署或 AgentOps trace 已完成。

## 3. 当前验证基线

| 检查项 | 当前结果 |
|---|---|
| 全量测试 | ✅ 65 个测试文件、447 项测试通过（含生产 Trace 面板、比赛指标、七个 Skill、平台导入证据、四部门 PASS 归档、串行拓扑、阻断证据和分割阶段测试）；`campus-book-market` 另有 2 个测试文件、7 项测试通过 |
| TypeScript 强制构建 | ✅ 通过（`pnpm exec tsc --build --force`） |
| 本地治理 | ✅ 方案、产物、印章、返工、blocked、Peer Hub 均有测试 |
| 12 个 AgentStudio 队资产 | ✅ 已提交版本、未部署 |
| 6 个原生多智能体应用 | ✅ 已提交版本、未部署 |
| 三级路由探针 | ✅ `46.59s` |
| 四部门拓扑 | ✅ Hardened Master `16.82min`，`execution_status=not_run` |
| 完整单体部门流程 | 🚫 Fast/Native 均超过 15 分钟 |
| 六节点分阶段试点 | ✅ `4.08min`，`__GATE_PASS__` |
| 十一节点四阶段试点 | ✅ `7.31min`，项目整合审查 `PIS-DEMO-1`，`__GATE_PASS__` |
| 十九节点单部门三队试点 | ✅ `4.26min`，17 个 LLM 角色节点成功，项目审查戳 `PIS-DEMO-1` |
| 完整四部门分阶段交付 | ✅ 四部门设计级审查 JSON 均为 `__GATE_PASS__`，失败/停滞记录单独保留 |
| 第四阶段项目整合/最终验证 | ✅ 6 节点装配流消费四份真实部门 JSON，Code 门禁、项目审查和 Commander 均 PASS |
| 12 个 AgentStudio 资产直接调用 | 🚫 平台目前不提供原生节点，桥接未完成 |
| 生产部署 | ✅ 十节点项目装配已部署到现有 IAM 运行时 |
| AgentOps trace | ✅ 新生产 trace `be16c486622053c271a656b41c1fde56`（真实 acceptance PASS）；旧 `a490826...` 保留为设计级历史证据 |
| 真实业务测试执行 | 🟡 本地 `campus-book-market` 已完成 build/7 项测试/6 项 HTTP 检查；生产工作流使用真实验收值，但不替代四部门 backlog |
| P0-1 生产 acceptance 重跑 | ✅ execution `aeca7c20-0760-4c3b-acc2-c339223c9674`；`runtime_validation=passed`、`artifact_validation=passed`、真实 hash、`execution_status=executed` |
| P0-2 生产 Trace 面板 | ✅ Mission Control 已展示真实 trace、execution、PASS 状态和调用链 |
| P0-3 单 Agent 基线 | ✅ 3 次真实运行，门禁 3/3 PASS，独立审查 0/3，治理判定 `fail_self_review` |
| ARM64 MCP smoke | 🚫 当前机器无 Docker |

## 4. 当前真实边界

可以声称：

- 12 个 AgentStudio 单智能体资产已创建并提交版本。
- 6 个原生多智能体应用已创建并提交版本。
- 三级路由探针真实成功。
- Hardened Master 四部门拓扑真实运行成功。
- 六节点 bounded-stage 试点真实成功并提交版本。
- 十一节点单队四阶段试点真实成功，包含项目整合、独立项目整合审查和总指挥最终验证。
- 美化部 UI、UX、视觉三队分阶段试点真实成功，三路双审分支已汇入部门整合与项目级审查。
- 美化、开发、质量、维护四部均完成三队计划双审、成品双审、部门整合和独立整合审查，并归档完整部门审查 JSON。
- 6 节点项目装配流真实消费四份部门 JSON，Code 门禁诊断为空，项目整合审查和 Commander 最终验证均通过。
- 四部门阶段使用串行队通道和 `deepseek-v4.1-flash`；所有运行保持 `execution_status=not_run`。
- 本地治理和门禁逻辑通过全量测试。

不能声称：

- 四部门运行已经执行真实实现、测试、构建、迁移、EXPLAIN、部署或运行时验证。
- 每个队都由 12 个 AgentStudio 独立资产直接执行；当前仍由 LLM 角色节点承载。
- 单队四阶段试点等同于完整四部门分阶段交付。
- 三队试点等同于完整四部门交付，或已经由 12 个 AgentStudio 独立资产直接执行。
- 四部门运行已证明确定性部门印章校验、真实运行验证或生产 trace。
- 12 个 AgentStudio 资产已被 Hardened Master 直接作为 Agent API 调用。
- 真实业务测试已执行。
- 已完成生产部署。
- 已获得 AgentOps trace。
- 已满足冠军级完整交付，只差包装材料。

## 5. 关键决策记录

### D1：保留稳定回退版本

保留 `v20261124234841`，避免新工作流失败后失去可演示基线。

### D2：不把 18 节点原型当作最终架构

18 节点验证的是并行能力，不是四部门三级组织。

### D3：超过 15 分钟不再无限重试单体链路

完整部门流程超时后，切换为 bounded-stage execution。

### D4：审查与整合不增加第四级

审查部和整合部作为共享能力实例化，组织层级仍只有三级。

### D5：不伪造平台能力

没有原生单 Agent 节点、没有导入成功、没有 trace，就必须如实记录，不能用截图或本地测试替代。

### D6：施工记录与开发记录分开

- `development-record.md`：Git 历史和提交时间线。
- 本文件：施工决策、验证结果、边界与下一步验收。

## 6. 下一步施工计划

### Step 1：补齐第四阶段项目整合/最终验证（已完成，2026-12-01）

目标：

- 在当前六节点试点后增加项目整合操作员和独立项目整合审查/总指挥最终验证。
- 最终输出从部门整合 PASS 升级为项目级交付 PASS。

验收：

- AgentArts 真实运行成功；
- 总耗时仍低于 15 分钟；
- 结果同时包含项目整合审查与总指挥最终验证；
- 仍明确 `execution_status=not_run`；
- 归档版本、调用链和最终输出。

完成结果：

- 实际总耗时 `7.31min`，低于 15 分钟上限；
- 9 个 LLM 节点全部成功；
- 独立项目整合审查戳为 `PIS-DEMO-1`；
- 总指挥最终输出为 `__GATE_PASS__`；
- 版本 `v20261201-bounded-stage4-project-stage` 已提交、未部署；
- 该结果仅代表单队、单部门试点，不代表完整四部门分阶段交付。

### Step 2：跑通单部门三队分阶段链（已完成，2026-12-01）

目标：

- 美化部 UI、UX、视觉三队分别产生方案和产物审查。
- 三队完成后进入部门整合及独立审查。

验收：

- 三个队均有独立 PlanStamp/ArtifactStamp；
- 部门整合只消费已盖章产物；
- 部门和队不是同一个审查身份；
- 每阶段不超过 15 分钟；
- 失败可回原队。

完成结果：

- 19 节点、20 条边、17 个 LLM 角色节点全部执行成功；真实运行 `4.26min`，低于 15 分钟上限。
- UI、UX、视觉三队分别配置计划审查和产物审查，三组 PlanStamp/ArtifactStamp 已在拓扑和输出契约中体现。
- 三路成品审查均汇入部门整合；部门整合和项目整合分别由独立审查节点复核。
- 首次 `GATE_BLOCKED` 根因是部门整合的设计风险未闭合；修正契约归属后复跑得到 `__GATE_PASS__`，未放宽验收。
- 版本 `v20261201-beautification-three-team-stage` 已发布但未部署；证据见 `docs/competition/evidence/2026-12-01-beautification-three-team-stage.md`。
- 平台审查仍由 LLM 节点执行，尚不能证明 Code 节点的机器印章校验；三队真实失败回原队路径也未在本次试点中触发，沿用已有有界返工证据，不额外声称。

### Step 3：四部门分阶段执行（进行中，2026-12-01）

目标：

- 美化、开发、质量、维护四部按阶段执行。
- 项目层只接收四个部门都已审查的整合结果。

验收：

- 四个部门均有部门整合和独立审查；
- 缺任一部门证据时项目整合不可通过；
- 完整阶段链可在平台限制内分次完成。

当前施工结果：

- 新增可复现构建器 `scripts/agentarts-v7/build-four-department-stage-pilot.mjs`，从已验证的 19 节点三队稿生成 62 节点、70 条边、59 个 LLM 角色节点和 1 个 Code 门禁的四部门草稿。
- 四部门均有三队独立计划/计划审查/执行/成品审查、部门整合和独立整合审查；项目层由 `Project_Department_Evidence_Gate` 校验四部门 `__GATE_PASS__` 与各自 IntegrationStamp，再进入项目整合、项目整合审查和总指挥最终验证。
- 平台“试运行”校验已从 13 个配置错误清零；错误根因包括开发部整合节点复用 ID 时引用未同步、9 个队计划读取了错误的 `node_start` 输出变量名，均已修复并加结构测试。
- 首次真实运行因 12 个队计划同时启动触发 `ModelArts.81101`（4 请求/秒限流），没有归档为成功。
- 已将部门改为串行激活、部门内三队并行，首波只启动美化部 3 个队；第二次真实运行于 `2026-12-01 13:43:06` 启动，`14:05:01` 结束，平台状态“成功”，总耗时 `21.91min`，未再出现限流。
- 四部门三队与部门整合/审查全部执行完成；Code 门禁返回 `__GATE_INVALID__`，诊断四个部门输入均为非法 JSON。总指挥最终输出 `__GATE_BLOCKED__`，`validated_departments=[]`，没有伪造 PASS。
- 阻断根因：三个部门输出被 Markdown 代码围栏包裹；美化部 JSON 语法损坏；多队成品因 `1400` token 上限被截断。已提高执行节点至 `3000` token，统一严格 JSON 输出契约，并让 Code 门禁只剥离展示围栏、不修复非法字段。
- 当前结果是“四部门执行 + 正确阻断”证据，不是四部门正向验收完成；修复后仍需重跑成功路径。
- 加强 JSON 解析与输出预算后再次运行单体增强版，平台在 `14:14:05–14:29:11`、`15.10min` 返回“运行失败 / 系统异常，运行终止”；美化部完成、开发部部分完成，质量与维护部未开始。该结果归档为平台终止，不当作 PASS 或业务 blocked。
- 已新增 `scripts/agentarts-v7/build-four-department-split-stages.mjs`：生成美化/开发/质量/维护四个独立 16 节点部门阶段流，以及一个消费四份部门 JSON 的 6 节点项目装配流，避免再次触发单体平台窗口。
- 当前本地门禁测试覆盖“缺少质量部证据即 `__GATE_INVALID__`”和“跨项目旧部门证据被拒绝”；`departmentStageProof` 要求完整三阶段链，不能用合成前驱代替。
- 阻断证据：`docs/competition/evidence/2026-12-01-four-department-blocked-pilot.md` 和 `docs/competition/evidence/bounded-stage-execution/four-department-stage-blocked-run.json`。

### Step 4：12 个 AgentStudio 资产真实调用

目标：

- 通过桥接工作流、部署后的 Agent API 或其他受支持方式调用 12 个单智能体资产。

验收：

- 调用链能看到真实 Agent 资源 ID；
- 不再以 LLM prompt 冒充队 Agent；
- 每个资产均有输入、输出和运行记录。

### Step 5：部署与 AgentOps trace（✅ 已完成）

已完成：

- 十节点 project assembly 已部署到现有 IAM 运行时；
- 生产 API 使用四份部门审查 JSON 真实调用；
- 生产返回 `__GATE_PASS__`，execution `244377f7-bf75-4ea4-9385-018f94ac2455`，trace `a490826363f061bcfff862ddad14dcf`；
- Mission Control 已展示该 trace 的只读面板（P0-2）。

真值边界：这次 PASS 仍是设计级，`runtime_validation=not_run`、`artifact_validation=not_provided`、`final_artifact_hash=not_provided`。P0-1 已完成本地产物验收和门禁回放，生产侧仍需用更新后的门禁重跑。

### Step 6：量化效果与单 Agent 对比（✅ 已完成）

已完成：

- 单 Agent 基线 3 次真实运行：`deepseek-v4.1-flash`，门禁 3/3 PASS，独立审查 0/3，治理判定 `fail_self_review`；
- 单 Agent 中位耗时 9,523 ms，中位 total token 3,794；
- 治理层项目装配生产运行 34,117 ms、10 个 span、3 个 LLM span；
- 关键发现：单 Agent 可以照着 schema 输出 reviewer/Commander 字段并通过门禁，说明门禁本身不能证明独立性；
- 证据：`docs/competition/evidence/2026-12-02-single-agent-baseline.md`、`docs/competition/metrics.md`。

注意：单 Agent 只做项目装配阶段，不执行四部门完整流水线；它的 9.5s 不能和四部门 + 项目装配的总耗时直接比较。

### Step 7：比赛材料（✅ 已完成，2026-12-13 18:16:05 上传）

已完成：

- Agent 设计方案；
- 作品信息收集表；
- 作品简介与创意点；
- 团队介绍；
- 架构图；
- PPT；
- 3～5 分钟 Demo 脚本和录屏；
- 测试记录、截图和指标表。

### Step 8：最终彩排与提交（✅ 已完成，2026-12-13 18:16:05 上传）

已完成：

- 断网/超时备用方案；
- 备用录屏；
- 全部证据链接检查；
- 敏感信息脱敏；
- 提交清单双人复核；
- 最终提交包冻结；
- 官方命名规则核对（Word 与 zip）；
- 6 件材料打包、逐文件 SHA-256 校验并上传。

官网“附件上传”回执已脱敏归档为
`docs/competition/submission/platform-receipt-2026-12-13.png`。

## 7. 下一步的第一优先级

Step 3 已于 2026-12-02 完成：四个 16 节点部门阶段流分别归档部门审查 JSON，随后 6 节点项目装配流以四份真实 JSON 通过 Code 门禁、项目审查和 Commander 最终验证。

Step 1 已于 2026-12-01 完成：`v20261201-bounded-stage4-project-stage` 以 `7.31min` 跑通单队完整四阶段链路，包含项目整合、独立项目整合审查和总指挥最终验证。

Step 2 已于 2026-12-01 完成：`v20261201-beautification-three-team-stage` 以 `4.26min` 跑通美化部 UI、UX、视觉三队分阶段链路，并继续完成部门/项目整合审查与总指挥最终验证。

后续工作是把 12 个 AgentStudio 队资产接到可执行桥接路径，补确定性部门印章验证，并处理四部门历史 verification backlog。P0-1 本地验收与生产 acceptance 重跑、P0-2 Mission Control trace、P0-3 指标/单 Agent 基线、P0-4 Agent 设计方案和 P0-5～P0-8 初赛材料均已完成；初赛提交包已于 2026-12-13 18:16:05 上传。旧 `a490826...` trace 仍是设计级历史证据；新 `be16c486...` trace 的 `runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88...` 和 `execution_status=executed` 是真实生产输出。
