---
name: agent-team
description: Explicitly start and operate project-local Agent Team workflows only when the user asks for team mode.
policy:
  allow_implicit_invocation: false
---

# Agent Team

## Activation

Agent Team starts only after an explicit user request, such as selecting the Agent Team plugin or asking to start an Agent Team workflow. Do not activate it from ordinary conversation.

## Required workflow

1. Collect all blocking requirements before planning.
2. Write the confirmed plan to a JSON file.
3. Present one plan confirmation card and wait for explicit user approval.
4. Initialize the project with `agent-team init --root <project-root>`.
5. Create the workflow with `agent-team plan --root <project-root> --file <plan.json>`.
6. Approve it with `agent-team approve --root <project-root>`.
7. Execute with `agent-team run --root <project-root> --runner codex` or `agent-team run --root <project-root> --runner zcode`.
8. Report only exceptions, completion, and final delivery.

After approval, do not ask ordinary progress questions. Route team questions to the department, then the commander. Ask the user only for high-risk, irreversible, or scope-changing decisions.

## ProjectGuard

Every child thread must be verified against the active project.

- Pass the project ID and project root to the adapter.
- Prefer deriving child threads from the project anchor.
- Read the thread metadata after creation.
- Verify both project ID and working directory.
- Attempt repair when metadata is missing.
- Stop the workflow if repair fails.

## Evidence

Every team task must produce changed files, commands and results, test/build evidence, decisions, risks, and a handoff. Do not mark a task complete without a log and evidence.

## Commands

```bash
agent-team init --root <project-root>
agent-team plan --root <project-root> --file <plan.json>
agent-team approve --root <project-root>
agent-team run --root <project-root> --runner fake
agent-team run --root <project-root> --runner codex
agent-team run --root <project-root> --runner zcode
agent-team status --root <project-root>
agent-team dashboard --root <project-root>
agent-team verify --root <project-root>
```

See `reference.md` for the plan JSON shape and runtime notes.
