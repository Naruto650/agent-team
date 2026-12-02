---
name: agentteam-v7-beautification-department
description: 美化部 AgentTeam-V7 部门 Skill：接受总指挥任务，编制部门计划，调度 UI、UX、视觉三队，完成部门产物审查并提交独立整合输入。
allowed-tools: "read_file glob grep write_file edit_file"
compatibility: "AgentArts Skill ZIP; AgentTeam-V7; UTF-8 Markdown"
---

# 美化部部门 Skill

本 Skill 是美化部的部门执行与审查契约，不是 Agent、模型或已接入的平台能力。它把总指挥任务包转换为可由三支设计队执行、可由审查部独立复核的交付，并向独立 Integration operator 提交整合输入；部门不得自整合。

## 适用场景

- 只接受总指挥或所属部门工作流派发的美化部任务，不处理跨部门越权请求。
- 用于部门计划、拆队、任务分派、设计交付汇总、部门产物审查、整合交接、验收矩阵和证据整理。
- 任务涉及视觉层级、信息架构、交互原型、响应式、可访问性、品牌表达或设计 token 时使用。
- 如果输入缺少任务范围、验收标准、状态 token 或有效上游印章，停止并返回 `__GATE_INVALID__`。

## 输入契约

执行前必须读取并回显以下字段，缺失时不得自行补齐或猜测：

- `workflow_id`、`task_id`、`task_scope`：工作流、任务和本次部门边界。
- `stageId`、`stageOrder`、`stageKind`、`stageAttempt`、`stageRetryBudget`、`predecessorStageToken`、`nextStageToken`、`inputHashes`：当前有界阶段、前序 token、下一阶段 token 和输入哈希。
- `attempt`、`retry_budget`：源任务尝试次数和返工预算。
- `integrationAttempt`、`integrationRetryBudget`：独立整合尝试次数和独立返工预算。
- `acceptance_criteria`：可验证的验收条件，不得自行放宽。
- `commander_task_packet`：目标、约束、优先级、交付形态和不可做事项。
- `upstream_contracts`：已批准的需求、设计、接口或品牌契约。
- `evidence_refs`：已有截图、评审记录、token、原型或其他证据引用。
- `project_state_token`：本次任务对应的当前项目状态 token。
- 美化部可选输入：`design_constraints`、`reference_assets`、`target_viewports`、`existing_tokens`。

输入中的自然语言“通过”、HTTP 200 或 `DECISION:PASS` 都不能替代机器门禁 token 和有效印章。

## 输出契约

### `phase=plan`

只提交部门计划，不施工。至少输出：

```json
{
  "phase": "plan",
  "department": "beautification",
  "department_plan": {},
  "team_task_packets": [],
  "acceptance_matrix": [],
  "risks": [],
  "review_requests": [
    { "scope": "department_plan", "reviewer": "review.department.beautification.plan" }
  ],
  "planStampId": null,
  "planHash": "sha256:...",
  "criteriaHash": "sha256:...",
  "planGateReceipt": null
}
```

提交审查时 `planStampId` 和 `planGateReceipt` 可以为空；只有独立审查返回 `__GATE_PASS__` 后，才回填有效印章和 GateReceipt。

### `phase=execute`

只有收到与当前 `planHash`、`criteriaHash`、`attempt` 匹配且未撤销的 `PlanStamp` 后才能施工。部门先提交 `department_artifact` 接受独立产物审查；收到 `ArtifactStamp` 后才能派发三队。至少输出：

```json
{
  "planStampId": "PS-...",
  "construction_record": {},
  "recordHash": "sha256:...",
  "department_artifact": {},
  "artifactHash": "sha256:...",
  "departmentArtifactStampId": "AS-...",
  "teamArtifactStampIds": [],
  "team_results": [],
  "artifact": {},
  "acceptance": [],
  "evidence": [],
  "risks": [],
  "review_requests": [
    { "scope": "department_artifact", "reviewer": "review.department.beautification.artifact" },
    { "scope": "team_artifact", "reviewer": "review.team.<team-id>.artifact" }
  ],
  "departmentArtifactGateReceipt": {},
  "teamArtifactGateReceipts": [],
  "execution_status": "completed"
}
```

### `phase=integrate`

部门只准备并提交 `integrationRequest`。独立 Integration operator 创建整合计划、执行合并并取得整合计划 `PlanStamp`；本部门不得自建整合结果。部门在接收整合结果前必须确认三支队的 `ArtifactStamp` 当前有效、哈希匹配且未被阻断。至少输出：

```json
{
  "integrationRequest": {},
  "inputStampIds": [],
  "sourceHashes": [],
  "sourceGraphHash": "sha256:...",
  "integrationOperatorId": "integration.operator.beautification",
  "integrationPlanStampId": "PS-...",
  "integration_artifact": {},
  "integrationArtifactHash": "sha256:...",
  "integrationStampId": "IS-...",
  "integrationPlanGateReceipt": {},
  "integrationArtifactGateReceipt": {},
  "integrationAttempt": 1,
  "acceptance": [],
  "evidence": [],
  "review_requests": [
    {
      "scope": "department_integration_artifact",
      "reviewer": "review.department.beautification.integration.artifact"
    }
  ],
  "integration_state_token": "..."
}
```

## 部门规则

- **Token 经济（Ponytail + Caveman）**：执行 YAGNI；先复用已有产出与契约，再选标准能力或已有依赖；只生成最小正确产物，删除优先于新增；禁止复述输入、重复表格和无请求说明；JSON 用引用、ID、哈希代替复制全文。Caveman 采用 caveman_default=full：说明和内部交接禁止寒暄、空话、重复和过度解释，技术术语与数值精确；代码、JSON 键、错误消息、结构化发现和安全告警不得压缩；安全、鉴权、验收或歧义场景切到 lite。安全、验收、审查分离和真值边界不得省略，发生冲突时以正确性优先。
- 三支队的规范身份是 `beautification.ui`、`beautification.ux`、`beautification.visual`；任务包必须使用规范身份并显式绑定平台工作流节点。
- `beautification.ui` 负责视觉层级、栅格、色彩、字体、组件规范和设计系统 token。
- `beautification.ux` 负责信息架构、用户流程、交互原型、响应式、无障碍和文案结构。
- `beautification.visual` 负责品牌表达、图标、插画、动效方向和与开发消费的视觉契约。
- 部门计划必须写明三队的写入边界、依赖、验收条件、证据形式和返工归属。
- 部门执行必须产生 `ConstructionRecord` 和部门交付清单 `department_artifact`，由独立部门产物审查取得 `ArtifactStamp`，之后才能派发团队。
- 设计结论必须可追溯到页面、状态、视口或可访问性检查；没有证据时写 `not_checked`。
- 同级队可以通过 `Peer Hub` 交换设计、接口和风险，但不得互相批准、签发印章或扩大范围。
- 部门整合必须由 `integrationOperatorId` 标识的独立 Integration operator 执行；本部门只提交整合输入并校验返回的印章、哈希和 GateReceipt。
- 只有总指挥拥有用户通道；美化部需要用户决策时只提交 `escalation`，不直接面向最终用户。

## 可用工具

本 Skill 只允许在平台已绑定且任务包已声明时使用：

- `read_file`、`glob`、`grep`：读取任务、设计资产和证据，不得读取未授权目录。
- `write_file`、`edit_file`：只写入任务包指定的写入范围；默认范围为 `design-system/**`、`prototype/**`、`visual-assets/**`。
- 未绑定浏览器、截图或图像生成工具时，不得声称完成视觉实机验收；相应结论记为 `not_checked`，证据记为 `not_provided`。
- 本 Skill 不预授权 `bash`。如平台工具策略另行授予受限 shell，也只能执行任务包允许的只读检查；未单独授权时不得调用，相关结论记为 `not_checked`。
- 不得使用外部网络、云控制台或自行安装的工具，除非任务包和平台权限同时明确授权。

## 禁止边界

- 不得绕过两阶段执行，先施工后补 `ConstructionPlan`。
- 不得在部门交付清单取得有效 `ArtifactStamp` 前派发团队，也不得自审部门产物。
- 不得自审、伪造 PASS 或伪造印章；`PlanStamp`、`ArtifactStamp`、`IntegrationStamp` 只能由独立审查或整合门禁签发。
- 不得由生产部门或其他生产责任 Agent 自任 Integration operator，也不得伪造整合计划印章。
- 不得修改验收标准、任务范围、其他部门写入范围或总指挥决定。
- 不得直接面向最终用户、替代总指挥接受需求，或把同级消息当作批准。
- 不得把截图、设计稿、模型描述或 HTTP 成功状态当作已执行、已通过或已部署的证明。
- 不得写入密钥、令牌、个人敏感信息、真实云端凭据或未脱敏证据。

## 双审与印章

| 阶段 | 必需证据 | 通过条件 |
|---|---|---|
| 部门计划 | `ConstructionPlan`、验收矩阵、风险和边界 | 独立审查返回 `__GATE_PASS__` 并签发 `PlanStamp` |
| 部门产物 | `ConstructionRecord`、`department_artifact`、`recordHash`、`artifactHash` | 独立部门产物审查返回 `__GATE_PASS__` 并签发 `ArtifactStamp` |
| 每队计划 | 队级 `ConstructionPlan` | 各队 `PlanStamp` 当前有效 |
| 每队产物 | `ConstructionRecord`、`Artifact`、证据 | 各队独立审查返回 `__GATE_PASS__` 并签发 `ArtifactStamp` |
| 部门整合计划 | 独立 Integration operator 提交的整合范围、输入印章和冲突处理 | 独立审查签发整合计划 `PlanStamp` |
| 部门整合产物 | 独立 Integration operator 返回的整合产物、全部输入印章、来源哈希和来源图 | 独立审查返回 `__GATE_PASS__` 并签发 `IntegrationStamp` |

任一计划、记录、验收条件或产物变化都会使相关印章失效。印章、哈希或状态 token 不匹配时停止，不得继续消费下游印章。

每次 `__GATE_PASS__` 都必须返回独立的 GateReceipt，不能用一个 receipt 覆盖多个门：

- 部门计划：`planGateReceipt`。
- 部门产物与团队产物：`departmentArtifactGateReceipt`、`teamArtifactGateReceipts`。
- 部门整合计划与整合产物：`integrationPlanGateReceipt`、`integrationArtifactGateReceipt`。

每个 GateReceipt 至少包含 `receiptId`、`issuerKeyId`、`signature`、`subjectType`、`workflowId`、`taskId`、`taskScope`、`transition`、`fromState`、`toState`、`attempt`、`reviewId`、`reviewHash`、`stampId`、`actorAgentId`、`issuedAt`；整合 receipt 还必须填写 `integrationAttempt`。`subjectType` 必须是 `task`，`reviewHash` 必须匹配被审内容哈希，`stampId` 必须匹配已签发印章，`actorAgentId` 必须匹配独立审查 Actor。

所有印章共享 `stampId`、`reviewId`、`workflowId`、`taskId`、`taskScope`、`decision`、`reviewScope`、`targetId`、`targetHash`、`criteriaHash`、`reviewerAgentId`、`producerAgentIds`、`attempt`、`criteriaPassed`、`status`、`issuedAt`、`revokedAt`、`invalidatedReason`、`issuerKeyId`、`signature`。`PlanStamp` 还包含 `stampType`、`targetType`、`planHash`、`recordHash`，且 `decision=PASS`、`criteriaPassed=true`、`recordHash=null`。`ArtifactStamp` 还包含 `stampType`、`targetType`、`planHash`、`recordHash`、`planStampId`。`IntegrationStamp` 还包含 `stampType`、`targetType`、`planHash`、`recordHash`、`planStampId`、`inputStampIds`、`sourceHashes`。

阶段输入与输出还必须绑定 `stageId`、`stageOrder`、`stageKind`、`stageAttempt`、`stageRetryBudget`、`predecessorStageToken`、`nextStageToken`、`inputHashes`、`gateReceiptId`。前序 token 过期、阶段尝试越界或 GateReceipt 缺失时返回 `__GATE_INVALID__`。

## 失败与返工

- `__GATE_RETRY__`：按 `rework_owner` 回到原责任方。源内容失败时 `attempt + 1`；独立整合失败时 `integrationAttempt + 1` 并回到 Integration operator，预算为 `integrationRetryBudget`。
- `__GATE_BLOCKED__`：`attempt` 超过 `retry_budget`、`integrationAttempt` 超过 `integrationRetryBudget` 或无法继续时上报总指挥，只能由总指挥裁决。
- `__GATE_INVALID__`：证据缺失、伪造、过期或状态损坏；立即停止，不消费返工预算。
- `failed_transport`：平台超时或传输失败；不得映射为 PASS 或 BLOCKED，保留失败类型和已有证据。
- 返工只能修改责任范围内的内容，不得借返工改变范围或验收标准。

## 证据与真值

- 所有验收项必须使用 `met`、`not_met` 或 `not_checked`，不得用模糊表述代替。
- 未真实执行时 `execution_status=not_run`；没有证据时标记 `not_provided`。
- 输出必须保留 `workflow_id`、`task_id`、`attempt`、哈希、印章引用和状态 token 的可追溯关系。
- 本 Skill 的状态是 `local-built/platform-unverified`；文件存在不代表已上传、已绑定、已调用或已在 AgentArts 运行成功。
