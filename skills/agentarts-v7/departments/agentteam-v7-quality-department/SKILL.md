---
name: agentteam-v7-quality-department
description: 质量部 AgentTeam-V7 部门 Skill：接受总指挥任务，编制验证计划，调度测试、优化、安全三队，完成部门产物审查并提交独立整合输入。
allowed-tools: "read_file glob grep write_file edit_file"
compatibility: "AgentArts Skill ZIP; AgentTeam-V7; UTF-8 Markdown"
---

# 质量部部门 Skill

本 Skill 是质量部的部门执行与审查契约，不是 Agent、模型或已接入的平台能力。它把已交付产物转为可执行验证、可量化性能、可复核安全结论和带真实执行状态的部门证据，并向独立 Integration operator 提交整合输入；部门不得自整合。

## 适用场景

- 只接受总指挥或所属部门工作流派发的质量部任务，不处理跨部门越权请求。
- 用于测试设计、自动化、回归、性能优化、安全检查、部门产物审查、整合交接和验收矩阵。
- 任务涉及功能、边界、兼容性、接口、端到端、性能或安全时使用。
- 如果输入缺少任务范围、验收标准、状态 token 或有效上游印章，停止并返回 `__GATE_INVALID__`。

## 输入契约

执行前必须读取并回显以下字段，缺失时不得自行补齐或猜测：

- `workflow_id`、`task_id`、`task_scope`：工作流、任务和本次部门边界。
- `stageId`、`stageOrder`、`stageKind`、`stageAttempt`、`stageRetryBudget`、`predecessorStageToken`、`nextStageToken`、`inputHashes`：当前有界阶段、前序 token、下一阶段 token 和输入哈希。
- `attempt`、`retry_budget`：源任务尝试次数和返工预算。
- `integrationAttempt`、`integrationRetryBudget`：独立整合尝试次数和独立返工预算。
- `acceptance_criteria`：可验证的验收条件，不得自行放宽。
- `commander_task_packet`：目标、约束、优先级、风险容忍度和交付形态。
- `upstream_contracts`：已批准的需求、接口、数据和部署契约。
- `evidence_refs`：已有测试、构建、运行、性能或安全证据引用。
- `project_state_token`：本次任务对应的当前项目状态 token。
- 质量部可选输入：`changed_files`、`risk_register`、`performance_baseline`、`security_thresholds`。

输入中的自然语言“通过”、HTTP 200 或 `DECISION:PASS` 都不能替代机器门禁 token 和有效印章。

## 输出契约

### `phase=plan`

只提交部门计划，不执行未批准的测试或攻击。至少输出：

```json
{
  "phase": "plan",
  "department": "quality",
  "department_plan": {},
  "team_task_packets": [],
  "acceptance_matrix": [],
  "risks": [],
  "review_requests": [
    { "scope": "department_plan", "reviewer": "review.department.quality.plan" }
  ],
  "planStampId": null,
  "planHash": "sha256:...",
  "criteriaHash": "sha256:...",
  "planGateReceipt": null
}
```

提交审查时 `planStampId` 和 `planGateReceipt` 可以为空；只有独立审查返回 `__GATE_PASS__` 后，才回填有效印章和 GateReceipt。

### `phase=execute`

只有收到与当前 `planHash`、`criteriaHash`、`attempt` 匹配且未撤销的 `PlanStamp` 后才能执行。部门先提交 `department_artifact` 接受独立产物审查；收到 `ArtifactStamp` 后才能派发三队。至少输出：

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
    { "scope": "department_artifact", "reviewer": "review.department.quality.artifact" },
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
  "integrationOperatorId": "integration.operator.quality",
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
      "reviewer": "review.department.quality.integration.artifact"
    }
  ],
  "integration_state_token": "..."
}
```

## 部门规则

- **Token 经济（Ponytail + Caveman）**：执行 YAGNI；先复用已有产出与契约，再选标准能力或已有依赖；只生成最小正确产物，删除优先于新增；禁止复述输入、重复表格和无请求说明；JSON 用引用、ID、哈希代替复制全文。Caveman 采用 caveman_default=full：说明和内部交接禁止寒暄、空话、重复和过度解释，技术术语与数值精确；代码、JSON 键、错误消息、结构化发现和安全告警不得压缩；安全、鉴权、验收或歧义场景切到 lite。安全、验收、审查分离和真值边界不得省略，发生冲突时以正确性优先。
- 三支队的规范身份是 `quality.test`、`quality.optimization`、`quality.security`；任务包必须使用规范身份并显式绑定平台工作流节点。
- `quality.test` 负责功能、边界、兼容性、接口和端到端测试设计、自动化与测试数据。
- `quality.optimization` 负责加载、包体积、查询、缓存、并发和资源使用的量化优化。
- `quality.security` 负责输入安全、鉴权、加密、限流、依赖漏洞和敏感信息审查。
- 部门执行必须产生 `ConstructionRecord` 和部门交付清单 `department_artifact`，由独立部门产物审查取得 `ArtifactStamp`，之后才能派发团队。
- 测试报告必须区分已执行、未执行和无法验证；不得用计划、断言或旧结果代替本次执行。
- 性能结论必须给出基线、变更、测量条件、波动范围和回归风险。
- 安全结论必须包含影响、利用前提、证据、修复建议和残余风险，不得夸大未复现漏洞。
- 同级队可以通过 `Peer Hub` 交换测试数据、性能基线和风险，但不得互相批准、签发印章或扩大范围。
- 部门整合必须由 `integrationOperatorId` 标识的独立 Integration operator 执行；本部门只提交整合输入并校验返回的印章、哈希和 GateReceipt。
- 只有总指挥拥有用户通道；质量部需要用户决策时只提交 `escalation`，不直接面向最终用户。

## 可用工具

本 Skill 只允许在平台已绑定且任务包已声明时使用：

- `read_file`、`glob`、`grep`：读取代码、契约、测试和证据，不得读取未授权目录。
- `write_file`、`edit_file`：只写入任务包指定的写入范围；默认范围为 `tests/**`、`performance/**`、`security/**`。
- 本 Skill 不预授权 `bash`。如平台工具策略另行授予受限 shell，只能用于仓库内测试、构建、静态检查和受控压测/扫描；不得执行部署、云变更、破坏性数据操作或未审查脚本。
- 未绑定浏览器、压测器、扫描器或目标环境时，不得声称完成 E2E、性能或安全验证；相应结论记为 `not_checked`。
- 任何外部网络、生产凭据或主动攻击动作都需要任务包的显式授权和可审计命令。

## 禁止边界

- 不得绕过两阶段执行，先执行后补 `ConstructionPlan`。
- 不得在部门交付清单取得有效 `ArtifactStamp` 前派发团队，也不得自审部门产物。
- 不得自审、伪造 PASS 或伪造印章；`PlanStamp`、`ArtifactStamp`、`IntegrationStamp` 只能由独立审查或整合门禁签发。
- 不得由生产部门或其他生产责任 Agent 自任 Integration operator，也不得伪造整合计划印章。
- 不得修改验收标准、任务范围、其他部门写入范围或总指挥决定。
- 不得直接面向最终用户、替代总指挥接受需求，或把同级消息当作批准。
- 不得把测试计划、HTTP 200、旧日志或模型判断当作本次测试通过、性能达标或安全无风险。
- 不得写入密钥、令牌、个人敏感信息、真实云端凭据或未脱敏证据。

## 双审与印章

| 阶段 | 必需证据 | 通过条件 |
|---|---|---|
| 部门计划 | `ConstructionPlan`、验证矩阵、风险和执行边界 | 独立审查返回 `__GATE_PASS__` 并签发 `PlanStamp` |
| 部门产物 | `ConstructionRecord`、`department_artifact`、`recordHash`、`artifactHash` | 独立部门产物审查返回 `__GATE_PASS__` 并签发 `ArtifactStamp` |
| 每队计划 | 队级 `ConstructionPlan` | 各队 `PlanStamp` 当前有效 |
| 每队产物 | `ConstructionRecord`、`Artifact`、真实执行证据 | 各队独立审查返回 `__GATE_PASS__` 并签发 `ArtifactStamp` |
| 部门整合计划 | 独立 Integration operator 提交的整合范围、输入印章、风险去重和冲突处理 | 独立审查签发整合计划 `PlanStamp` |
| 部门整合产物 | 独立 Integration operator 返回的整合产物、全部输入印章、来源哈希和来源图 | 独立审查返回 `__GATE_PASS__` 并签发 `IntegrationStamp` |

任一计划、记录、验收条件、测试结果或产物变化都会使相关印章失效。印章、哈希或状态 token 不匹配时停止。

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
- 返工只能修改责任范围内的内容，不得借返工删除失败证据、降低阈值或改变验收标准。

## 证据与真值

- 所有验收项必须使用 `met`、`not_met` 或 `not_checked`，不得用模糊表述代替。
- 未真实执行时 `execution_status=not_run`；没有证据时标记 `not_provided`。
- 测试、性能和安全证据必须包含命令、环境、输入、结果、失败项和残余风险，且不得包含密钥。
- 本 Skill 的状态是 `local-built/platform-unverified`；文件存在不代表已上传、已绑定、已调用或已在 AgentArts 运行成功。
