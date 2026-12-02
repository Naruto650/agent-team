# AgentArts 部门与治理角色 Skill

> 真值边界：本文记录的是 **四个部门 + 三个治理角色** 的本地 Skill 源包、结构校验和 ZIP 构建结果。没有执行 AgentArts 上传、绑定、调用或 AgentOps trace 验证，不能据此声称云端已接入或运行成功。

## 1. 审计结论

仓库当前已有 12 个 AgentStudio 团队 Agent 资产，四个业务部门各 3 个：

| 部门 | 规范团队身份 | 现有资产结构 | 部门专属 Skill |
|---|---|---|---|
| 美化部 | `beautification.ui`、`beautification.ux`、`beautification.visual` | 3 个已提交版本的团队 Agent 资产 | 原缺口；已补本地源包 |
| 开发部 | `development.frontend`、`development.backend`、`development.database` | 3 个已提交版本的团队 Agent 资产 | 原缺口；已补本地源包 |
| 质量部 | `quality.test`、`quality.optimization`、`quality.security` | 3 个已提交版本的团队 Agent 资产 | 原缺口；已补本地源包 |
| 维护部 | `maintenance.deployment`、`maintenance.operations`、`maintenance.iteration` | 3 个已提交版本的团队 Agent 资产 | 原缺口；已补本地源包 |

除业务部门外，三个横切治理角色也各有独立 Skill：

| 角色 | 核心职责 | 本地 Skill |
|---|---|---|
| 总指挥 | 唯一用户通道、项目规划、派遣、终审、blocked 裁决 | `agentteam-v7-commander` |
| 审查部 | 按 scope 独立审查计划、产物和整合结果，仅签发印章 | `agentteam-v7-review` |
| 整合部 | 独立执行部门/项目合并，提交审查部复审，不自审 | `agentteam-v7-integration` |

同时确认：

- 12 个团队 Agent 的 `dsl.skills`、`dsl.tools` 和 `dsl.mcp_servers` 均为空。
- AgentStudio 团队资产的 `status` 为 `draft`，版本已提交但未部署。
- 仓库已有四个部门工作流资产，但工作流不是 Skill，也没有向团队 Agent 提供可复用 Skill。
- 仓库没有部门级 AgentStudio Agent 资产；本次补的是部门级 Skill 源包，不是新 Agent。
- 总指挥、审查部和整合部此前也没有独立 Skill；本次新增三个治理角色源包，但未创建或修改平台 Agent。

## 2. 已发现的命名漂移

现有部门工作流的三队节点名与 12 团队资产注册表不完全一致：

| 部门 | 部门工作流旧节点名 | 规范团队身份 |
|---|---|---|
| 美化部 | `Visual_Design_Team`、`Prototype_Team`、`UX_Content_Team` | `beautification.ui`、`beautification.ux`、`beautification.visual` |
| 开发部 | `Frontend_Team`、`Backend_Team`、`Integration_API_Team` | `development.frontend`、`development.backend`、`development.database` |
| 质量部 | `Test_Design_Team`、`Automation_Team`、`Release_Validation_Team` | `quality.test`、`quality.optimization`、`quality.security` |
| 维护部 | `Build_Deploy_Team`、`Database_Ops_Team`、`Observability_Team` | `maintenance.deployment`、`maintenance.operations`、`maintenance.iteration` |

本实现以 `team-agent-manifest.json` 的 12 个规范身份为 Skill 的团队范围，没有修改受保护的部门阶段构建器、阶段定义或运行结果。真正发布前必须做显式映射，不能默默把旧节点名当作新身份。

## 3. Skill 资产

源目录：

```text
skills/agentarts-v7/departments/
├─ registry.json
├─ agentteam-v7-beautification-department/
│  └─ SKILL.md
├─ agentteam-v7-development-department/
│  └─ SKILL.md
├─ agentteam-v7-quality-department/
│  └─ SKILL.md
└─ agentteam-v7-maintenance-department/
   └─ SKILL.md

skills/agentarts-v7/roles/
├─ registry.json
├─ agentteam-v7-commander/
│  └─ SKILL.md
├─ agentteam-v7-review/
│  └─ SKILL.md
└─ agentteam-v7-integration/
   └─ SKILL.md
```

七个 Skill 均使用 AgentArts Skill 要求的独立目录和根级 `SKILL.md`。构建脚本共生成七个 ZIP，每个 ZIP 只有一个以 Skill 名命名的根目录。

`registry.json` 固定以下公共契约：

- 阶段顺序：`plan` → `execute` → `integrate`。
- 机器门禁：`__GATE_PASS__`、`__GATE_RETRY__`、`__GATE_BLOCKED__`、`__GATE_INVALID__`。
- 印章：`PlanStamp`、`ArtifactStamp`、`IntegrationStamp`。
- GateReceipt：`subjectType=task`，绑定 `reviewHash`、`stampId` 和独立审查 `actorAgentId`；不同门使用独立 receipt。
- 真值：`met`、`not_met`、`not_checked`。
- 执行状态：`not_run`、`completed`、`failed`。
- 有界阶段：`stageId`、`stageOrder`、`predecessorStageToken`、`nextStageToken` 和 `inputHashes`。
- 独立预算：源任务使用 `attempt`/`retry_budget`，整合使用 `integrationAttempt`/`integrationRetryBudget`。
- 用户通道：只有总指挥；部门只提交 `escalation`。
- 审查分离：生产责任 Agent 与审查实例不能相同。
- 整合执行：只由独立 Integration operator 执行，部门不能自整合。

## 4. 双审与印章映射

| 交付点 | 必需方案/记录 | 审查结果 |
|---|---|---|
| 总指挥项目计划 | 项目计划、任务 DAG、激活范围、验收与预算 | `review.commander.plan` 签发 `PlanStamp` |
| 总指挥最终交付 | 最终交付清单、全部部门印章和证据 | `review.commander.delivery` 独立审查 |
| 部门计划 | `ConstructionPlan`、验收矩阵、边界和风险 | 独立审查签发 `PlanStamp` |
| 部门产物 | `ConstructionRecord`、部门交付清单、`recordHash`、`artifactHash` | 独立部门产物审查签发 `ArtifactStamp`，之后才能派发团队 |
| 每队计划 | 队级 `ConstructionPlan` | 各队独立审查签发 `PlanStamp` |
| 每队产物 | `ConstructionRecord`、`Artifact` 和证据 | 各队独立审查签发 `ArtifactStamp` |
| 部门整合计划 | 部门提交整合输入；独立 Integration operator 创建整合计划和冲突处理 | 独立审查签发整合计划 `PlanStamp` |
| 部门整合产物 | 独立 Integration operator 返回整合产物、来源哈希和全部输入印章 | 独立审查签发 `IntegrationStamp` |
| 项目整合计划 | 整合部验证四份有效部门证据并制定合并策略 | 审查部签发整合计划 `PlanStamp` |
| 项目整合产物 | 整合部返回项目整合 JSON、来源图和全部输入印章 | `review.project.integration` 签发 `IntegrationStamp` |

任一计划、记录、验收条件或产物变化都会使相关印章失效。`DECISION:PASS`、自然语言“通过”或 HTTP 200 不是机器门禁通过条件。

每个 `__GATE_PASS__` 都必须返回独立 GateReceipt，不能用同一个对象覆盖多个门：

- 部门计划使用 `planGateReceipt`。
- 部门产物和团队产物使用 `departmentArtifactGateReceipt`、`teamArtifactGateReceipts`。
- 整合计划和整合产物使用 `integrationPlanGateReceipt`、`integrationArtifactGateReceipt`。

receipt 必须绑定被审内容哈希、`stampId` 和独立审查 Actor。阶段输出还必须保留前序/下一阶段 token，不能把一个阶段的 PASS 复用于后续阶段。

## 5. 工具与边界

| 部门 | Skill `allowed-tools` | 默认写入域 |
|---|---|---|
| 美化部 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `design-system/**`、`prototype/**`、`visual-assets/**` |
| 开发部 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `src/frontend/**`、`src/backend/**`、`db/migrations/**` |
| 质量部 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `tests/**`、`performance/**`、`security/**` |
| 维护部 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `deploy/**`、`ops/**`、`docs/runbooks/**` |
| 总指挥 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `docs/governance/commander/**`、`.team/commander/**` |
| 审查部 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `docs/reviews/**`、`.team/reviews/**` |
| 整合部 | `read_file`、`glob`、`grep`、`write_file`、`edit_file` | `docs/integration/**`、`.team/integration/**` |

工具权限不是平台已绑定能力。Skill 不预授权 `bash`；如运行环境需要 shell，必须由平台工具策略单独授予受限命令。Skill 明确禁止：

- 绕过两阶段执行或自审签发印章。
- 修改验收标准、任务范围或其他部门写入域。
- 直接面向最终用户，或把同级 `Peer Hub` 消息当作批准。
- 把未执行、HTTP 200、构建成功或配置完成当作测试通过、部署成功或生产可用。
- 写入密钥、令牌、个人敏感信息或真实云端凭据。

## 6. 本地构建与校验

```bash
pnpm skills:validate
pnpm skills:build
pnpm exec vitest run tests/agentarts-v7-department-skills.test.ts
pnpm exec vitest run tests/agentarts-v7-role-skills.test.ts
```

`pnpm skills:build` 同时执行部门构建和角色构建，输出到被 `.gitignore` 排除的目录：

- `dist/agentarts-v7/department-skills/`：四个部门 Skill ZIP 和 manifest；
- `dist/agentarts-v7/role-skills/`：三个治理角色 Skill ZIP 和 manifest；
- 所有包保持 `platformState=not_uploaded`、`runtimeState=not_invoked`。

校验器会检查四个部门、12 个团队身份以及总指挥/审查/整合三个角色；覆盖 frontmatter 字段、必需章节、输入输出、门禁 token、三类印章、GateReceipt 字段、印章哈希绑定、有界阶段字段、独立整合预算、工具白名单、禁止自审、唯一用户通道和 ZIP 结构。测试还用仓库真实的 `GateReceiptSchema`、`PlanStampSchema`、`ArtifactStampSchema`、`IntegrationStampSchema` 和 `BoundedStageEnvelopeSchema` 解析 fixture，避免只做关键词检查。

## 7. 发布到 AgentArts 仍需完成的平台步骤

以下步骤均未执行。另据 AgentArts Skill 文档，当前版本只支持 Skill 的导入、管理和浏览，尚不支持在智能体中调用；因此“导入成功”也不能被描述为“部门已可运行”。

1. 在 AgentArts Skill 管理入口分别上传七个 ZIP，确认平台接受 `SKILL.md` 的 frontmatter、名称、许可证和工具字段。
2. 记录平台返回的 Skill ID、版本号、上传状态和平台计算的内容哈希，回写到本地注册表或独立证据记录。
3. 确认当前区域和平台版本是否已开放 Skill 在智能体/工作流中的调用；若未开放，只能记录为“已上传、不可调用”，不能继续声称已绑定。
4. 平台开放调用后，再将部门 Skill 绑定到对应业务部/团队，把角色 Skill 绑定到总指挥、审查实例和整合实例；当前 12 个团队 Agent 的 `skills` 和 `tools` 仍为空，绑定后需要重新提交版本。
5. 明确并修复部门工作流旧队名与 12 个规范团队身份的映射，再让工作流显式引用目标 Skill 和团队版本。
6. 为 Agent 配置真实工具权限；Skill 的 `allowed-tools` 不会自动授予平台工具。
7. 创建或更新 AgentArts 工作流版本，执行真实调用，保存调用链、节点输出、耗时、token 用量和 AgentOps trace。
8. 验证失败路径：自审、过期印章、哈希不匹配、`__GATE_INVALID__`、`failed_transport` 和预算耗尽都必须 fail closed。
9. 只有真实调用与 trace 证据完成后，才能把状态从 `local-built/platform-unverified` 更新为平台已验证。

这些步骤涉及云端上传、权限配置和真实运行，本次没有操作 AgentArts 云端。
