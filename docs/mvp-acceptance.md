# MVP Acceptance

## Run

```bash
pnpm test
pnpm typecheck
pnpm tsx scripts/mvp-smoke.ts
```

## Expected

- Three tasks complete.
- Three team self-checks, one department review, and one final review are recorded.
- One department integration and one project integration are recorded.
- Workflow status is `done`.
- A `workflow.completed` event exists.
- `.team/workflow.json` and `.team/events.jsonl` are present.

## Commands

```bash
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
```

## Real Codex runner note

The `--runner codex` path is implemented through Codex App Server and was exercised against the active project. In this execution environment, the nested App Server could create and start a durable thread, but its tool execution returned `app runtime provisioning service is unavailable`, so the real task could not complete.

The deterministic `--runner fake` path is the acceptance path for the repository. Real runner validation should be continued in a normal Codex desktop/CLI environment where the app runtime provisioning service is available.
