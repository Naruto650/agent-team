# AgentArts V7 Runtime Artifact Evidence

## Status

`local-built / platform-import-unverified`

## Generated artifacts

- `docs/competition/evidence/agentarts-v7-workflows/master.json`
- `docs/competition/evidence/agentarts-v7-workflows/department.json`
- `docs/competition/evidence/agentarts-v7-workflows/team.json`
- `docs/competition/evidence/agentarts-v7-workflows/review.json`
- `docs/competition/evidence/agentarts-v7-workflows/integration.json`
- `docs/competition/evidence/agentarts-v7-workflows/manifest.json`

Rebuild command:

```powershell
node scripts/agentarts-v7/build-all-workflows.mjs
```

Validation:

```powershell
pnpm vitest run tests/agentarts-v7-topology.test.ts tests/agentarts-v7-contract.test.ts
```

## What is verified locally

- exactly three hierarchy levels;
- four fixed business departments and their 12 teams;
- Review and Integration represented as shared controls, not a fourth level;
- department and team plan/artifact review stages;
- four department integrations and project integration;
- two-stage integration review;
- all four fixed gate tokens;
- bounded retry loops and rework routes;
- commander-only user-channel nodes.

## What is not verified

- the five artifacts have not been imported into AgentArts;
- no V7 workflow version has been published;
- no V7 demo has been invoked;
- no AgentArts call chain or trace exists for these artifacts;
- MCP tool invocation from the workflow is unverified.

## Current console state

The `AgentTeam-V7-Capability-Spike` draft remains a capability probe, not the V7 runtime. Its palette inspection and Code-node configuration are recorded in `2026-11-25-agentarts-v7-spike.md`.

Do not claim a complete V7 AgentArts runtime until the five artifacts are imported/configured, a four-department demo is invoked, and the version/call-chain/trace evidence is archived.
