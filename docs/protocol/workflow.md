# Workflow Protocol

## States

```text
idle -> intake -> planning -> waiting_approval -> ready -> executing
executing -> department_review -> department_integration -> department_smoke
department_smoke -> department_done -> project_integration -> final_review
final_review -> user_acceptance -> done
```

## Gates

- Plan approval before any execution.
- Department review before department integration.
- Department smoke check before reporting to commander.
- Final review after project integration.
- User acceptance before delivery.

## Review count

1. Team self-check.
2. Department review.
3. Commander final review.

## Integration count

1. Department integration.
2. Project integration.

## Failure behavior

A review failure routes to the owning team, department, contract owner, or integration owner. The workflow cannot skip a failed gate.

## Autonomy

After plan approval, the workflow continues unless a stop condition is met. Stop conditions include destructive operations, secrets, external publishing, scope changes, unapproved technology changes, and repeated unrecoverable failures.
## AgentArts execution mapping

Each executable task is dispatched through an AgentArts agent or workflow.

```text
TaskPacket
  -> Agent Team governance service
  -> AgentArts invocation
  -> normalized AgentResult
  -> handoff + trace evidence
  -> review/integration gate
```

Rules:

- An AgentArts invocation failure does not count as task completion.
- A task may only advance after its handoff contains evidence.
- Team, department and final reviews are separate records.
- Department and project integrations are separate records.
- Trace identifiers are evidence, not substitutes for acceptance checks.
