# Bounded Stage Execution for AgentArts

> Status: **protocol implemented, local gates verified, representative pilots completed, and the ten-node fail-closed project assembly executed on AgentArts with real artifact acceptance values**. The six-node pilot finished the first three stage families in 4.08 minutes. The eleven-node single-team pilot completed all four stage families in 7.31 minutes. On 2026-12-02, Beautification, Development, Quality and Maintenance each passed plan review, artifact review, department integration and independent integration review. The project-assembly tail was then upgraded to a ten-node fail-closed flow with an invalid-evidence blocked terminal, PASS/default branch, Commander validation and a deterministic final Code gate. The current definition hash was accepted by `/validate` and completed a real console run in `22.39s` with `__GATE_PASS__`; version `v20261202-fail-closed-project-assembly` (`1796185301756`) was submitted without deployment. A first run exposed a platform Code-sandbox `__name__` restriction and is archived separately as a runtime failure, not a business gate decision. The ten-node definition was then deployed to the existing IAM runtime and produced a real production trace with a design-level PASS. The updated gate (`v20261202-acceptance-gate-v2`) was subsequently deployed and invoked with the real artifact acceptance input, producing execution `aeca7c20-0760-4c3b-acc2-c339223c9674` and trace `be16c486622053c271a656b41c1fde56` with real runtime/artifact/hash values. Deterministic platform stamp verification and direct AgentStudio asset invocation remain pending.

## 1. Why this exists

The full Beautification department workflow was tested twice on AgentArts:

- Fast serial department workflow: `流式返回超时` at the platform limit;
- Native parallel department workflow: `流式返回超时` at the platform limit.

The successful three-level route probe completed in `46.59s`, but it only proves routing. It does not prove a complete department delivery.

Therefore a production-style delivery must not be one all-or-nothing workflow. It must be divided into **bounded stages**, each of which is independently invoked, reviewed and persisted within the platform limit. Stage decomposition changes execution granularity, not the organization hierarchy:

```text
Commander
  -> Department
    -> Team
```

Review and Integration remain shared capabilities. They do not become a fourth hierarchy level.

## 2. Canonical stage sequence

For each active department, the department controller runs these bounded stages:

| Order | Stage | Producer | Independent review | Required output |
|---|---|---|---|---|
| 1 | `team_plan_review` | Active team agents | Review capability, one review instance per team scope | Reviewed construction plans plus PlanStamp for every active team |
| 2 | `team_execute_artifact_review` | Same team agents | Review capability, one review instance per team scope | Construction records, artifacts and ArtifactStamp for every active team |
| 3 | `department_integration_review` | Department integration operator | Review capability with a different actor instance | Reviewed department integration artifact and IntegrationStamp |

The Commander then performs one project-level bounded stage:

| Order | Stage | Producer | Independent review | Required output |
|---|---|---|---|---|
| 4 | `project_assembly_final_validation` | Project integration operator | Review capability, then Commander evidence validation | Project integration reviewed before Commander final validation; final delivery package |

The Commander is the only agent allowed to initiate a stage transition that resumes the project after a review failure or interruption. Only the Commander can communicate with the user.

## 3. Stage envelope

Every stage is persisted as one immutable envelope. A successor stage cannot start unless the predecessor envelope is sealed and its hashes still match.

The executable local contract is `BoundedStageEnvelopeSchema` in `packages/shared/src/v2/bounded-stage.ts`; the structural local gate is `evaluateBoundedStageGate` in `packages/core/src/workflow/v2/bounded-stage.ts`. The gate does not cryptographically verify platform stamps yet; production execution still requires the governance stamp/receipt verifier and a real AgentArts run.

```json
{
  "schemaVersion": "agent-team-bounded-stage/v1",
  "workflowId": "workflow-1",
  "projectId": "project-1",
  "stageId": "beautification:plan-review:attempt-1",
  "stageOrder": 1,
  "stageKind": "team_plan_review",
  "scope": { "departmentId": "beautification", "teamIds": ["beautification.ui", "beautification.ux", "beautification.visual"] },
  "producerAgentIds": ["beautification.ui"],
  "reviewerAgentIds": ["review.beautification.ui.plan"],
  "predecessorStageToken": null,
  "inputHashes": [],
  "planStampIds": [],
  "artifactStampIds": [],
  "integrationStampIds": [],
  "gateToken": "__GATE_PASS__",
  "gateReceiptId": "GR-stage-1",
  "status": "sealed",
  "attempt": 1,
  "retryBudget": 1,
  "failureOwnerAgentId": "beautification.ui",
  "maxWallClockSeconds": 720,
  "observedWallClockSeconds": null,
  "platformRunRef": null,
  "agentOpsTraceId": null,
  "nextStageToken": "stage-token-2"
}
```

Rules:

- `reviewerAgentIds` must not intersect `producerAgentIds`.
- `maxWallClockSeconds` must be strictly below the platform limit of 900 seconds. The competition target is 720 seconds, leaving a 180-second safety margin.
- `observedWallClockSeconds` and `platformRunRef` must come from the real invocation record.
- `agentOpsTraceId` remains `null` until a deployed AgentArts invocation produces one.
- A stage cannot be reported as `sealed` without a valid review decision, stamp, GateReceipt and current state token.
- Any change to a plan, record, criteria set or artifact invalidates its stamps and every downstream stage token.

## 4. Gate semantics

Every stage ends with exactly one machine token:

| Token | Meaning | Required next action |
|---|---|---|
| `__GATE_PASS__` | Reviews, stamps, hashes and state token are current | Seal the stage and let the Commander authorize the next stage |
| `__GATE_RETRY__` | Review failed within the current stage budget | Return to the original responsible agent and increment the correct attempt |
| `__GATE_BLOCKED__` | The applicable retry budget is exhausted | Enter Commander review; only the Commander may adjudicate |
| `__GATE_INVALID__` | Evidence is missing, stale, forged or malformed | Fail closed; do not consume retry budget and do not advance |

A platform timeout is `failed_transport` or an explicit stage timeout result. It is not automatically `blocked`, and it must never be converted into PASS.

## 5. Stage review matrix

| Responsibility | Plan review | Artifact review | Integration review |
|---|---|---|---|
| Commander | Required for the project plan | Required for the final delivery package | Commander validates the reviewed project integration |
| Active business department | Required | Required | Required for its department integration |
| Active team | Required per team | Required per team | Consumes only stamped team artifacts |
| Integration operator | Required for the integration plan | Required for the integration artifact | Cannot review or approve its own output |

Review and Integration are instantiated per scope. A team's reviewer cannot review the same team's artifact as its producer. A department cannot self-approve its integration. The Commander cannot replace the missing Review Department stamp.

## 6. Failure, retry and blocked behavior

```text
review FAIL
  -> original responsible Agent
  -> stage attempt + 1
  -> regenerate plan/artifact and invalidate old stamps
  -> independent review again
```

The Commander controls separate budgets:

- team plan attempt budget;
- team artifact attempt budget;
- department integration attempt budget;
- project integration/final-validation attempt budget.

For the competition demo, each stage starts with one rework allowance. When the next attempt exceeds the budget:

```text
phase status = blocked
  -> Commander review
  -> resume | reduce scope | re-plan | replace owner | terminate
```

The following states remain separate:

- `waiting_for_user`: Commander is waiting for the user; no other Agent may ask the user;
- `escalated`: an unresolved issue has been raised upward;
- `failed_transport`: platform or network delivery failed;
- `failed_validation`: structural evidence validation failed;
- `blocked`: a bounded review/rework budget was exhausted.

## 7. AgentArts mapping

The staged path is composed from versioned AgentArts workflows:

- one reusable team-plan/review workflow;
- one reusable team-execute/artifact-review workflow;
- one department integration/review workflow;
- one project assembly/final-validation workflow;
- native multi-agent controllers that route to a department or stage without hiding the review path.

The native multi-agent limit remains `Commander -> department multi-agent -> workflow`. A stage is selected and invoked as one bounded child workflow. The project is advanced by persisted stage tokens; the platform is not asked to keep one monolithic chain alive across all stages.

The current platform boundary is material:

- the workflow palette has no native single-Agent node;
- new workflow imports currently return `服务内部错误`;
- the 10-node Team component is not present in the 31-workflow platform list;
- the twelve AgentStudio team assets are versioned but are not directly selectable as native workflow children;
- the representative single-team and single-department three-team four-stage pilots are complete, and a design-level staged four-department AgentArts run is archived;
- department team lanes use bounded serial execution to avoid custom-model concurrency stalls; the hierarchy and per-team review separation are unchanged;
- the three-team pilot uses LLM role nodes, not direct AgentStudio asset invocation or Code-node stamp validation;
- all department and project-assembly archives keep `execution_status=not_run` and do not prove runtime behavior, deployment or production trace.

## 8. Evidence required per stage

For each real stage run, archive:

1. exact workflow name and submitted version;
2. invocation/session reference and platform run reference;
3. start, end and observed duration;
4. call chain showing the producing agent and independent reviewer;
5. final structured output and gate token;
6. PlanStamp, ArtifactStamp or IntegrationStamp IDs;
7. hashes of the plan, criteria, record and artifact;
8. retry count and failure owner, if any;
9. explicit statement of what was not executed, including tests and deployment.

A screenshot alone is supporting evidence. It cannot turn a failed or absent run into a PASS.

## 9. Current evidence boundary

Verified today:

- six native multi-agent applications are submitted and not deployed;
- the native three-level route probe completed in `46.59s`;
- the full Beautification Fast and Native department workflows both timed out at the 15-minute stream limit;
- the original 10-node `AgentTeam-V7-Team-Native` import returned `服务内部错误`;
- the real `AgentTeam-V7-Bounded-Stage-Pilot-Native` console run completed successfully in `4.08min` at version `v20261128232207`;
- the call chain was `开始 → plan → plan review → execute → artifact review → department integration → integration review → 结束`;
- final output was `__GATE_PASS__` with `integration_stamp_id=IS-DEMO-1`, `criteria_all_passed=true` and `execution_status=not_run`;
- the eleven-node single-team pilot completed all four stage families in `7.31min`, including project integration, independent project integration review and Commander final validation;
- the project-stage final output was `__GATE_PASS__` with `reviewed_project_integration_stamp_id=PIS-DEMO-1`, `final_artifact_hash_demo=0x9f3a7c2e1b8d4f6a` and `execution_status=not_run`;
- the project-stage workflow was published as version `v20261201-bounded-stage4-project-stage` (version ID `1796056477000`) without deployment;
- the Beautification UI/UX/Visual three-team pilot has 19 nodes, 20 edges and 17 successful LLM role nodes, and completed in `4.26min` at version `v20261201-beautification-three-team-stage` (version ID `1796096405589`);
- its final output was `__GATE_PASS__` with `reviewed_project_integration_stamp_id=PIS-DEMO-1`, `topology_validation=passed`, `final_artifact_hash=not_provided`, `runtime_validation=not_run` and `execution_status=not_run`;
- Beautification, Development, Quality and Maintenance each produced an archived `department_integration_review` with `__GATE_PASS__`, all three plan stamps and all three artifact stamps;
- the six-node project assembly consumed those four JSONs, its Code gate returned `__GATE_PASS__` with empty diagnostics, and the project review plus Commander final validation both returned `__GATE_PASS__`;
- the current project-assembly definition is a ten-node fail-closed flow: strict department evidence Code gate, explicit PASS/default blocked branch, project integration, independent project review, Commander validation, a second deterministic final gate and a result join before End;
- the updated definition has local Python execution tests for valid evidence, missing departments, duplicate stamps, wrong reviewers, malformed query, false Commander PASS, wrong project stamps and misreported runtime validation;
- the ten-node definition returned `200 / success=true / errors=[]` from `/validate` and then completed a real console run using the four archived department review JSONs in `22.39s`, conversation `4c2dc5aa-2d83-41a3-b1bd-e318b839f3ca` and execution `b05c8544-0157-4410-956b-58bb4eb65511`;
- the PASS path executed nine of ten nodes; the blocked-result node was not executed because all four department gates passed;
- final output was `__GATE_PASS__` after the second deterministic Code gate, with `reviewed_project_integration_stamp_id=PIS-FOUR-DEPT-DEMO-1`, `runtime_validation=not_run`, `artifact_validation=not_provided`, `final_artifact_hash=not_provided` and `execution_status=not_run`;
- an earlier run of the same draft failed in the platform Code sandbox with `Access to forbidden attribute is blocked: __name__`; the static `invalid_query` fix was applied and the failure is archived separately, not converted into a business PASS or BLOCKED result;
- version `v20261202-fail-closed-project-assembly` (version ID `1796185301756`) was submitted without deployment, and the draft was restored to the 16-node/15-edge Development department stage;
- the legacy 62-node single-graph pilot is marked `retired`; it remains only as a source template for team/reviewer nodes and must not be used as the executable project path;
- the serial department definitions use `deepseek-v4.1-flash` and all five current definitions were saved and structurally validated by AgentArts with `200/success=true/errors=[]`;
- failed and stalled Development runs are preserved separately; they were not converted into PASS;
- the three-team platform review nodes use configured reviewer roles; they are not evidence of deterministic Code-node stamp validation or direct calls to the twelve AgentStudio assets;
- local governance tests cover producer/reviewer separation, stamp invalidation, bounded rework, blocked terminals and machine gate tokens.

Not yet verified:

- per-team review execution through the twelve AgentStudio assets;
- deterministic platform Code-node stamp verification for department artifacts;
- direct AgentStudio asset invocation;
- real tests, builds, migrations, deployments or runtime accessibility checks executed by the delivery workflow.

2026-12-02 update:

- an earlier production invocation of the ten-node project assembly returned a design-level `__GATE_PASS__` with trace `a490826363f061bcfff862ddad14dcf`; that output carried `runtime_validation=not_run`, `artifact_validation=not_provided` and `final_artifact_hash=not_provided` and remains historical evidence;
- the deterministic final gate now accepts real `runtime_validation=passed`, `artifact_validation=passed`, a real `sha256:` artifact hash and `execution_status=executed`, while keeping fail-closed consistency checks;
- the updated gate replayed the real `campus-book-market` acceptance values locally with `__GATE_PASS__`;
- the production workflow was redeployed as `v20261202-acceptance-gate-v2` and re-run with the real `artifact_acceptance` input; execution `aeca7c20-0760-4c3b-acc2-c339223c9674` and trace `be16c486622053c271a656b41c1fde56` now carry `runtime_validation=passed`, `artifact_validation=passed`, `final_artifact_hash=sha256:9191f88...` and `execution_status=executed`.

## 10. Acceptance criteria

A bounded-stage project is accepted only when:

- every active team, department and integration scope has the required plan and artifact reviews;
- every department integration and the project integration have independent review stamps;
- all stage envelopes form one unbroken token chain;
- no stage exceeds its wall-clock budget;
- no stage is `blocked`, `failed_transport`, `failed_validation` or `invalid` without a recorded Commander decision where applicable;
- the final artifact hash matches the Commander's final validation and user acceptance;
- the production record states `execution_status=not_run` unless tests were actually executed and archived; a separate local artifact acceptance record may use `execution_status=executed` with its own evidence.
