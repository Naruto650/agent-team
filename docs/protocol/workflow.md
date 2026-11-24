# Workflow Protocol

This document defines the target AgentArts workflow contract. The canonical organization and rules are in [the product plan v2.0](../策划案.md).

## States

```text
draft
→ planning
→ awaiting_user_approval
→ running
→ plan_reviewing
→ plan_approved
→ executing
→ artifact_reviewing
→ artifact_approved
→ department_integrating
→ department_integration_reviewing
→ project_integrating
→ final_reviewing
→ awaiting_user_acceptance
→ done
```

Failure and exception states:

```text
rework_required → running
blocked → commander_review → running | done | cancelled
waiting_for_user → running | cancelled
```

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
- Same-level peers may coordinate contracts and interfaces but cannot approve or change scope.

## Plan gate

Every active agent must submit a construction plan before execution.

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
- attempt and retry budget.

No valid plan stamp means no execution.

## Artifact gate

Every active agent must submit a construction record and artifact after execution.

The Review Department checks:

- plan and record exist;
- write scope is respected;
- acceptance evidence exists;
- reviewer is not the producer;
- artifact hash matches the review stamp;
- no criterion is failed.

No valid artifact stamp means no integration.

## Review coverage

- Commander plan review.
- Each active department plan review.
- Each active team plan review.
- Each active team artifact review.
- Each department integration review.
- Project integration review / Commander final review.

The Review Department and Integration Department do not review or integrate themselves.

## Integration

Business department integration:

- all active teams in that department are stamped and not blocked;
- valid input stamps;
- conflicts recorded;
- output is a stamped department artifact.

Project integration:

- all active business departments are complete and stamped;
- valid department stamps;
- conflicts recorded;
- output is a stamped project artifact;
- final review follows.

## Failure behavior

A review failure returns to the responsible agent with:

- failed criteria;
- evidence gaps;
- rework instruction;
- rework owner;
- incremented attempt.

When the retry budget is exhausted, the task becomes `blocked` and the Commander adjudicates.

## AgentArts execution mapping

```text
TaskPacket
  → AgentArts master/subworkflow
  → LLM/Agent execution
  → Code-node validation
  → Review subworkflow
  → PASS stamp or rework
  → Department integration
  → Project integration
  → AgentOps trace and evidence log
```

Rules:

- An invocation failure is not completion.
- A textual model statement `PASS` is not a valid stamp.
- Only Code-node-validated stamps advance the workflow.
- A modified artifact invalidates its prior stamp.
- AgentArts traces are evidence, not substitutes for acceptance checks.
