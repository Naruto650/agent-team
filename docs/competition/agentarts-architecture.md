# Agent Team AgentArts Architecture v2

## 1. Decision

The final competition architecture is:

```text
Mission Control (optional, read-only)
            ↑ evidence / status
Agent Team governance and evidence layer
            ↑ structured contracts / records
AgentArts task workflows + reusable subworkflows
            ↑ traces
AgentOps
```

AgentArts is the runtime and orchestration platform. Agent Team is the organization, responsibility, review, integration and evidence model.

The current product definition is [the product plan v2.0](../策划案.md). This document only explains its AgentArts implementation architecture.

## 2. Organization mapped to AgentArts

```text
Commander
├─ Beautification Department
│  ├─ UI Team
│  ├─ UX Team
│  └─ Visual Team
├─ Development Department
│  ├─ Frontend Team
│  ├─ Backend Team
│  └─ Database Team
├─ Quality Department
│  ├─ Test Team
│  ├─ Optimization Team
│  └─ Security Team
├─ Maintenance Department
│  ├─ Deployment Team
│  ├─ Operations Team
│  └─ Iteration Team
├─ Review Department (horizontal)
└─ Integration Department (horizontal)
```

There are only three hierarchy levels. Review and Integration are shared department-level capabilities, not a fourth level.

## 3. AgentArts building blocks

| Concern | AgentArts implementation |
|---|---|
| Commander, departments and teams | LLM/Agent nodes |
| Deterministic governance | Code nodes in Python |
| PASS/FAIL routing | Branch nodes |
| Bounded rework | Loop nodes plus workflow variables |
| Parallel dispatch | Multiple outgoing edges from one node |
| Reusable department/team flow | Reusable subworkflows |
| Plan/record/evidence storage | MCP or HTTP tools |
| Peer communication | Shared Peer Hub through MCP/HTTP |
| Runtime evidence | AgentOps traces, node duration and final output |

## 4. Workflow decomposition

### 4.1 Master workflow

```text
AgentTeam-Master
→ Commander planning subworkflow
→ Commander plan review
→ User approval
→ Dispatch active business departments in parallel
→ Project integration
→ Final review
→ User acceptance
→ End
```

### 4.2 Department subworkflow

```text
Department planning agent
→ Department plan review
→ Dispatch active teams in parallel
→ Collect stamped team artifacts
→ Integration Department performs department integration
→ Department integration review
→ Return stamped department artifact
```

### 4.3 Team task subworkflow

```text
Team agent creates construction plan
→ Plan Code validation
→ Review Department reviews plan
→ FAIL: return to the same team agent
→ PASS: issue plan stamp
→ Team agent executes
→ Team agent creates construction record and artifact
→ Artifact Code validation
→ Review Department reviews artifact
→ FAIL: return to the same team agent
→ PASS: issue artifact stamp
→ Return stamped artifact
```

### 4.4 Review subworkflow

```text
Input:
  artifact + plan + record + acceptance + evidence + attempt

Process:
  LLM semantic review
  Code-node structural and hash validation

Output:
  DECISION
  ReviewStamp or FAIL record
  rework_owner
  rework_instruction
```

### 4.5 Integration subworkflow

```text
Input:
  stamped artifacts + contracts + scope

Code gate:
  every input has a valid PASS stamp
  every stamp matches the artifact hash
  no input is blocked

Then:
  LLM performs semantic merge
  Integration Department returns an integration artifact
  the integration artifact is reviewed at the corresponding level
```

## 5. User channel

Only the Commander node can expose or consume a user channel.

- Departments and teams emit structured `escalation_json`.
- Peer communication uses the Peer Hub, never the user channel.
- If the platform lacks a native mid-run human interaction node, the Commander emits `WAITING_FOR_USER` and the outer control plane pauses/resumes the run.
- Non-commander Code gate must reject `target=user`.

## 6. Same-level collaboration

Same-level agents use a shared Peer Hub rather than arbitrary free chat.

```text
PeerMessage
  communication_id
  workflow_id
  participants
  level
  topic
  messages
  contract_changes
  parent_departments
  status
```

Rules:

- Peers may exchange questions, contracts, designs and technical knowledge.
- Peers cannot approve artifacts, change scope, alter acceptance or issue integration.
- Contract changes must be versioned and visible to both parent departments.
- Unresolved threads escalate upward after a bounded number of rounds.

## 7. PASS stamp

Every artifact is wrapped with metadata:

```json
{
  "artifact_id": "T-FE-001-A1",
  "content_hash": "sha256:...",
  "producer_agent_id": "development.frontend",
  "attempt": 1,
  "plan_ref": "...",
  "record_ref": "..."
}
```

A valid PASS stamp binds:

- artifact id;
- artifact hash;
- review id;
- reviewer agent;
- attempt;
- plan and record references;
- all criteria passed.

Code nodes reject stale, modified, missing or mismatched stamps.

## 8. Rework

```text
Review FAIL
→ same responsible Agent
→ attempt + 1
→ reproduce plan/artifact as required
→ review again
```

When `nextAttempt > retryBudget`:

```text
status = blocked
→ Commander adjudication
→ resume | reduce scope | re-plan | terminate
```

The Commander cannot convert blocked to PASS without a recorded decision.

## 9. Durable evidence

MCP/HTTP storage:

```text
.team/
  plans/
  records/
  artifacts/
  reviews/
  stamps/
  integrations/
  communications/
  events.jsonl
```

Mission Control reads these records and AgentArts trace metadata. It never issues PASS or edits artifacts.

## 10. Current implementation boundary

- `v20261124234841` is the preserved stable 12-node baseline.
- `v20261125030544` is a flat parallel prototype and is not the target organization.
- V7 has not yet been implemented in AgentArts.
- Console test runs must not be described as production traces.
- Production deployment and trace evidence remain future work.
