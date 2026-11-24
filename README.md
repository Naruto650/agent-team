# Agent Team

**Languages:** [English](README.md) · [简体中文](docs/readme/README.zh-CN.md) · [繁體中文](docs/readme/README.zh-TW.md) · [日本語](docs/readme/README.ja.md) · [한국어](docs/readme/README.ko.md) · [Español](docs/readme/README.es.md) · [Français](docs/readme/README.fr.md) · [Deutsch](docs/readme/README.de.md) · [Português (Brasil)](docs/readme/README.pt-BR.md) · [Русский](docs/readme/README.ru.md) · [العربية](docs/readme/README.ar.md)

> Translation index: [docs/readme/README.md](docs/readme/README.md)

Agent Team is a competition-oriented, multi-agent software project governance platform built for **Huawei ICT Competition, Innovation Track, Topic 2: Agent design and applications on Huawei Cloud AgentArts**.

The product does not replace AgentArts. It organizes AgentArts agents into a three-level delivery team and adds the project layer that a real software delivery needs:

- commander → department → team organization;
- adaptive department and team dispatch;
- explicit task packets and write scopes;
- shared design, API and dependency contracts;
- three review gates and two integration gates;
- construction records, decisions, risks and evidence;
- AgentArts runtime and trace links;
- an optional Mission Control dashboard.

## Canonical documents

- [Project progress](docs/PROGRESS.md)
- [Documentation index](docs/README.md)
- [Product plan](docs/策划案.md)
- [Competition rules and execution policy](docs/competition/COMPETITION_RULES.md)
- [Development and commit record](docs/competition/development-record.md)
- [Competition evidence](docs/competition/evidence/README.md)
- [AgentArts architecture](docs/competition/agentarts-architecture.md)
- [Agent team operating model](docs/superpowers/specs/2026-11-24-agent-team-operating-model-design.md)
- [AgentArts demo runbook](docs/competition/agentarts-demo-runbook.md)
- [Execution roadmap](docs/competition/roadmap.md)
- [Submission checklist](docs/competition/submission-checklist.md)
- [Demo and evaluation plan](docs/competition/demo-and-evaluation.md)
- [Competition implementation plan](docs/superpowers/plans/2026-11-21-agentarts-competition.md)

## Repository layout

- `apps/dashboard` — Mission Control read-only dashboard.
- `packages/core` — workflow state, events, project guard and local server.
- `packages/agentarts-adapter` — AgentArts configuration and runtime adapter.
- `packages/agent-runner` — shared runner contracts and deterministic fake runner.
- `packages/cli` — `agent-team` command-line entry point.
- `packages/codex-adapter`, `packages/zcode-adapter` — legacy/local runner adapters.
- `packages/codex-plugin`, `packages/zcode-plugin` — historical plugin packaging.
- `docs` — [documentation index](docs/README.md), rules, protocols and localized README files.
- `docs/legacy` — preserved historical plans and acceptance records.
- `examples` — reproducible workflow fixtures.
- `scripts` — development, export and spike scripts.
- `tests` — repository-level documentation and integration checks.
- `zcode-marketplace` — local legacy marketplace bundle.

## Product boundary

```text
Mission Control Web
        ↓
Agent Team Governance Service
        ↓ AgentArts API
AgentArts Agents / Workflows / MCP / Skills / Models
        ↓
AgentOps traces + Agent Team evidence log
```

AgentArts is responsible for:

- agent construction and configuration;
- single-agent, workflow and multi-agent orchestration;
- runtime hosting and invocation;
- models, tools, knowledge, memory and MCP/Skills;
- AgentOps logs, traces and evaluation.

Agent Team is responsible for:

- project lifecycle and approval;
- task packets and adaptive dispatch;
- cross-team consistency contracts;
- review, rework and integration;
- construction records and evidence;
- Mission Control visualization;
- final acceptance and delivery.

## Repository status

The repository currently contains a working project-governance baseline and a polished Mission Control dashboard. The existing Codex and ZCode runners are retained as **legacy/local development adapters** and historical acceptance evidence.

The AgentArts adapter is the mainline integration target. Do not claim a live AgentArts deployment until:

1. an AgentArts endpoint has been configured;
2. a real agent invocation succeeds;
3. the runtime or trace identifier is persisted;
4. the result is visible in the evidence log and dashboard.

## Commands

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

Legacy/local workflow commands:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

The AgentArts runner and configuration contract are specified in:

- [AgentArts protocol](docs/protocol/agentarts.md)

Configure a project-local AgentArts endpoint:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

The API key is read from the environment variable named by `apiKeyEnv`; it is never stored in `agentarts.json`.

## Principles

- AgentArts carries the agents; Agent Team carries the project.
- Explicit activation only.
- One requirement interview and one plan approval.
- Every task has a write scope, acceptance criteria and evidence.
- Three reviews and two integrations cannot be skipped.
- The dashboard is optional and read-only in this version.
- No API keys, hidden reasoning or sensitive data in logs or UI.
- No unverified competition claims in materials or demos.

## Historical context

`docs/legacy/策划案-v0.1.md` records the earlier Codex/ZCode plugin phase. See also:

- [Phase 0 report](docs/legacy/phase-0-report.md)
- [MVP acceptance](docs/legacy/mvp-acceptance.md)
- [ZCode acceptance](docs/legacy/zcode-acceptance.md)
