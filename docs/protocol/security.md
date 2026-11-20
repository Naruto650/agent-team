# Security Protocol

## Defaults

- Local-only execution.
- No automatic public publishing.
- No automatic deletion of user data.
- No secrets in logs or event payloads.
- No unapproved dependency or technology changes.
- Project writes are limited to an explicit workspace.

## ProjectGuard

Every child thread must be checked for:

- Correct project ID.
- Working directory inside the project root.
- Expected parent or anchor relationship.

Repair is allowed only through the metadata update path. If repair fails, the workflow must stop.

## Dashboard

- Bind to `127.0.0.1`.
- Require a local token for API access.
- EventSource may use a local query token.
- Dashboard is read-only in Phase 0.
- Static dashboard files do not expose project data by themselves.

## Logging

- Log observable actions and decisions.
- Do not log hidden model reasoning.
- Redact keys, credentials, and sensitive paths.
- Keep evidence file references instead of embedding large outputs.
