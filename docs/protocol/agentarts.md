# AgentArts Integration Protocol

## Purpose

This protocol defines the boundary between Agent Team's governance service and a deployed Huawei Cloud AgentArts agent or workflow.

The adapter must remain replaceable because AgentArts endpoint paths and authentication details can differ by account, region, deployment type and API version.

## Configuration

Configuration lives outside source control in `<project-root>/agentarts.json`.

```json
{
  "baseUrl": "https://<agentarts-endpoint>",
  "invocationPath": "/v1/agents/<agent-id>/invocations",
  "apiKeyEnv": "AGENTARTS_API_KEY",
  "timeoutMs": 120000
}
```

Rules:

- `baseUrl` must be `https://` for non-local endpoints.
- `invocationPath` begins with `/`.
- `apiKeyEnv` names an environment variable; it never contains the secret.
- The default timeout is 120 seconds.
- Local mock servers may use `http://127.0.0.1`.

## Invocation request

```json
{
  "workflowId": "WF-0001",
  "taskId": "T-0001",
  "agentId": "development.frontend",
  "agentLevel": "team",
  "parentWorkflowId": "development-department",
  "department": "development",
  "team": "frontend",
  "prompt": "Build the approved page within the assigned scope.",
  "project": {
    "projectId": "PROJECT-001",
    "root": "F:/projects/example"
  },
  "writeScope": ["src/pages"],
  "acceptance": ["Page renders at 390px and 1440px", "No external secrets"],
  "contracts": [
    "Design tokens are read from DESIGN.md",
    "API responses use the shared TypeScript schema"
  ],
  "evidenceRequirements": [
    "changedFiles",
    "acceptance evidence",
    "agentArts trace id"
  ]
}
```

The governance service binds `agentId`, `agentLevel` and `parentWorkflowId` to the authenticated AgentArts invocation context. A caller cannot self-assert a different identity.

## Normalized response

```json
{
  "taskId": "T-0001",
  "status": "completed",
  "summary": "Implemented the page and verified responsive rendering.",
  "changedFiles": ["src/pages/index.tsx"],
  "evidence": ["test:responsive", "artifact:screenshot"],
  "decisions": ["Used the shared design tokens."],
  "risks": [],
  "agentArts": {
    "agentId": "agent-123",
    "workflowId": "workflow-456",
    "runtimeId": "runtime-456",
    "traceId": "trace-789",
    "model": "model-name",
    "usage": {
      "inputTokens": 1200,
      "outputTokens": 800
    }
  }
}
```

## Result mapping

| AgentArts outcome | Agent Team status | Gate behavior |
|---|---|---|
| Successful execution with complete evidence | `completed` | May proceed to review |
| Semantic review returned FAIL within budget | `rework_required` | Return to the responsible production agent; increment the applicable attempt |
| User decision or user input is required | `waiting_for_user` | Only the Commander may request it; resume the previous state after a decision |
| Organization issue needs parent adjudication | `escalated` | Route through the organization chain; resume after adjudication |
| Rework budget exhausted | `blocked_retry_exhausted` | Governance label is `blocked`; enter `commander_review` |
| Timeout, network, rate limit or tool transport failure | `failed_transport` | Retry only under the transport policy; never map to `blocked` |
| Irrecoverable validation or contract failure outside a rework budget | `failed_validation` | Stop the gate and record the failure; do not claim completion because a response arrived |

`blocked` has exactly one meaning: the next task or integration attempt would exceed its rework budget. `waiting_for_user`, `escalated` and `failed_transport` remain separate and do not consume rework budget.

## Security and identity boundary

- Read the API key from the configured environment variable.
- Never put the API key in the request body, dashboard, URL, event log or error message.
- Redact authorization headers in diagnostics.
- Do not persist raw hidden reasoning.
- Store trace IDs and evidence references, not full secrets or private payloads.
- Limit request body size and response size.
- Each Agent or subworkflow invocation carries a platform-bound identity and parent-workflow reference.
- A child subworkflow may only read or write its authorized task scope and may not impersonate another Agent.
- Review and Integration control identities may issue decisions or integration artifacts only for their assigned scope.
- Non-commander identities cannot target the user channel.
- Local and cloud execution use the same identity, write-scope and user-channel checks.

## Observability

Every successful call should persist:

- `agentId`
- `parentWorkflowId`
- `workflowId`
- `runtimeId`
- `traceId`
- model name
- token usage, if provided
- start and end timestamps
- task and workflow IDs
- evidence references

The Mission Control dashboard may show these fields but must never show the API key.

## Failure behavior

- A failed call must not advance the workflow gate.
- Retry only idempotent task invocations.
- Transport retries are bounded by the transport policy and reported as `failed_transport` while retrying; they do not consume the task rework budget.
- After a review FAIL causes the next task or integration attempt to exceed its budget, report `blocked_retry_exhausted` and enter `commander_review`.
- A blocked task requires a commander adjudication record before any resume, re-plan, scope change or termination.
- `waiting_for_user`, `escalated`, `blocked_retry_exhausted` and `failed_transport` must remain distinct in the event log and dashboard.
