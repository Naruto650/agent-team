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
  "department": "engineering",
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

| AgentArts outcome | Agent Team status |
|---|---|
| successful completion with evidence | `completed` |
| model or tool reports an unrecoverable problem | `failed` |
| approval or missing input required | `blocked` |
| timeout, rate limit or transport error | `failed` with retry eligibility |
| malformed response | `failed`; do not mark the task complete |

## Security

- Read the API key from the configured environment variable.
- Never put the API key in the request body, dashboard, URL, event log or error message.
- Redact authorization headers in diagnostics.
- Do not persist raw hidden reasoning.
- Store trace IDs and evidence references, not full secrets or private payloads.
- Limit request body size and response size.

## Observability

Every successful call should persist:

- `agentId`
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
- After the configured retry limit, mark the task `blocked` or `failed`.
- A blocked task requires a commander or user decision.
- The event log must record the failure type without sensitive details.
