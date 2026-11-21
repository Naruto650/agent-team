# Agent Team for ZCode

Explicitly start a project-local Agent Team workflow from ZCode.

The plugin reuses the Agent Team CLI and defaults to the ZCode runner:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file <plan.json>
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner zcode
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
```

Set `ZCODE_EXE` and `ZCODE_CJS` before running the ZCode runner.
