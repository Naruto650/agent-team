# Event Protocol

Events are append-only JSON objects, one per line. The canonical governance model is [the product plan v2.0](../策划案.md).

## Required fields

```json
{
  "eventId": "EV-0001",
  "type": "workflow.started",
  "ts": "2026-11-20T00:00:00Z",
  "workflowId": "WF-1",
  "agentId": "commander",
  "parentWorkflowId": null,
  "taskId": null,
  "payload": {}
}
```

`agentId` and `parentWorkflowId` identify the AgentArts Agent or subworkflow that emitted the event. They are platform-bound values, not caller-provided display labels.

## Event families

| Family | Scope | Status |
|---|---|---|
| `project.*` | Project-level state and activation | Current |
| `task.*` | Task-level plan, execution, artifact, budget and exception state | Current |
| `agent.*` | Agent/AgentArts identity lifecycle | Current |
| `agentarts.*` | Invocation, runtime and trace evidence | Current |
| `evidence.*` | Persisted evidence references | Current |
| `review.*` | Plan, artifact and integration review decisions | Current |
| `integration.*` | Department/project integration operations | Current |
| `peer.*` | Peer Hub communication | Current |
| `user.*` | Commander-only user decision channel | Current |
| `workflow.*` | Project workflow lifecycle | Current |
| `thread.*` | Legacy local child-thread model | Legacy local only |
| `project_guard.metadata.*` | Legacy metadata repair | Legacy local only |
| `dashboard.phase0.*` | Phase 0 local dashboard | Legacy local only |
| `workflow.blocked` | Legacy coarse blocked status | Legacy local only |

## Current task status events

The following events must remain distinct:

- `task.waiting_for_user`
- `task.user_decision_recorded`
- `task.escalated`
- `task.escalation_resolved`
- `task.blocked_retry_exhausted`
- `task.commander_review_started`
- `task.commander_adjudicated`
- `task.failed_transport`
- `task.transport_retry_scheduled`
- `task.resumed`

`task.blocked_retry_exhausted` is emitted only when the next task or integration attempt exceeds its rework budget. `task.waiting_for_user`, `task.escalated` and `task.failed_transport` do not consume rework budget and must never be rewritten as blocked.

## AgentArts identity boundary events

- `agent.identity.bound`
- `agent.subworkflow.started`
- `agent.subworkflow.completed`
- `agent.subworkflow.rejected`
- `agent.cross_scope_denied`
- `agent.user_channel.denied`
- `agent.review_self_approval.denied`
- `agent.integration_self_review.denied`

Each event records the platform-bound `agentId`, parent workflow, assigned scope and denial reason without secrets or hidden reasoning.

## AgentArts evidence events

- `agentarts.run.started`
- `agentarts.run.completed`
- `agentarts.run.failed`
- `agentarts.trace.linked`
- `evidence.recorded`
- `contract.violated`

## Legacy local only semantics

> **Legacy local only:** `thread.*`, `project_guard.metadata.*`, `dashboard.phase0.*` and `workflow.blocked` describe the pre-AgentArts local adapter. They are retained for compatibility and regression evidence only. They do not define V7 Agent identity, task state, project state or production evidence.

## Storage

The local event log is stored at `.team/events.jsonl`. The cloud governance service may mirror the same events to a project-scoped database. The local event server exposes snapshots and SSE streams. SSE clients may reconnect with `Last-Event-ID`.

## Security

The local server binds to `127.0.0.1`, requires a token, and does not expose a public network listener. Dashboard static files are local-only; API data still requires the token. AgentArts trace identifiers may be stored, but API keys, authorization headers and hidden reasoning may not.
