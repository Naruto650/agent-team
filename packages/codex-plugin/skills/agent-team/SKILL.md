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
2. Present a plan and wait for explicit user approval.
3. After approval, execute without ordinary progress questions.
4. Route team questions to the department, then the commander.
5. Ask the user only for high-risk, irreversible, or scope-changing decisions.

## ProjectGuard

Every child thread must be verified against the active project.

- Pass the project ID and project root to the adapter.
- Prefer deriving child threads from the project anchor.
- Read the thread metadata after creation.
- Verify both project ID and working directory.
- Attempt repair when metadata is missing.
- Stop the workflow if repair fails.

## Evidence

Every team task must produce:

- Changed files
- Commands and results
- Test/build evidence
- Decisions
- Risks
- A handoff for the department

Do not mark a task complete without a log and evidence.
