# 护廷十三队

**Languages:** [English](README.md) · [简体中文](docs/readme/README.zh-CN.md) · [繁體中文](docs/readme/README.zh-TW.md) · [日本語](docs/readme/README.ja.md) · [한국어](docs/readme/README.ko.md) · [Español](docs/readme/README.es.md) · [Français](docs/readme/README.fr.md) · [Deutsch](docs/readme/README.de.md) · [Português (Brasil)](docs/readme/README.pt-BR.md) · [Русский](docs/readme/README.ru.md) · [العربية](docs/readme/README.ar.md)

> Translation index: [docs/readme/README.md](docs/readme/README.md)

护廷十三队 is a competition-oriented multi-agent software delivery governance platform built for **Huawei ICT Competition, Innovation Track, Topic 2: Agent design and applications on Huawei Cloud AgentArts**.

AgentArts builds, orchestrates, runs and observes the agents. 护廷十三队 defines how those agents form a real software delivery organization.

## Organization

```text
Commander
├─ Beautification Department
│  ├─ UI Team
│  ├─ UX Team
│  └─ Visual Team
├─ Development Department
│  ├─ Frontend Team
│  ├─ Backend Team
│  └─ Database Team
├─ Quality Department
│  ├─ Test Team
│  ├─ Optimization Team
│  └─ Security Team
├─ Maintenance Department
│  ├─ Deployment Team
│  ├─ Operations Team
│  └─ Iteration Team
├─ Review Department (cross-cutting)
└─ Integration Department (cross-cutting)
```

There are exactly three hierarchy levels: **commander → department → team**. The Review and Integration Departments are department-level shared capabilities, not a fourth hierarchy level.

## Non-negotiable rules

- Only the commander can communicate with the user.
- Teams report upward to their department; departments report to the commander.
- Same-level agents may communicate directly for contract, interface and consistency alignment.
- Peer communication cannot change scope, approval status, acceptance criteria or issue review stamps.
- Every production-responsibility agent follows **plan submission → independent Review Department PASS → execution → record/artifact submission → independent artifact review**.
- The Commander, active business departments, active teams and integration operators each have plan and artifact review.
- Each active business department has a department integration reviewed and stamped by the Review Department; the project integration is also reviewed and stamped by the Review Department.
- Integration inputs must carry valid stamps bound to plan, record, criteria and artifact hashes.
- The Commander only final-validates all stamps, evidence and the final delivery; the Commander does not replace Review Department re-review.
- A modified plan, record, criteria set or artifact invalidates its previous stamp and downstream integration stamps.
- Review failures return to the responsible agent.
- Retry budgets are controlled by the commander; only exhausted rework becomes `blocked`, which then enters `commander_review`.
- `waiting_for_user`, `escalated` and `failed_transport` are separate from `blocked`.
- Plans and records are persisted and visible in Mission Control.
- The main workflow must run natively on AgentArts; local runners are regression tooling only.

## AgentArts implementation

The target V7 design uses:

- AgentArts task workflows and reusable subworkflows;
- LLM/Agent nodes for commander, department and team agents;
- Review subworkflows with LLM semantic checks plus Code-node gate validation;
- Integration subworkflows that accept only stamped artifacts;
- Branch nodes for PASS/FAIL;
- Loop nodes and variables for bounded rework;
- SHA-256 artifact stamps in Code nodes;
- MCP/HTTP for peer communication, plans, records, evidence and state;
- AgentOps traces for runtime evidence.

AgentArts is the runtime and orchestration platform. 护廷十三队 is the project governance model. The dashboard is optional and read-only.

## Repository status

- Stable AgentArts baseline: `v20261124234841`, preserved for rollback.
- Flat 18-node parallel prototype: `v20261125030544`, verifies parallel fan-out but does not match the final organization model.
- V7 target: the full commander → four business departments + two cross-cutting departments → teams design in the canonical plan.
- **Historical design-level production PASS:** an earlier ten-node production invocation returned `__GATE_PASS__` with trace `a490826363f061bcfff862ddad14dcf` and execution `244377f7-bf75-4ea4-9385-018f94ac2455`, with `runtime_validation=not_run`, `artifact_validation=not_provided` and `final_artifact_hash=not_provided`. It remains archived as historical evidence.
- **Production acceptance PASS and trace:** the updated gate `v20261202-acceptance-gate-v2` was deployed to the existing IAM runtime and invoked with the real `artifact_acceptance` input. It returned `__GATE_PASS__` with execution `aeca7c20-0760-4c3b-acc2-c339223c9674` and trace `be16c486622053c271a656b41c1fde56`, carrying `runtime_validation=passed`, `artifact_validation=passed`, `final_artifact_hash=sha256:9191f88...` and `execution_status=executed`. See [the production acceptance PASS note](docs/competition/evidence/2026-12-02-artifact-acceptance-production-pass.md).
- **P0-1 artifact acceptance:** `examples/campus-book-market` is a real frontend + Node HTTP API artifact. It passes build, 7 tests and 6 HTTP runtime checks, and produces `sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b`. The updated final gate replayed these real values locally and then passed them through the production rerun. See [artifact acceptance](docs/competition/evidence/2026-12-02-artifact-acceptance.md).
- **P0-2 Mission Control trace:** the dashboard now renders the real production trace `be16c486622053c271a656b41c1fde56`, execution `aeca7c20-0760-4c3b-acc2-c339223c9674`, PASS state, real validation values, span summary and ten-node chain. See [the production trace view data](apps/dashboard/data/agentarts-production-trace.json).
- **P0-3 metrics and baseline:** `docs/competition/metrics.md` records production metrics and a 3-run `deepseek-v4.1-flash` single-agent baseline. The baseline passed the deterministic gate 3/3 but had 0/3 independent review (median 9,523 ms, 3,794 total tokens), so it is classified as `fail_self_review`. This is direct evidence that the gate alone cannot prove independent review. See [the single-agent baseline](docs/competition/evidence/2026-12-02-single-agent-baseline.md).
- **P0-4 Agent design:** the submission-ready design document covers the scenario, organization, orchestration, model/asset choices, stamps and truth boundary. See [the Agent design document](docs/competition/agent-design.md).
- **AgentStudio foundation:** all twelve team assets exist as independent AgentStudio single agents, each has a submitted version, and the platform list is verified as `单智能体 (12)`. None was deployed.
- **Bounded execution:** complete department workflows exceed the 15-minute AgentArts stream limit, so the project uses four independently reviewed stages with persisted stage tokens and 720-second targets. Department teams use serial lanes with `deepseek-v4.1-flash`. P0-1 production acceptance is complete; direct AgentStudio asset invocation, deterministic department stamp verification, MCP ARM64 smoke and the historical department backlog remain open. See [bounded stage execution](docs/competition/bounded-stage-execution.md).
- **ZCode removal:** the ZCode adapter, plugin and marketplace were removed on 2026-12-02; Codex is the only remaining local development adapter.
- Control-console runs are not production traces. Production trace claims require deployment and a real runtime invocation.

## Quick start

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

Local deterministic workflow:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

V2 governance commands use a server-configured agent identity; they do not accept a caller-supplied `agentId`:

```powershell
$env:AGENT_TEAM_AGENT_ID = 'development.frontend'
$env:AGENT_TEAM_V2_ORGANIZATION_PATH = '<organization.json>'
$env:AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH = '<governance-plan.json>'
$env:AGENT_TEAM_AUTHORITY_KEY_ID = '<issuer-key-id>'
$env:AGENT_TEAM_AUTHORITY_SECRET = '<at-least-32-byte-secret>'
pnpm agent-team plan-v2 submit --root <project-root> --file <plan.json>
pnpm agent-team record-v2 submit --root <project-root> --file <record.json>
pnpm agent-team artifact-v2 submit --root <project-root> --file <artifact.json>
pnpm agent-team stamp verify --root <project-root> --id <stampId>
pnpm agent-team peer publish --root <project-root> --file <peer-message.json>
pnpm agent-team peer read --root <project-root> --id <communicationId>
```

`decision request`, `decision record` and `adjudicate blocked` are commander-only commands and enforce the same environment-bound identity.

AgentArts configuration:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

Never commit API keys, credentials, hidden reasoning or sensitive user data.

## Canonical documents

- [Product plan v2.0 — single source of truth](docs/策划案.md)
- [Competition rules](docs/competition/COMPETITION_RULES.md)
- [Project progress](docs/PROGRESS.md)
- [Documentation index](docs/README.md)
- [AgentArts architecture](docs/competition/agentarts-architecture.md)
- [AgentArts V7 runbook](docs/competition/agentarts-v7-runbook.md)
- [AgentArts V7 workflow contract](docs/competition/agentarts-v7-contract.md)
- [AgentArts V7 capability evidence](docs/competition/evidence/2026-11-25-agentarts-v7-spike.md)
- [AgentArts V7 runtime artifact evidence](docs/competition/evidence/2026-11-25-agentarts-v7-runtime.md)
- [Bounded stage execution protocol](docs/competition/bounded-stage-execution.md)
- [Remaining work and P0 priorities](docs/competition/remaining-work.md)
- [Agent design document](docs/competition/agent-design.md)
- [Competition metrics](docs/competition/metrics.md)
- [P0-1 artifact acceptance](docs/competition/evidence/2026-12-02-artifact-acceptance.md)
- [Single-agent baseline](docs/competition/evidence/2026-12-02-single-agent-baseline.md)
- [AgentStudio / workflow import boundary](docs/competition/evidence/2026-11-26-agentarts-import-boundary.md)
- [Historical stable baseline / V6 runbook](docs/competition/agentarts-demo-runbook.md) (legacy only)
- [Workflow protocol](docs/protocol/workflow.md)
- [Development and commit record](docs/competition/development-record.md)
- [Construction record](docs/competition/construction-record.md)
- [Competition evidence](docs/competition/evidence/README.md)
- [Submission checklist](docs/competition/submission-checklist.md)

## Repository layout

- `apps/dashboard` — read-only Mission Control dashboard.
- `packages/core` — workflow state, events, project guard and local server.
- `packages/agentarts-adapter` — AgentArts configuration and invocation adapter.
- `packages/agent-runner` — runner contracts and deterministic fake runner.
- `packages/cli` — `agent-team` CLI.
- `packages/codex-adapter` — legacy local development adapter; the ZCode adapter, plugin and marketplace were removed on 2026-12-02.
- `docs` — canonical plan, competition, protocol and evidence documents.
- `docs/legacy` — historical acceptance records; not the current design baseline.
- `examples`, `scripts`, `tests` — fixtures, tooling and verification.

## Historical material

Older Codex acceptance records remain under [`docs/legacy`](docs/legacy/README.md) for provenance; the ZCode acceptance record is historical evidence only. Completed implementation plans and the superseded operating-model documents have been removed from the active tree to prevent competing product definitions.
