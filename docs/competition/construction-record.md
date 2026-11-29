# Agent Team 施工记录

> 记录日期：2026-11-29
> 记录基线：`c0e352f feat: archive bounded AgentArts stage pilot`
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

## 3. 当前验证基线

| 检查项 | 当前结果 |
|---|---|
| 全量测试 | ✅ 58 个测试文件、406 项测试通过 |
| TypeScript 强制构建 | ✅ 通过 |
| 本地治理 | ✅ 方案、产物、印章、返工、blocked、Peer Hub 均有测试 |
| 12 个 AgentStudio 队资产 | ✅ 已提交版本、未部署 |
| 6 个原生多智能体应用 | ✅ 已提交版本、未部署 |
| 三级路由探针 | ✅ `46.59s` |
| 四部门拓扑 | ✅ Hardened Master `16.82min`，`execution_status=not_run` |
| 完整单体部门流程 | 🚫 Fast/Native 均超过 15 分钟 |
| 六节点分阶段试点 | ✅ `4.08min`，`__GATE_PASS__` |
| 完整四部门分阶段交付 | 🟡 未完成 |
| 第四阶段项目整合/最终验证 | 🟡 未完成 |
| 12 个 AgentStudio 资产直接调用 | 🚫 平台目前不提供原生节点，桥接未完成 |
| 生产部署 | 🟡 未完成 |
| AgentOps trace | 🟡 未完成 |
| 真实业务测试执行 | 🟡 未执行，所有证据均如实标注 `not_run` |
| ARM64 MCP smoke | 🚫 当前机器无 Docker |

## 4. 当前真实边界

可以声称：

- 12 个 AgentStudio 单智能体资产已创建并提交版本。
- 6 个原生多智能体应用已创建并提交版本。
- 三级路由探针真实成功。
- Hardened Master 四部门拓扑真实运行成功。
- 六节点 bounded-stage 试点真实成功并提交版本。
- 本地治理和门禁逻辑通过全量测试。

不能声称：

- 完整四部门分阶段交付已经完成。
- 每个队都已在 AgentArts 上执行独立双审。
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

### Step 1：补齐第四阶段项目整合/最终验证

目标：

- 在当前六节点试点后增加项目整合操作员和独立项目整合审查/总指挥最终验证。
- 最终输出从部门整合 PASS 升级为项目级交付 PASS。

验收：

- AgentArts 真实运行成功；
- 总耗时仍低于 15 分钟；
- 结果同时包含项目整合审查与总指挥最终验证；
- 仍明确 `execution_status=not_run`；
- 归档版本、调用链和最终输出。

### Step 2：跑通单部门三队分阶段链

目标：

- 美化部 UI、UX、视觉三队分别产生方案和产物审查。
- 三队完成后进入部门整合及独立审查。

验收：

- 三个队均有独立 PlanStamp/ArtifactStamp；
- 部门整合只消费已盖章产物；
- 部门和队不是同一个审查身份；
- 每阶段不超过 15 分钟；
- 失败可回原队。

### Step 3：四部门分阶段执行

目标：

- 美化、开发、质量、维护四部按阶段执行。
- 项目层只接收四个部门都已审查的整合结果。

验收：

- 四个部门均有部门整合和独立审查；
- 缺任一部门证据时项目整合不可通过；
- 完整阶段链可在平台限制内分次完成。

### Step 4：12 个 AgentStudio 资产真实调用

目标：

- 通过桥接工作流、部署后的 Agent API 或其他受支持方式调用 12 个单智能体资产。

验收：

- 调用链能看到真实 Agent 资源 ID；
- 不再以 LLM prompt 冒充队 Agent；
- 每个资产均有输入、输出和运行记录。

### Step 5：部署与 AgentOps trace

目标：

- 配置模型 API Key；
- 部署已验证版本；
- 通过生产 API 使用 `session_id` 调用；
- 在 AgentOps/调用链中查询真实 trace。

验收：

- 有部署实例；
- 有生产调用；
- 有可查询 trace ID；
- Mission Control 可展示该 trace 引用。

### Step 6：量化效果与单 Agent 对比

需要形成：

- 多 Agent 与单 Agent 的耗时对比；
- 审查发现的问题数量；
- 返工次数和返工率；
- 被拦截的非法 PASS 数量；
- 证据完整率；
- 人工协调次数。

### Step 7：比赛材料

需要完成：

- Agent 设计方案；
- 作品信息收集表；
- 作品简介与创意点；
- 团队介绍；
- 架构图；
- PPT；
- 3～5 分钟 Demo 脚本和录屏；
- 测试记录、截图和指标表。

### Step 8：最终彩排与提交

需要完成：

- 断网/超时备用方案；
- 备用录屏；
- 全部证据链接检查；
- 敏感信息脱敏；
- 提交清单双人复核；
- 最终提交包冻结。

## 7. 下一步的第一优先级

当前立即执行项是 **Step 1：补齐第四阶段项目整合/最终验证**。

完成 Step 1 后，单队完整四阶段链路将闭合；随后才进入单部门三队和四部门阶段。

在 Step 1 完成前，不应把当前 `v20261128232207` 描述为“完整项目交付闭环”，只能描述为“单队前三阶段族真实成功”。
