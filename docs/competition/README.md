# Huawei ICT Competition 2026-2027 Workspace

This folder contains the competition-specific execution material for the 11th Huawei ICT Competition, Innovation Track, Topic 2.

## Canonical sources

- [Competition rules and execution policy](COMPETITION_RULES.md)
- [Product plan v2.0](../策划案.md)
- [Agent design document](agent-design.md)
- [AgentArts architecture](agentarts-architecture.md)
- [AgentArts department and governance role skills](agentarts-department-skills.md)
- [Bounded stage execution](bounded-stage-execution.md)
- [Workflow protocol](../protocol/workflow.md)
- [Project progress](../PROGRESS.md)
- [Development and commit record](development-record.md)
- [Construction record](construction-record.md)
- [Competition evidence](evidence/README.md)

## Competition workspace

- [Execution roadmap](roadmap.md)
- [Remaining work and priorities](remaining-work.md)
- [Competition metrics](metrics.md)
- [Single-agent baseline](evidence/2026-12-02-single-agent-baseline.md)
- [Submission checklist](submission-checklist.md)
- [Demo and evaluation](demo-and-evaluation.md)
- [P0-1 artifact acceptance](evidence/2026-12-02-artifact-acceptance.md)
- [AgentArts V7 runbook](agentarts-v7-runbook.md)
- [Legacy stable baseline / V6 runbook](agentarts-demo-runbook.md)
- [Legacy 12-node workflow contract](agentarts-workflow-contract.md)

## Current decision

- Track: Innovation Track.
- Topic: Topic 2, Agent design and applications on Huawei Cloud AgentArts.
- Direction: innovation exploration first, efficiency improvement second.
- Organization: three levels only: commander → department → team.
- Business departments: Beautification, Development, Quality and Maintenance.
- Cross-cutting departments: Review and Integration.
- Only the commander communicates with the user.
- Same-level agents may collaborate directly but cannot approve their own or peers' work.
- Every production-responsibility agent has plan and artifact review.
- Each active business department has integration plus Review Department re-review; the project has integration plus Review Department re-review.
- The Commander final-validates stamps, evidence and the final delivery; the Commander does not replace Review Department re-review.
- AgentArts is the runtime and orchestration platform. The Agent Team governance layer supplies contracts, stamps, records and evidence.
- Complete department workflows exceed the AgentArts 15-minute limit; the formal fallback is four independently reviewed stages with 720-second targets and persisted stage tokens.

## Evidence matrix

No competition claim is verified until the evidence required by its row exists. Evidence must identify the claimed workflow version, session or run.

| Claim | Required evidence | Supporting evidence | Not sufficient |
|---|---|---|---|
| Local repository behavior or regression | Local test/build output, command, commit and fixture | Screenshot of terminal or dashboard | Proves only the repository, not AgentArts behavior |
| AgentArts build | Workflow/agent version tied to the claim plus a real invocation of that version | Configuration screenshot, exported DSL or version screenshot | A resource ID, empty canvas or screenshot alone |
| AgentArts orchestration | Real invocation and observable node call chain showing the claimed nodes | Node timing and structured outputs | Design document or local fake-runner output |
| AgentArts deployment | Real invocation against the deployed endpoint/runtime | Deployment configuration record without secrets | Local process, Dockerfile or build success alone |
| Real multi-Agent execution | Real invocation with each claimed Agent visible in the call chain and outputs | Per-node duration, token usage and screenshots | A single model response claiming multiple roles |
| AgentArts trace | Real invocation plus persisted trace ID discoverable in AgentOps/trace query | Screenshot of trace page and exported run summary | Workflow resource ID used as a substitute for trace ID |
| Plan/artifact/integration review | Persisted structured decision, `PlanStamp`/`ArtifactStamp`/`IntegrationStamp`, hash verification and run reference | Dashboard screenshot | LLM text saying PASS |
| Commander-only user channel | Invocation trace and event log showing only Commander-to-user events | UI walkthrough recording | Prompt statement alone |
| Visual evidence | Screenshot or recording tied to version and run | Annotated call chain | Screenshot detached from a reproducible invocation |
