# Security Protocol

The canonical organization and governance rules are in [the product plan v2.0](../策划案.md). This protocol covers the legacy local adapters and the AgentArts execution boundary.

## Defaults

- Legacy local adapters default to local-only execution.
- No automatic public publishing.
- No automatic deletion of user data.
- No secrets in logs or event payloads.
- No unapproved dependency or technology changes.
- Project writes are limited to an explicit workspace and write scope.
- AgentArts is the primary runtime; local runners are regression tooling only.

## Legacy local only: ProjectGuard and Phase 0

> **Legacy local only:** the child-thread, metadata-repair and Phase 0 dashboard rules in this section describe the pre-AgentArts local adapter. They do not define V7 Agent or subworkflow identity, authorization or production evidence.

Every legacy child thread must be checked for:

- Correct project ID.
- Working directory inside the project root.
- Expected parent or anchor relationship.

Repair is allowed only through the legacy metadata update path. If repair fails, the local workflow must stop. These checks are not a substitute for AgentArts platform identity or V7 Code-gate validation.

The Phase 0 dashboard remains a local read-only surface:

- Bind to `127.0.0.1`.
- Require a local token for API access.
- EventSource may use a local query token.
- Dashboard is read-only.
- Static dashboard files do not expose project data by themselves.

## AgentArts Agent and subworkflow identity boundary

Every AgentArts Agent invocation and every child subworkflow executes with a platform-bound identity context containing at least:

- `agent_id`
- `agent_level` (`commander|department|team|control`)
- `department_id` or `control_department_id`
- `parent_workflow_id`
- `workflow_id`
- `task_id`
- `read_scope`
- `write_scope`
- `allowed_targets`
- governance role and review scope, when applicable

Rules:

- A caller cannot self-assert another Agent's identity.
- A child subworkflow cannot escape its parent task scope or impersonate a sibling Agent.
- Only the Commander identity may target the user channel.
- Review Department identities may issue review decisions and stamps only for their assigned scope.
- Integration Department identities may execute merge operations only; they cannot review or approve their own integration artifact.
- A review stamp must have a reviewer identity different from the producer identity.
- Every identity transition and subworkflow delegation is recorded with the parent workflow/task reference.

## Logging

- Log observable actions and decisions.
- Do not log hidden model reasoning.
- Redact keys, credentials, authorization headers and sensitive paths.
- Keep evidence file references instead of embedding large outputs.
- Record `waiting_for_user`, `escalated`, `blocked_retry_exhausted` and `failed_transport` without collapsing them into one state.

## AgentArts

- API keys are read from environment variables or a secure secret store.
- AgentArts endpoints and agent IDs may be logged, but authorization headers may not.
- Trace IDs, runtime IDs, workflow IDs and agent IDs may be retained as evidence.
- Raw hidden reasoning and full model responses containing sensitive data must not be persisted.
- Cloud and local execution use the same identity, project isolation and write-scope rules.
- A failed AgentArts invocation, transport retry or unverified review output may not advance a review or integration gate.
- Console test runs are not production traces; do not label them as production evidence.
