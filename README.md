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

## MVP workflow

```bash
pnpm build
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

`--runner codex` is implemented through Codex App Server. It requires `CODEX_PROJECT_ID` and a working Codex runtime. `--runner fake` is deterministic for acceptance tests.

## ZCode runner

```powershell
$env:ZCODE_EXE = 'D:\Users\<user>\AppData\Local\Programs\ZCode\ZCode.exe'
$env:ZCODE_CJS = 'D:\Users\<user>\AppData\Local\Programs\ZCode\resources\glm\zcode.cjs'
pnpm agent-team run --root <project-root> --runner zcode
```

ZCode requires a working ZCode provider configuration. The CLI is launched with `ELECTRON_RUN_AS_NODE=1` and `--json`.

## Install the ZCode plugin

The repository includes a local ZCode marketplace:

```powershell
$env:ZCODE_EXE = 'D:\Users\<user>\AppData\Local\Programs\ZCode\ZCode.exe'
$env:ZCODE_CJS = 'D:\Users\<user>\AppData\Local\Programs\ZCode\resources\glm\zcode.cjs'
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:ZCODE_EXE $env:ZCODE_CJS plugins marketplace add '<repo>\zcode-marketplace' --scope user
& $env:ZCODE_EXE $env:ZCODE_CJS plugins install agent-team@agent-team-local --scope user
```

The plugin is installed as `agent-team@agent-team-local` and the skill appears as `agent-team:agent-team`.
