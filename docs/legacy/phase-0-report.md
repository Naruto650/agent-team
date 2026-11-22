# Phase 0 Report

## Status

Phase 0 technical baseline completed.

## Spike A: ProjectGuard

The manual Codex app-server spike created two ephemeral threads with the active project ID and project root. Both threads were returned with the expected project ID and cwd, and ProjectGuard returned `verified`.

Observed result:

```json
{
  "threads": [
    { "status": "verified", "projectId": "01a1f8a1-dadf-71f0-9377-8faeff75e7a1", "cwd": "F:\\codex project\\team" },
    { "status": "verified", "projectId": "01a1f8a1-dadf-71f0-9377-8faeff75e7a1", "cwd": "F:\\codex project\\team" }
  ]
}
```

Note: the spike used ephemeral threads because durable threads require separate rollout cleanup. Durable thread persistence and repair remain a Phase 1 integration test.

## Spike B: Event server and dashboard

Automated tests verified:

- Token rejection without credentials.
- Snapshot endpoint.
- Static dashboard serving.
- SSE streaming with a query token.
- Dashboard shell content.

Browser visual QA is still pending.

## Spike C: Plugin-only workflow simulation

The fake workflow completed with:

```text
status: done
handoffs: 3
reviews: 3
integrations: 2
events: 14
```

This proves the event and review-count model, but not real model execution.

## Spike D: Autonomy policy

The one-approval and stop-condition policy is documented in `docs/protocol/workflow.md` and `docs/protocol/security.md`. Real model compliance will be tested in Phase 1/2.

## Remaining risks

- App-server child process cleanup needs a Windows process-tree termination fallback.
- Ephemeral thread metadata cannot be fully repaired through rollout reads.
- The dashboard has static tests, not browser screenshots.
- No real multi-agent workflow has run yet.
- Typecheck and formatting still need a full pass.

## Decision

Go to Phase 1.

Phase 1 should implement the real workflow engine, task/handoff persistence, thread adapter integration, and a real project run. Do not build the full dashboard UI until the plugin-only path passes.

