# AgentArts MCP Deployment

The state and evidence service exposes the Agent Team governance state through a stateless Streamable HTTP MCP endpoint.

## Runtime contract

**AgentArts MCP deployment requires the runtime to listen on `0.0.0.0`, use port `8000`, and serve `/mcp`.**

The service defaults match that contract:

- Bind address: `0.0.0.0`
- Port: `8000`
- MCP path: `/mcp`
- Transport: stateless Streamable HTTP
- Project root: `AGENT_TEAM_PROJECT_ROOT`
- V2 caller identity: `AGENT_TEAM_AGENT_ID`
- V2 organization JSON: `AGENT_TEAM_V2_ORGANIZATION_PATH`
- V2 governance plan JSON: `AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH`
- V2 HMAC key id/secret: `AGENT_TEAM_AUTHORITY_KEY_ID`, `AGENT_TEAM_AUTHORITY_SECRET`

The service reuses the shared `.team/workflow.json` workflow state and appends evidence to `.team/evidence.jsonl`. It does not maintain a second workflow store. Malformed request bodies are rejected by a sanitizing Express error handler that returns a generic JSON-RPC parse error and does not log the request body.

## MCP tools

| Tool | Purpose |
| --- | --- |
| `get_task_packet` | Read a task packet from the shared workflow state. |
| `submit_handoff` | Submit a handoff through `WorkflowService`. |
| `record_evidence` | Append an evidence record to `.team/evidence.jsonl`. |
| `check_write_scope` | Check changed files with the shared write-scope helper. |
| `get_gate_status` | Read team, department, final, integration, and acceptance gates. |

`submit_handoff` accepts the shared `Handoff` shape. The adapter passes only the fields owned by the workflow task handoff to `WorkflowService`.

## V7 governance data to MCP/HTTP mapping

The V2 governance tool surface is implemented and is enabled when the server is constructed with a `V2StateMcpService`. The caller identity is server configuration, not a tool argument: an Agent cannot claim another `agentId` by writing it into JSON.

| Governance data | V7 MCP tool | Status |
|---|---|---|
| Construction plan | `submit_construction_plan` | Implemented; producer identity and immutable store |
| Construction record | `submit_construction_record` | Implemented; producer identity and immutable store |
| Artifact | `submit_artifact` | Implemented; producer identity, JSON content and content hash |
| Plan/artifact/integration review | `record_review` | Implemented; PASS requires the matching signed stamp |
| Stamp validation and lifecycle | `validate_stamp` | Implemented; recomputes the loaded evidence chain |
| Department/project integration | `record_integration` | Implemented; integrator identity and immutable store |
| Peer Hub publish/read/resolve | `publish_peer_message`, `read_peer_thread`, `resolve_peer_thread` | Implemented; participant/commander visibility |
| Escalation | `submit_escalation` | Implemented; source identity and hierarchy validation |
| Commander-only user decision | `request_user_decision`, `record_user_decision` | Implemented; commander identity enforced server-side |
| Blocked adjudication | `adjudicate_blocked` | Implemented; signed state token and gate receipt required |
| Evidence append | `record_evidence` | Existing V1 evidence append |
| Write-scope check | `check_write_scope` | Existing helper |

Rules:

- A V7 claim requires a real AgentArts invocation against a deployed MCP endpoint; local tests prove repository behavior only.
- `submit_handoff` is not a construction record, artifact, review, stamp or integration.
- A textual review result is not a PASS stamp.
- The runtime identity is configured by `AGENT_TEAM_AGENT_ID`; tools never accept a caller-supplied actor ID.

## Local run

Node.js 22 or newer and pnpm 11 are required.

```powershell
$env:AGENT_TEAM_PROJECT_ROOT = 'C:\path\to\project'
pnpm install
pnpm --filter @agent-team/state-mcp build
pnpm --filter @agent-team/state-mcp start
```

The endpoint is then available at:

```text
http://localhost:8000/mcp
```

To use a different project state location for one run:

```powershell
$env:AGENT_TEAM_PROJECT_ROOT = 'C:\path\to\another-project'
pnpm --filter @agent-team/state-mcp start
```

## ARM64 container

The Dockerfile targets Linux ARM64 with Node.js 22. Build from the repository root so the root `.dockerignore` applies:

```powershell
docker buildx build `
  --platform linux/arm64 `
  -f packages/state-mcp/Dockerfile `
  -t agent-team-state-mcp:arm64 .
```

The `.dockerignore` excludes `.git`, `.team`, `.env*`, `node_modules`, build outputs, and local agent state from the Docker build context.

Mount only the writable `.team` state directory. Do not mount the entire checkout as `/project`.

```powershell
docker run --rm `
  -p 8000:8000 `
  -e AGENT_TEAM_PROJECT_ROOT=/project `
  -v "${PWD}/.team:/project/.team" `
  agent-team-state-mcp:arm64
```

In a Linux environment, use `-v "$(pwd)/.team:/project/.team"` instead. Create the host `.team` directory first if it does not already exist.

### Unverified deployment limitation

Docker is unavailable on the current development host. The ARM64 image build and container runtime smoke test have **not** been executed or verified. The Dockerfile and package-context install/build/deploy flow have been reviewed, but release verification must run `docker buildx build --platform linux/arm64` and exercise `/mcp` from the resulting container before claiming container support is validated.

## AgentArts configuration

Create an MCP tool in AgentArts with these transport settings:

- Type: Streamable HTTP
- URL: `http://<runtime-host>:8000/mcp`
- Session mode: stateless
- Project root environment variable: `AGENT_TEAM_PROJECT_ROOT`

Do not append a second path segment. The endpoint path is exactly `/mcp`.

## Verification

Initialize the MCP session with a standard JSON-RPC request:

```powershell
$body = @{
  jsonrpc = '2.0'
  id = 1
  method = 'initialize'
  params = @{
    protocolVersion = '2025-11-25'
    capabilities = @{}
    clientInfo = @{ name = 'agentarts-check'; version = '0.1.0' }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
  -Method Post `
  -Uri 'http://localhost:8000/mcp' `
  -ContentType 'application/json' `
  -Headers @{ Accept = 'application/json, text/event-stream' } `
  -Body $body
```

A healthy response includes the server name `agent-team-state-evidence` and the MCP capabilities. Malformed JSON receives a generic `400` JSON-RPC parse error and must not appear in process logs.

## Security and operations

- Do not log request bodies, tokens, file contents, or secrets. The service logs only startup or startup-failure messages.
- Expose this service only behind the platform's authenticated ingress or a restricted private network.
- Use TLS at the AgentArts ingress boundary when the runtime is reachable beyond a trusted network.
- Back up the project `.team` directory if workflow history and evidence are required for audit.
- The evidence log is append-only by convention and service API; operational maintenance should preserve it as an audit trail.
