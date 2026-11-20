# Agent Team

Agent Team is a Codex plugin and local orchestration core that turns one Codex session into an explicit, project-local team workflow.

## Phase 0 status

The repository currently contains:

- Shared domain schemas.
- ProjectGuard verification.
- Append-only JSONL event log.
- Local event server with SSE.
- Codex app-server adapter spike.
- Codex plugin skeleton and Skill.
- Minimal read-only dashboard.
- Fake two-integration, three-review workflow.

## Commands

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm tsx scripts/run-phase-0-sim.ts
```

## ProjectGuard spike

```bash
CODEX_PROJECT_ID=<project-id> \
CODEX_PROJECT_ROOT="F:/codex project/team" \
pnpm tsx scripts/spike-thread-project.ts
```

## Dashboard

The event server can serve the optional read-only dashboard when `dashboardDir` points to `apps/dashboard`.

## Principles

- Plugin required, dashboard optional.
- Explicit activation only.
- Project-local state.
- One approval, then autonomous execution.
- Every task requires logs and evidence.
- High-risk actions stop for user approval.
