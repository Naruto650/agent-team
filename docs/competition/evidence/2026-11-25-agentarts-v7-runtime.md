# AgentArts V7 Runtime Evidence

## Status

`platform-vertical-run-passed / four-department-native-imported / twelve-team-workflows-imported / child-workflow-builder-ready / department-versions-2-of-4-submitted / master-subworkflow-import-pending`

The vertical workflow executed end-to-end in AgentArts and produced a real call chain and final output. This proves the workflow runtime path, not full V7 project acceptance. The four-business-department graph and four department workflows are imported; the native master child-workflow builder is ready. Quality and Maintenance versions are still unsubmitted, so the master resource has not been imported. Dedicated AgentStudio identities, per-team dual review, V7 stamps and AgentOps trace remain pending.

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

This proves the local builder is based on a real exported platform node. It does not prove that the resulting master resource has been imported or invoked.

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
- The native master builder now generates four real `Workflow` child nodes, but the resulting master resource has not yet been imported because Quality and Maintenance versions are pending.
- The twelve team nodes are not yet dedicated AgentStudio Agent assets with independent identities; their current runtime identity is the containing department workflow node.
- The imported department workflows contain shared review/rework gates, but per-team plan/artifact dual review is not yet represented by dedicated review nodes for each team.
- The AgentArts call chain is visible, but an AgentOps trace identifier has not yet been captured.
- No version has been submitted/published for the top-level four-department or master subworkflow resource.

## What remains

1. Build and import the shared Review and Integration control workflows.
2. Submit Quality and Maintenance versions, fill the four-entry version manifest, generate `AgentTeam-V7-Master-Subworkflows-Native`, import it and verify the four parallel child-workflow calls.
3. Convert the twelve team nodes into dedicated AgentStudio Agent assets and add per-team plan/artifact review instances.
4. Make each department perform its integration and integration re-review.
5. Invoke the four-department or master graph and archive AgentOps trace evidence.
6. Archive stamp, rework, blocked and construction-record evidence before claiming full V7 acceptance.
