# Event Protocol

Events are append-only JSON objects, one per line.

## Required fields

```json
{
  "eventId": "EV-0001",
  "type": "workflow.started",
  "ts": "2026-11-20T00:00:00Z",
  "workflowId": "WF-1",
  "payload": {}
}
```

## Current event families

- workflow.*
- project.*
- team.*
- thread.*
- task.*
- agentarts.*
- evidence.*
- review.*
- integration.*
- workflow.blocked

## AgentArts evidence events

- `agentarts.run.started`
- `agentarts.run.completed`
- `agentarts.run.failed`
- `agentarts.trace.linked`
- `evidence.recorded`
- `contract.violated`

## Storage

The event log is stored at `.team/events.jsonl`. The cloud governance service may mirror the same events to a project-scoped database. The local event server exposes snapshots and SSE streams. SSE clients may reconnect with `Last-Event-ID`.

## Security

The local server binds to `127.0.0.1`, requires a token, and does not expose a public network listener. Dashboard static files are local-only; API data still requires the token. AgentArts trace identifiers may be stored, but API keys and hidden reasoning may not.
