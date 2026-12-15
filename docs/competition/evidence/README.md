# Competition Evidence

This folder stores lightweight, reviewable evidence that belongs with the submission.

## Competition registration

- [Redacted registration confirmation](2026-11-24-registration-confirmation.md)

## Current P0 evidence (2026-12-02)

- [P0-1 local artifact acceptance note](2026-12-02-artifact-acceptance.md)
- [P0-1 production acceptance PASS note](2026-12-02-artifact-acceptance-production-pass.md)
- [P0-1 artifact acceptance machine record](artifact-acceptance/campus-book-market-2026-12-02.json)
- [P0-1 final gate replay](artifact-acceptance/final-gate-replay-2026-12-02.json)
- [P0-1 production trace summary](bounded-stage-execution/final-acceptance-trace-2026-12-02.json)
- [P0-1 production SSE](bounded-stage-execution/four-department-stages/runs/acceptance-production-2026-12-02.sse.txt)
- [P0-1 production run record](bounded-stage-execution/four-department-stages/runs/acceptance-production-2026-12-02.json)
- [P0-1 final acceptance output](bounded-stage-execution/four-department-stages/runs/final-acceptance-output-2026-12-02.json)
- [P0-3 competition metrics](metrics-2026-12-02.json)
- [P0-3 single-agent baseline note](2026-12-02-single-agent-baseline.md)
- [P0-3 single-agent baseline machine record](single-agent-baseline-2026-12-02.json)

## Mission Control screenshots

- [Desktop Mission Control](mission-control-desktop-2026-11-21.png)
- [Mobile Mission Control](mission-control-mobile-2026-11-21.png)

These screenshots were captured from the local Mission Control baseline on 2026-11-21 using a real ZCode workflow result. They are historical UI evidence, not proof of a live AgentArts deployment.

## Evidence policy

- Screenshots must be tied to a commit or tagged baseline.
- AgentArts claims require a real endpoint, runtime ID or trace ID.
- Mock tests and screenshots do not replace live AgentArts verification.
- Do not store API keys, personal data or hidden reasoning in this folder.
- Cloud account identifiers are replaced with `redacted-user` in text evidence and masked in archived screenshots.


## AgentArts live console run

- [Full run evidence](2026-11-24-agentarts-full-run.md)
- [Successful result screenshot](2026-11-24-agentarts-full-pipeline-success.png)
- [Full 12-node call chain](2026-11-24-agentarts-call-chain-success.png)
- [Submitted workflow version](2026-11-24-agentarts-version-submitted.png)
- [Final workflow DSL](2026-11-24-agentarts-workflow-v20261124234841.jsonl)

The run is real AgentArts console execution evidence. It is not a production deployment trace; the production observability view only receives data after a runtime deployment and production invocation.

## AgentArts multi-agent V6 run

- [V6 run evidence](2026-11-25-agentarts-multi-agent-v6.md)
- [Successful result and final output](2026-11-25-agentarts-multi-agent-v6-success.png)
- [18-node call chain with parallel timings](2026-11-25-agentarts-multi-agent-v6-call-chain.png)
- [Submitted workflow version](2026-11-25-agentarts-multi-agent-v6-version-submitted.png)
- [Final workflow DSL](2026-11-25-agentarts-multi-agent-v6-workflow.jsonl)
- [Run summary JSON](2026-11-25-agentarts-multi-agent-v6-run.json)

This is a real AgentArts console execution. Design, frontend, and backend agents were dispatched in parallel and recorded identical 7.88-minute durations. The stable 12-node baseline remains available at version `v20261124234841`. This is still not a production invocation trace.

## AgentArts V7 four-department and AgentStudio evidence

- [Four-department Hardened Master run](2026-11-25-agentarts-v7-runtime.md)
- [Twelve AgentStudio team assets](agentarts-agentstudio/agentstudio-12-team-assets.png)
- [Team asset registry](agentarts-agentstudio/team-agent-manifest.json)
- [AgentArts import boundary](2026-11-26-agentarts-import-boundary.md)
- [Bounded stage execution contract](../bounded-stage-execution.md)
- [Bounded stage manifest](bounded-stage-execution/manifest.json)
- [Bounded stage pilot evidence note](2026-11-28-bounded-stage-pilot.md)
- [Bounded stage pilot run](bounded-stage-execution/pilot-run.json)
- [Bounded stage pilot success](bounded-stage-execution/agentarts-bounded-stage-pilot-success.png)
- [Bounded stage pilot call chain](bounded-stage-execution/agentarts-bounded-stage-pilot-call-chain.png)
- [Bounded stage pilot version](bounded-stage-execution/agentarts-bounded-stage-pilot-version-submitted.png)
- [Project-stage pilot evidence note](2026-12-01-stage4-project-assembly.md)
- [Project-stage run record](bounded-stage-execution/stage4-project-assembly-run.json)
- [Project-stage success and final output](bounded-stage-execution/agentarts-stage4-project-stage-success.png)
- [Eleven-node project-stage call chain](bounded-stage-execution/agentarts-stage4-project-stage-call-chain.png)
- [Project-stage published version](bounded-stage-execution/agentarts-stage4-project-stage-version-submitted.png)
- [Beautification three-team evidence note](2026-12-01-beautification-three-team-stage.md)
- [Beautification three-team run record](bounded-stage-execution/beautification-three-team-run.json)
- [Three-team success and final output](bounded-stage-execution/agentarts-beautification-three-team-success.png)
- [Three-team call chain](bounded-stage-execution/agentarts-beautification-three-team-call-chain.png)
- [Three-team published version](bounded-stage-execution/agentarts-beautification-three-team-version-submitted.png)
- [Four-department blocked pilot note](2026-12-01-four-department-blocked-pilot.md)
- [Four-department blocked run record](bounded-stage-execution/four-department-stage-blocked-run.json)
- [Four-department call chain](bounded-stage-execution/agentarts-four-department-call-chain.png)
- [Four-department topology](bounded-stage-execution/agentarts-four-department-topology.png)
- [Four-department blocked final output](bounded-stage-execution/agentarts-four-department-blocked-final.png)
- [Four-department platform abort record](bounded-stage-execution/four-department-platform-abort-run.json)
- [Four-department platform abort screenshot](bounded-stage-execution/agentarts-four-department-timeout.png)
- [Split department and project stage drafts](bounded-stage-execution/four-department-stages/manifest.json)
- [Beautification model-access blocker](bounded-stage-execution/four-department-stages/beautification-model-access-blocker.json)
- [All split stage definitions platform-validated](bounded-stage-execution/four-department-stages/stage-definition-validation.json)
- [Custom model availability test](bounded-stage-execution/four-department-stages/custom-model-availability-test.json)
- [Custom model successful retest](bounded-stage-execution/four-department-stages/custom-model-availability-retest.json)
- [Custom model published in development configuration](bounded-stage-execution/four-department-stages/custom-model-development-config-validation.json)
- [All split stage definitions rebound and revalidated](bounded-stage-execution/four-department-stages/stage-definition-validation-custom-model.json)
- [Five definitions validated with serial lanes and DeepSeek Flash](bounded-stage-execution/four-department-stages/stage-definition-validation-deepseek-serial.json)
- [Ten-node fail-closed project assembly validated, run and versioned](bounded-stage-execution/four-department-stages/stage-definition-validation-fail-closed-assembly.json)
- [Ten-node project assembly fail-closed run note](2026-12-02-project-assembly-fail-closed.md)
- [Ten-node project assembly successful run](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-run.json)
- [Ten-node project assembly platform sandbox failure](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-platform-error-run.json)
- [Ten-node project assembly success and final output](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-success-2026-12-02.png)
- [Ten-node project assembly call chain](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-trace-2026-12-02.png)
- [Ten-node project assembly published version](bounded-stage-execution/four-department-stages/runs/project-assembly-fail-closed-version-2026-12-02.png)
- [Project assembly runtime deployment note](2026-12-02-project-assembly-runtime-deployment.md)
- [Project assembly runtime deployment record](bounded-stage-execution/project-assembly-runtime-deployment-2026-12-02.json)
- [Runtime detail with account identifier redacted](bounded-stage-execution/runtime-detail-2026-12-02.png)
- [GLM production run note](2026-12-02-glm-production-run.md)
- [GLM production run summary](bounded-stage-execution/four-department-stages/runs/glm-production-run-2026-12-02.json)
- [GLM production trace summary](bounded-stage-execution/glm-production-trace-2026-12-02.json)
- [GLM production full SSE response](bounded-stage-execution/four-department-stages/runs/glm-production-run-2026-12-02.sse.txt)
- [Ten-node project assembly production PASS note](2026-12-02-project-assembly-production-pass.md)
- [Final production output](bounded-stage-execution/four-department-stages/runs/final-production-output-2026-12-02.json)
- [Final production SSE response](bounded-stage-execution/four-department-stages/runs/final-production-run-2026-12-02.sse.txt)
- [Final production trace summary](bounded-stage-execution/final-production-trace-2026-12-02.json)
- [GLM-bound ten-node project assembly definition](bounded-stage-execution/four-department-stages/project-assembly-glm.json)
- [Beautification department PASS](bounded-stage-execution/four-department-stages/runs/beautification.json)
- [Development department PASS](bounded-stage-execution/four-department-stages/runs/development.json)
- [Development run summary](bounded-stage-execution/four-department-stages/runs/development-run.json)
- [Quality department PASS](bounded-stage-execution/four-department-stages/runs/quality.json)
- [Quality run summary](bounded-stage-execution/four-department-stages/runs/quality-run.json)
- [Maintenance department PASS](bounded-stage-execution/four-department-stages/runs/maintenance.json)
- [Maintenance run summary](bounded-stage-execution/four-department-stages/runs/maintenance-run.json)
- [Historical six-node project assembly PASS](bounded-stage-execution/four-department-stages/runs/project-assembly.json)
- [Historical six-node project assembly run summary](bounded-stage-execution/four-department-stages/runs/project-assembly-run.json)
- [Seven Skill platform imports with remote hash verification](agentarts-skill-platform-imports.json)
- [Seven imported Skills in AgentArts](agentarts-skill-platform-imports.png)
- [Native multi-agent evidence](2026-11-26-agentarts-native-multiagent.md)
- [Six native multi-agent applications](agentarts-native-multiagent/agentarts-6-native-multiagents.png)
- [Commander routing detail](agentarts-native-multiagent/agentarts-commander-routing-detail.png)
- [Beautification child timeout (full workflow)](agentarts-native-multiagent/agentarts-beautification-child-routing-timeout.png)
- [Native parallel department timeout](agentarts-native-multiagent/agentarts-beautification-native-workflow-timeout.png)
- [Three-level route probe final JSON](agentarts-native-multiagent/agentarts-three-level-route-probe-result.png)
- [Three-level route probe success](agentarts-native-multiagent/agentarts-three-level-route-probe-success.png)
- [Three-level route probe call chain](agentarts-native-multiagent/agentarts-three-level-route-probe-call-chain.png)
- [Route probe run record](agentarts-native-multiagent/route-probe-run.json)
- [Native multi-agent registry](agentarts-native-multiagent/manifest.json)
- [Cleaned 28-node import failure](agentarts-import-diagnostics/2026-11-26-team-review-import-reason.png)
- [2026-11-27 import retry failure](agentarts-import-diagnostics/2026-11-27-team-review-import-retry.png)

The bounded-stage protocol defines four checkpointed stages with independent review and 720-second targets. Real AgentArts pilots cover a six-node single-team run in `4.08min`, an eleven-node single-team four-stage run in `7.31min`, and a nineteen-node Beautification UI/UX/Visual three-team run in `4.26min`. On 2026-12-02, Beautification, Development, Quality and Maintenance each produced a complete `department_integration_review` with `__GATE_PASS__`; the historical six-node project assembly consumed all four JSONs. The project-assembly definition was then upgraded to a ten-node fail-closed flow with an invalid-evidence blocked terminal and a deterministic final Code gate. That current definition was accepted by `/validate`, ran successfully in `22.39s` on the four department JSONs, and returned `__GATE_PASS__`; a first run exposed a forbidden `__name__` access in the Code sandbox and is archived separately as a platform failure. Version `v20261202-fail-closed-project-assembly` (`1796185301756`) was submitted and then deployed as runtime `53ecc38c-938e-4617-92ef-1e888eb49188` (gateway `f8a771f3-5c84-476a-9d3c-88547a0675b0`) on 2026-12-02 12:53:38 +08:00 with IAM inbound authentication and logs/metrics/traces enabled; two real production invocations (`at-proj-assembly-prod-20261202-01`, `-02`) reached the runtime route but returned HTTP 401 `Authentication failed!`. The draft was restored to the 16-node/15-edge Development stage. The legacy 62-node single-graph pilot is retired. The four department lanes use serial execution with `deepseek-v4.1-flash`; failures and stalled runs are retained separately. The later IAM-signed production PASS is recorded in the correction below. Deterministic platform stamp verification, direct AgentStudio asset invocation and production acceptance rerun with the updated gate remain pending.

Correction (2026-12-02): a real IAM-signed production invocation at 16:19–16:25 (session `at-proj-assembly-iam-prod-20261202-13`, execution `1cac7cc2-779c-4d1d-bd6e-f88d4c1b003b`) returned HTTP 200 and produced trace `261ae3494df061a03b9eb2bb6932d91c`; all nine LLM spans used GLM and the business decision was `__GATE_RETRY__`. At 16:58–16:59 the ten-node project assembly was deployed to the existing IAM runtime and a second production invocation (session `at-proj-assembly-final-prod-20261202-14`, execution `244377f7-bf75-4ea4-9385-018f94ac2455`) returned `__GATE_PASS__` with trace `a490826363f061bcfff862ddad14dcf`, `topology_validation=passed`, `runtime_validation=not_run`, `artifact_validation=not_provided` and `final_artifact_hash=not_provided`. This supersedes the earlier statements that no production trace existed; a production PASS is now recorded, but production acceptance rerun with the updated gate remains pending. The separate P0-1 local artifact acceptance is recorded above.

Seven local governance Skills (four departments plus Commander, Review and Integration) were imported into AgentArts and appeared as `developed / 可用 / 外部导入`. The platform-stored ZIP bytes were downloaded and SHA-256-matched to the local build manifests. Agent binding, tool authorization and runtime invocation remain unverified.

The team-level token-economy experiment and rollout are recorded in [agentarts-team-token-economy.json](agentarts-team-token-economy.json) and [the evidence note](../2026-12-02-team-agent-token-economy.md). A single same-agent A/B reduced total tokens from `1,772` to `951`; the verified saving came from an inline prompt rule, not from the standalone Skill binding, whose content was absent from the runtime model input. All twelve team Agents have submitted versions with the rule and remain undeployed.

The Hardened Master run is a real AgentArts topology execution with `execution_status=not_run`. The twelve AgentStudio assets are real versioned assets, but they are not yet invoked as native Agent nodes by the master. Six native multi-agent applications store the formal Commander and route-probe topologies. A deterministic three-level route probe completed successfully in `46.59s` with `route_depth=3`, while the full department Fast workflow still hit the platform 15-minute stream limit. New workflow import remained unavailable during the 2026-11-26 evidence window.

Correction (2026-12-02, P0 work): P0-1 local artifact acceptance is complete (build, 7 tests, 6 HTTP checks and artifact hash), and the updated final gate replayed the real values locally with `__GATE_PASS__`. The updated gate was then published as `v20261202-acceptance-gate-v2`, deployed to the existing IAM runtime, and invoked with the real `artifact_acceptance` input. The production invocation returned `__GATE_PASS__` with execution `aeca7c20-0760-4c3b-acc2-c339223c9674` and trace `be16c486622053c271a656b41c1fde56`; its production output carries real `runtime_validation=passed`, `artifact_validation=passed`, `final_artifact_hash=sha256:9191f88...` and `execution_status=executed`. The earlier `a490826...` trace remains historical design-level evidence. P0-3 recorded a 3-run `deepseek-v4.1-flash` single-agent baseline: it passed the deterministic gate 3/3 but had 0/3 independent review, which is documented as `fail_self_review`. P0-2 renders the production trace in Mission Control. P0-4 is the Agent design document.
