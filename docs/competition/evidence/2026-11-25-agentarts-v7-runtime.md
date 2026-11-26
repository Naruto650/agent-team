# AgentArts V7 Runtime Evidence

## Status

`platform-v7-four-department-topology-run-passed / department-integration-review-passed / project-integration-review-passed / commander-final-review-passed / tests-not-run / production-deployment-pending`

The vertical workflow executed end-to-end in AgentArts and produced a real call chain and final output. A newer Hardened Master run completed the full four-department topology: four Fast/Structured child workflows ran in parallel, department integration review passed, project integration review passed, Commander final review passed, and the workflow reached End successfully. This is a successful topology demonstration, not proof of real tests, deployment or production acceptance: `execution_status=not_run`. Dedicated AgentStudio identities, per-team review instances, V7 stamps and AgentOps trace remain pending.

## Four-department native workflow

- Name: `AgentTeam-V7-Four-Departments-Native`
- Resource ID: `fcbbb8ab-0ba9-45e7-9614-d729d38e681e`
- Import: success; resource was created and then updated with department-level prompts.
- Topology: four parallel business departments converge into `All_Departments_Integration`, followed by the review/rework gates and project integration.
- Departments: `Beautification_Department`, `Development_Department`, `Quality_Department`, `Maintenance_Department`.
- Canvas evidence: `docs/competition/evidence/agentarts-runs/agentarts-v7-vertical-20261125-2308/four-departments-canvas.png`
- Native artifact: `docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Four-Departments-Native.jsonl`

This graph fixes the previous visual defect where Quality was downstream of department integration. The four departments now execute in parallel before integration.

## Department workflows with twelve teams

Four department-native workflows were imported, each with three team Agents executing in parallel before its department integration and review/rework chain. The manifest is `docs/competition/evidence/agentarts-native-import/department-natives-manifest.json`.

| Department | Resource ID | Team Agents | Submitted version |
|---|---|---|---|
| Beautification | `a07821f6-4de8-4bae-ba51-2a55b348412e` | Visual_Design_Team, Prototype_Team, UX_Content_Team | `v20261125235812` / `1795622342950` |
| Development | `130c4b99-80ad-4aec-a1e1-9772d82e6d93` | Frontend_Team, Backend_Team, Integration_API_Team | `v20261126002019` / `1795623684825` |
| Quality | `43e934f6-16e0-4801-92db-b4927f40d0e8` | Test_Design_Team, Automation_Team, Release_Validation_Team | pending |
| Maintenance | `04e42114-d61d-4a85-ae22-d809b82a6bdb` | Build_Deploy_Team, Database_Ops_Team, Observability_Team | pending |

Version submission was performed without instance deployment. A submitted version is a prerequisite for selecting a workflow in the native child-workflow node picker.

The Beautification canvas confirms the three-team parallel pattern: `docs/competition/evidence/agentarts-runs/agentarts-v7-vertical-20261125-2308/beautification-3-teams-canvas.png`.

## Native child-workflow schema

The capability-spike workflow was exported from AgentArts on 2026-11-26 as `workflow_AgentTeam-V7-Capability-Spike_20261126001756.jsonl`. Its real `Workflow` node establishes the non-guessed binding shape used by the master builder:

- `type: "Workflow"`
- inputs `query`, `task_packet_json`, `session_id`
- output `response_content`
- `configs.original_info`
- `configs.name`
- `configs.id` (child workflow resource ID)
- `configs.version_name`
- `configs.version_id`
- `configs.plugins`
- `configs.type: "task"`

The extracted schema fixture is `docs/competition/evidence/agentarts-native-import/child-workflow-node-schema.json`. `scripts/agentarts-v7/build-master-subworkflows.mjs` uses it to replace the four department LLM nodes with four parallel native child-workflow nodes. The Commander plan output flows into each child as `query`; `task_packet_json` and `session_id` flow from Start. `All_Departments_Integration` consumes the four `response_content` outputs.

This proves the local builder is based on a real exported platform node. The bounded master was later imported and invoked; the current Fast run is documented below.

## Rate-limit boundary and bounded execution

The first master child-workflow run failed at the Maintenance child workflow with `ModelArts.81101 Too many requests, the rate limit is 4 per second`. The master was calling four department workflows in parallel while every department started three team LLMs, producing a burst of twelve model requests.

The Bounded and Fast department workflows preserve the four-department parallel fan-out but serialize the three teams inside each department. The Fast variants also disable reasoning and cap output tokens. This keeps at most four team LLM requests in flight for the current MaaS quota.

## Completed Master Fast run

- Workflow: `AgentTeam-V7-Master-Fast-Native`
- Workflow resource ID: `a6d942d9-0994-4ae2-8d3f-2ead37d686c6`
- Workflow version: `v20261126051251`
- Workflow version ID: `1795641193219`
- Session ID: `agentarts-v7-master-fast-20261126-0514`
- Started: `2026-11-26 05:14:40`
- Finished: `2026-11-26 05:41:36`
- Platform duration: `26.94min`
- Platform run status: success

Call chain:

| Node | Duration | Result |
|---|---:|---|
| 开始 | 4.00 ms | success |
| Commander_Plan | 41.07 s | success |
| Maintenance_Department_Fast | 4.25 min | success |
| Development_Department_Fast | 2.90 min | success |
| Beautification_Department_Fast | 3.75 min | success |
| Quality_Department_Fast | 2.77 min | success |
| All_Departments_Integration | 2.53 min | success |
| Plan_Review | 18.94 s | FAIL branch |
| Plan_Gate | 1.00 ms | default branch |
| Plan_Rework | 30.11 s | success |
| Department_Review | 13.90 min | FAIL branch |
| Department_Gate | 2.00 ms | default branch |
| Department_Rework | 25.71 s | success |
| Commander_Review | 33.08 s | FAIL branch |
| Commander_Gate | 1.00 ms | default branch |
| Commander_Rework | 43.46 s | success |
| Project_Integration | 3.05 min | success |
| 结束 | 271.00 ms | success |

The final output honestly reported that the review chain was not closed: `test_result` was not valid JSON, required fields were missing, and tests were not executed. It must not be presented as an accepted delivery.

Evidence:

- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-20261126-0514/master-fast-success.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-20261126-0514/master-fast-run-panel.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-20261126-0514/call-chain.txt`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-20261126-0514/final-output.md`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-20261126-0514/run-metadata.json`
- `docs/competition/evidence/agentarts-native-import/master-run-rate-limit.png`

The Fast run used the earlier master order: its three review chains ran before `Project_Integration`. A corrected final master has now been built and imported so that department integration is reviewed before project integration, and project integration is followed by independent project-integration review and Commander final acceptance.

## Final master imported

- Workflow: `AgentTeam-V7-Master-Final-Native`
- Workflow resource ID: `a06978e8-f008-48f1-9e83-bea410bfde99`
- Submitted version: `v20261126055106`
- Version ID: `1795643487982`
- Native artifact: `docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Master-Final-Native.jsonl`
- Canvas evidence: `docs/competition/evidence/agentarts-native-import/master-final-topology.png`

Final review order:

```text
Start
→ Commander_Plan
→ four Fast department child workflows
→ All_Departments_Integration
→ Department_Integration_Review
→ Project_Integration
→ Project_Integration_Review
→ Commander_Final_Review
→ End
```

FAIL paths return to the corresponding rework node and then to the responsible integration/review point. The Final master is imported and versioned, but the unbounded retry variant was stopped after repeated review failures.

## Completed bounded-review run

- Workflow: `AgentTeam-V7-Master-Bounded-Review-Native`
- Workflow resource ID: `c5a51ee8-11e9-47f0-aeff-a83c822b4463`
- Workflow version: `v20261126064645`
- Workflow version ID: `1795646834151`
- Session ID: `agentarts-v7-master-bounded-review-20261126-0648`
- Started: `2026-11-26 06:48:35`
- Finished: `2026-11-26 07:01:36`
- Platform duration: `13.02min`
- Platform run status: success
- Terminal output: `{"status":"blocked","reason":"department_integration_review_failed_after_rework"}`

Call chain:

| Node | Duration |
|---|---:|
| 开始 | 4.00 ms |
| Commander_Plan | 1.40 min |
| Maintenance_Department_Fast | 4.71 min |
| Beautification_Department_Fast | 5.10 min |
| Quality_Department_Fast | 6.81 min |
| Development_Department_Fast | 5.67 min |
| All_Departments_Integration | 3.71 min |
| Department_Integration_Review | 28.39 s |
| Plan_Gate | 1.00 ms |
| Department_Integration_Rework | 36.99 s |
| Department_Integration_Blocked | 49.00 ms |
| 结束-部门整合Blocked | 2.00 ms |

This proves the bounded-review behavior: one review failure returns to the original rework node, then terminates in an explicit blocked End instead of looping forever.

## Structured Quality and project-integration blocked run

A further run replaced the Quality child workflow with `AgentTeam-V7-Quality-Department-Structured`, whose final output is constrained to the review JSON contract. This allowed `Department_Integration_Review` to pass.

- Workflow: `AgentTeam-V7-Master-Bounded-Review-FastReviews-Native`
- Workflow resource ID: `e0eced9f-dff7-491d-818f-e84518bc65c8`
- Submitted version: `v20261126100449`
- Version ID: `1795658706023`
- Session ID: `agentarts-v7-master-fast-reviews-20261126-1005`
- Started: `2026-11-26 10:05:49`
- Finished: `2026-11-26 10:20:14`
- Platform duration: `14.42min`
- Platform run status: success
- Terminal output: `{"status":"blocked","reason":"project_integration_review_failed_after_rework"}`

The call chain reached `Project_Integration_Review` after the department integration review passed. The project integration review then rejected unresolved evidence/interface conflicts, the project rework budget was exhausted, and the workflow terminated in `Project_Integration_Blocked`. This is an honest blocked acceptance, not a successful project delivery.

Evidence:

- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/fast-reviews-success.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/fast-reviews-call-chain.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/call-chain.txt`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/final-output.md`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/run-metadata.json`

Evidence:

- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-bounded-review-20261126-0648/bounded-review-blocked.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-bounded-review-20261126-0648/call-chain.txt`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-bounded-review-20261126-0648/final-output.md`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-bounded-review-20261126-0648/run-metadata.json`

## Structured Quality and project-integration blocked run

The Quality child was replaced by `AgentTeam-V7-Quality-Department-Structured`, whose final delivery is constrained to a JSON contract with `role=test`, `tests`, `files`, `acceptance`, `execution_status` and `risks`.

- Workflow: `AgentTeam-V7-Master-Bounded-Review-FastReviews-Native`
- Workflow resource ID: `e0eced9f-dff7-491d-818f-e84518bc65c8`
- Submitted version: `v20261126100449`
- Version ID: `1795658706023`
- Session ID: `agentarts-v7-master-fast-reviews-20261126-1005`
- Started: `2026-11-26 10:05:49`
- Finished: `2026-11-26 10:20:14`
- Platform duration: `14.42min`
- Platform run status: success
- Terminal output: `{"status":"blocked","reason":"project_integration_review_failed_after_rework"}`

The structured Quality output allowed `Department_Integration_Review` to pass. The run then reached `Project_Integration`, where `Project_Integration_Review` rejected unresolved evidence and interface conflicts. The bounded project rework path was exhausted and terminated explicitly in `Project_Integration_Blocked`.

Evidence:

- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/fast-reviews-success.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/fast-reviews-call-chain.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/call-chain.txt`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/final-output.md`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-fast-reviews-20261126-1005/run-metadata.json`

## Completed Hardened Master run

- Workflow: `AgentTeam-V7-Master-Review-Hardened-Native`
- Workflow resource ID: `dcc6bb84-f9e4-4c06-84c0-3b66227c7147`
- Submitted version: `v20261126103110`
- Version ID: `1795660287101`
- Session ID: `agentarts-v7-master-hardened-20261126-1032`
- Started: `2026-11-26 10:32:12`
- Finished: `2026-11-26 10:49:01`
- Platform duration: `16.82min`
- Platform run status: success
- Final review: Project Integration Review PASS, Commander Final Review PASS
- Execution boundary: `execution_status=not_run`

Call chain:

| Node | Duration |
|---|---:|
| 开始 | 2.00 ms |
| Commander_Plan | 1.39 min |
| Quality_Department_Structured | 6.62 min |
| Beautification_Department_Fast | 6.57 min |
| Maintenance_Department_Fast | 6.78 min |
| Development_Department_Fast | 6.88 min |
| All_Departments_Integration | 6.07 min |
| Department_Integration_Review | 6.38 s |
| Plan_Gate | 1.00 ms |
| Project_Integration | 1.97 min |
| Project_Integration_Review | 10.68 s |
| Department_Gate | 1.00 ms |
| Commander_Final_Review | 13.35 s |
| Commander_Gate | 1.00 ms |
| 结束 | 3.00 ms |

The final output is a structured project-integration JSON with four departments consumed, source evidence, canonical contracts, conflict resolutions, missing evidence and explicit `execution_status=not_run`.

Evidence:

- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-hardened-20261126-1032/hardened-master-success.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-hardened-20261126-1032/hardened-master-call-chain.png`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-hardened-20261126-1032/call-chain.txt`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-hardened-20261126-1032/final-output.md`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-master-hardened-20261126-1032/run-metadata.json`

## Completed vertical run

- Workflow: `AgentTeam-V7-Vertical-Native`
- Workflow resource ID: `811db7fc-bf31-4cc4-9da6-210585d034a0`
- Session ID: `agentarts-v7-vertical-20261125-2308`
- Started: `2026-11-25 23:04:54`
- Finished: `2026-11-25 23:24:52`
- Duration: `19.96 min`
- Run status: success

Observed call chain:

| Node | Duration |
|---|---:|
| 开始 | 3.00 ms |
| Commander_Plan | 1.51 min |
| Beautification_Team | 1.75 min |
| Development_Team | 1.75 min |
| Maintenance_Team | 1.75 min |
| Department_Integration | 3.00 min |
| Quality_Team | 1.76 min |
| Plan_Review | 1.50 min |
| Plan_Gate | 1.00 ms |
| Plan_Rework | 1.58 min |
| Department_Review | 1.98 min |
| Department_Gate | 1.00 ms |
| Department_Rework | 1.68 min |
| Commander_Review | 1.62 min |
| Commander_Gate | 1.00 ms |
| Commander_Rework | 50.09 s |
| Project_Integration | 2.73 min |
| 结束 | 421.00 ms |

Archived evidence:

- `docs/competition/evidence/agentarts-runs/agentarts-v7-vertical-20261125-2308/run-metadata.json`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-vertical-20261125-2308/final-output.md`
- `docs/competition/evidence/agentarts-runs/agentarts-v7-vertical-20261125-2308/run-output-full.txt`

The final output honestly reported missing prototypes, components, API routes, tests, acceptance reports, conflict fixes and construction evidence. All three review gates selected their FAIL/default branches, and each corresponding rework node executed. The workflow therefore proves branch routing but does not prove a passing delivery.

## Truth boundary

- `AgentTeam-V7-Vertical-Native` is an engine proof, not the final V7 organization. It originally had three parallel teams before department integration; Quality ran afterward. It must not be presented as four-department compliant.
- `AgentTeam-V7-Four-Departments-Native` now has four parallel business-department nodes and is imported, but it has not yet been invoked as a complete four-department demo.
- The Hardened Master proves four parallel department child workflows, department integration review, project integration review, Commander final review and normal End completion. It is a topology demonstration with `execution_status=not_run`, not a real code-test or deployment proof.
- The twelve team nodes are not yet dedicated AgentStudio Agent assets with independent identities; their current runtime identity is the containing department workflow node.
- The imported department workflows contain shared review/rework gates, but per-team plan/artifact dual review is not yet represented by dedicated review nodes for each team.
- The AgentArts call chain is visible, but an AgentOps trace identifier has not yet been captured.
- The Hardened Master version was submitted and completed successfully. Production deployment, real test execution and AgentOps trace evidence remain pending.

## What remains

1. Convert the twelve team nodes into dedicated AgentStudio Agent assets with independent identities.
2. Add per-team plan/artifact review instances and verify V7 stamping.
3. Execute real project tests or explicitly retain `tests=not_run` as a demo boundary.
4. Capture and archive an AgentOps trace linked to the Hardened Master run.
5. Deploy the submitted version and archive production/runtime evidence before claiming production acceptance.
