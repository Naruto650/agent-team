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
