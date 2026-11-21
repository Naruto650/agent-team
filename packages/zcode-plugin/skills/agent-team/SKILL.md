---
name: agent-team
description: Explicitly start and operate project-local Agent Team workflows only when the user asks for team mode.
policy:
  allow_implicit_invocation: false
---

# Agent Team for ZCode

## Activation

Start only after an explicit user request. Do not activate from ordinary conversation.

## CLI location

Resolve the plugin root as the directory two levels above this `SKILL.md` file. The bundled CLI is:

```text
<plugin-root>/bin/agent-team.mjs
```

Use `node "<plugin-root>/bin/agent-team.mjs" ...` for every workflow command. Do not require a global `agent-team` command.

## Required workflow

1. Collect all blocking requirements before planning.
2. Write the confirmed plan to a JSON file.
3. Present one plan confirmation card and wait for explicit approval.
4. `init` the project root.
5. `plan` with the JSON file.
6. `approve`.
7. `run --runner zcode`.
8. Report only exceptions, completion, and final delivery.

After approval, do not ask ordinary progress questions. Route questions to the commander.

## Commands

```text
node "<plugin-root>/bin/agent-team.mjs" init --root <project-root>
node "<plugin-root>/bin/agent-team.mjs" plan --root <project-root> --file <plan.json>
node "<plugin-root>/bin/agent-team.mjs" approve --root <project-root>
node "<plugin-root>/bin/agent-team.mjs" run --root <project-root> --runner zcode
node "<plugin-root>/bin/agent-team.mjs" status --root <project-root>
node "<plugin-root>/bin/agent-team.mjs" verify --root <project-root>
```

## ProjectGuard

Every child thread must be verified against the active project:

- Pass project ID and root to the adapter.
- Verify project ID and working directory after creation.
- Attempt metadata repair when needed.
- Stop the workflow if repair fails.

## Evidence

Every task must produce a handoff with changed files, commands, evidence, decisions, and risks. Do not mark a task complete without evidence.
