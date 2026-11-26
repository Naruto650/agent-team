# Competition Evidence

This folder stores lightweight, reviewable evidence that belongs with the submission.

## Competition registration

- [Redacted registration confirmation](2026-11-24-registration-confirmation.md)

## Mission Control screenshots

- [Desktop Mission Control](mission-control-desktop-2026-11-21.png)
- [Mobile Mission Control](mission-control-mobile-2026-11-21.png)

These screenshots were captured from the local Mission Control baseline on 2026-11-21 using a real ZCode workflow result. They are historical UI evidence, not proof of a live AgentArts deployment.

## Evidence policy

- Screenshots must be tied to a commit or tagged baseline.
- AgentArts claims require a real endpoint, runtime ID or trace ID.
- Mock tests and screenshots do not replace live AgentArts verification.
- Do not store API keys, personal data or hidden reasoning in this folder.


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
- [Native multi-agent evidence](2026-11-26-agentarts-native-multiagent.md)
- [Five native multi-agent applications](agentarts-native-multiagent/agentarts-5-native-multiagents.png)
- [Commander routing detail](agentarts-native-multiagent/agentarts-commander-routing-detail.png)
- [Beautification child timeout](agentarts-native-multiagent/agentarts-beautification-child-routing-timeout.png)
- [Native multi-agent registry](agentarts-native-multiagent/manifest.json)
- [Cleaned 28-node import failure](agentarts-import-diagnostics/2026-11-26-team-review-import-reason.png)

The Hardened Master run is a real AgentArts topology execution with `execution_status=not_run`. The twelve AgentStudio assets are real versioned assets, but they are not yet invoked as native Agent nodes by the master. Five native multi-agent applications now store the `Commander -> department multi-agent -> department workflow` topology. UI evidence shows the Commander call detail with Beautification Department Fast as a classification option; a Beautification child execution then hit the platform 15-minute stream limit. No trace edge was exported. New workflow import remained unavailable during the 2026-11-26 evidence window.
