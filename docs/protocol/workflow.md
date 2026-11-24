# Workflow Protocol

This document defines the target AgentArts workflow contract. The canonical organization and rules are in [the product plan v2.0](../策划案.md).

## State separation

Task state and project state are separate. A completed task does not complete a project, and a project state never bypasses a task gate.

### Task state

```text
created
→ plan_drafting
→ plan_reviewing
→ plan_approved
→ executing
→ artifact_reviewing
→ artifact_approved
→ completed
```

Integration tasks use their own scope and the same gate sequence:

```text
integration_planned
→ integration_plan_reviewing
→ integration_approved
→ integrating
→ integration_artifact_reviewing
→ integration_approved_stamped
```

### Project state

```text
draft
→ planning
→ plan_reviewing
→ awaiting_user_approval
→ dispatching_departments
→ collecting_active_departments
→ project_integration_plan_reviewing
→ project_integrating
→ project_integration_reviewing
→ commander_final_validation
→ awaiting_user_acceptance
→ done
```

`collecting_active_departments` is a join state. It can finish only when every active business department has completed department integration review and every inactive department is explicitly marked `skipped`.

## Entry rule

Only the Commander can consume user input and produce user-facing questions.

```text
user → commander
commander → department
department → team
team ↔ same-level peer through Peer Hub
```

- Teams may not contact the user.
- Departments may not contact the user directly.
- Review and Integration report through the governance chain.
- Same-level peers may coordinate contracts and interfaces but cannot approve, change scope or issue stamps.
- Review and Integration are shared controls and cannot review or approve themselves.

## Production review matrix

Every production-responsibility agent requires both plan review and artifact review.

| Agent type | Plan reviewer | Artifact reviewer |
|---|---|---|
| Commander | Review Department | Review Department (final delivery manifest) |
| Active business department | Review Department | Review Department |
| Active team | Review Department | Review Department |
| Integration operator (department/project scope) | Review Department | Review Department |

Review Department decisions and stamps are control outputs, not production artifacts. Code gates verify their structure, hash, identity and revocation state; the Commander's final validation verifies that all required evidence is present. The Integration Department never reviews its own merge output.

## Plan gate

Every production-responsibility agent must submit a plan before execution.

Required plan content:

- objective;
- inputs;
- read and write scopes;
- dependencies;
- contracts;
- steps;
- expected files;
- acceptance map;
- evidence plan;
- risks;
- `plan_hash`, `criteria_hash`, attempt and retry budget.

No valid `PlanStamp` means no execution.

## Artifact gate

Every production-responsibility agent must submit a construction record and artifact after execution.

The Review Department checks:

- the plan and record exist;
- write scope is respected;
- acceptance evidence exists;
- the reviewer is not the producer;
- all criteria passed;
- the artifact, record and criteria hashes match the `ArtifactStamp`.

Code nodes must recompute the plan hash and verify that the referenced `PlanStamp` is still valid. A changed plan, record, criteria set or artifact invalidates downstream stamps.

No valid `ArtifactStamp` means no integration.

## Review coverage

- Commander plan and final-delivery artifact review.
- Each active business department plan and artifact review.
- Each active team plan and artifact review.
- Each integration operator plan and integration artifact review.
- Department integration review by the Review Department.
- Project integration review by the Review Department.
- Commander final validation of all stamps, evidence and the final delivery.

The Commander does not replace the Review Department's integration review.

## Integration

Each active business department has one department integration:

- all active teams in that department have valid stamps and no blocked task;
- every input `PlanStamp` and `ArtifactStamp` is revalidated;
- conflicts are recorded;
- the Integration operator produces the department integration artifact;
- the Review Department reviews it and issues an `IntegrationStamp`.

Project integration:

- `collect_all_active_departments` returns every fixed department as either a stamped active department or `skipped`;
- every active department has a valid department `IntegrationStamp`;
- every input stamp is revalidated;
- conflicts are recorded;
- the Integration operator produces the project integration artifact;
- the Review Department reviews it and issues an `IntegrationStamp`;
- only then may the Commander perform final validation.

### Integration failure routing

| Failure class | Route | Attempt behavior |
|---|---|---|
| Merge operation error | Integration operator for the same scope | Increment `integrationAttempt` |
| Source content error | Specific source production agent | Increment source task `attempt`; regenerate source plan/artifact stamps |
| Source contract error | Specific source production agent and affected contract owner | Increment source task `attempt`; version the contract and re-review |

Every re-integration revalidates all input stamps, source hashes, contracts and prior review stamps. It may not validate only the failed item.

## Budgets

`TaskPacket.attempt` starts at `1`.

- Plan and artifact review share the task revision and `retryBudget`.
- Every plan or artifact review FAIL returns to the original production agent and increments task `attempt`.
- `retryBudget` defaults to `2`; `2` permits the initial attempt and one rework under `nextAttempt > retryBudget`.
- Each department/project integration scope has an independent `integrationAttempt` and `integrationRetryBudget`, default `2`.
- A source-content or contract failure during integration consumes the source task budget and the integration scope budget.
- A merge-operation failure consumes only the integration scope budget.
- A task becomes `blocked` only when its next task attempt or next integration attempt exceeds the applicable budget.
- `blocked` enters `commander_review`. The Commander records an adjudication; it cannot convert `blocked` directly to PASS.

## Non-budget exception states

These states are separate from `blocked` and do not consume rework budget:

- `waiting_for_user`: initiated only by the Commander; returns to the previous state after a user response or cancellation.
- `escalated`: an issue is moving through the organization chain; returns to the previous state after adjudication.
- `failed_transport`: an AgentArts call, network operation or tool transport failed; follows transport retry policy and records evidence.

## AgentArts execution mapping

```text
TaskPacket
  → AgentArts master/subworkflow
  → LLM/Agent execution
  → Code-node plan validation
  → Review subworkflow and PlanStamp
  → execution
  → Code-node artifact validation
  → Review subworkflow and ArtifactStamp
  → department integration collection
  → IntegrationStamp after department review
  → collect_all_active_departments join
  → project integration
  → IntegrationStamp after project review
  → Commander final validation
  → AgentOps trace and evidence log
```

Rules:

- An invocation failure is not completion.
- A textual model statement `PASS` is not a valid stamp.
- Only Code-node-validated stamps advance the workflow.
- A modified plan, record or artifact invalidates its prior stamp.
- `collect_all_active_departments` must report all four fixed departments, including `skipped` inactive ones.
- AgentArts traces are evidence, not substitutes for acceptance checks.
