# Agent Team V7 Governance Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the local V7 governance contracts and deterministic gates that the AgentArts V7 workflows will use.

**Architecture:** Add a versioned V2 domain layer without breaking the V1 baseline. The V2 layer models the fixed three-level organization, four business departments, two cross-cutting departments, per-agent plan/artifact review, two-stage integration, hashed stamps, peer communication and commander-only user decisions.

**Tech Stack:** TypeScript, Zod, Node.js crypto, Vitest, existing JSON store and workflow service patterns.

**Spec:** `docs/策划案.md` v2.0 and `docs/competition/agentarts-architecture.md` v2.

## Global Constraints

- Only three levels: commander → department → team.
- Business departments: beautification, development, quality, maintenance.
- Cross-cutting departments: review, integration.
- Only the commander may target the user.
- Same-level agents may communicate through PeerHub but cannot approve, change scope or issue stamps.
- Every production-responsibility agent requires plan review and artifact review.
- Review and Integration Departments do not recursively review themselves.
- Four department integrations plus one project integration, each followed by Review Department review.
- A review FAIL returns to the responsible production agent.
- `blocked` means retry budget exhausted only.
- `waiting_for_user`, `escalated` and `failed_transport` are separate states.
- PASS stamps bind canonical hashes and are invalidated by content changes.
- Plans and records are mandatory before artifact review.
- V1 behavior remains readable as legacy; V2 must not silently fall back to V1 gates.

---

### Task 1: Shared V2 Organization and Agent Registry

**Files:**
- Create: `packages/shared/src/v2/organization.ts`
- Create: `packages/shared/src/v2/index.ts`
- Modify: `packages/shared/src/index.ts`
- Test: `packages/shared/test/v2-organization.test.ts`

**Interfaces:**
- Produces: `BusinessDepartmentIdSchema`, `CrosscutDepartmentIdSchema`, `TeamIdSchema`, `AgentIdentitySchema`, `OrganizationV2Schema`, `AgentRegistryV2Schema`.
- Produces helper types: `BusinessDepartmentId`, `TeamId`, `AgentIdentity`, `OrganizationV2`.

- [ ] **Step 1: Write failing tests** for fixed six departments, 12 teams, unknown-agent rejection, cross-cutting production rejection and duplicate agent IDs.
- [ ] **Step 2: Run** `pnpm vitest run packages/shared/test/v2-organization.test.ts` and verify missing export failure.
- [ ] **Step 3: Implement schemas and fixed catalogs** using Zod literals and `superRefine`.
- [ ] **Step 4: Re-run the focused test** and verify PASS.
- [ ] **Step 5: Commit** `feat: add V2 organization contracts`.

### Task 2: Shared V2 Plan, Record, Artifact and Stamp Contracts

**Files:**
- Create: `packages/shared/src/v2/artifacts.ts`
- Modify: `packages/shared/src/v2/index.ts`
- Test: `packages/shared/test/v2-artifacts.test.ts`

**Interfaces:**
- Produces: `ConstructionPlanSchema`, `ConstructionRecordSchema`, `ArtifactSchema`, `PlanStampSchema`, `ArtifactStampSchema`, `IntegrationStampSchema`, `ReviewDecisionV2Schema`, `IntegrationRecordV2Schema`.
- Stamp schemas include `targetHash`, `planHash?`, `recordHash?`, `criteriaHash`, `status`, `revokedAt?`, `invalidatedReason?`.

- [ ] **Step 1: Write tests** for plan-before-record semantics, required plan/record fields, valid PASS stamp, FAIL requiring rework owner, and stamp revocation fields.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement schemas** with camelCase fields and V2 discriminated unions for plan/artifact/integration targets.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: add V2 artifact and stamp contracts`.

### Task 3: Shared V2 Communication and Commander Decisions

**Files:**
- Create: `packages/shared/src/v2/communication.ts`
- Modify: `packages/shared/src/v2/index.ts`
- Test: `packages/shared/test/v2-communication.test.ts`

**Interfaces:**
- Produces: `PeerMessageSchema`, `PeerCommunicationRecordSchema`, `EscalationSchema`, `DecisionRequestSchema`, `DecisionRecordSchema`, `CommanderAdjudicationSchema`, `CommunicationTargetSchema`.

- [ ] **Step 1: Write tests** for same-level peer validation, escalation source levels, commander-only decision request and blocked adjudication fields.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement schemas**.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: add V2 communication contracts`.

### Task 4: Canonical Hash and Stamp Verification

**Files:**
- Create: `packages/core/src/governance/canonical-json.ts`
- Create: `packages/core/src/governance/stamps.ts`
- Test: `packages/core/test/governance-stamps.test.ts`

**Interfaces:**
- Produces: `canonicalJson(value): string`, `sha256Hex(value): string`.
- Produces: `verifyPlanStamp(plan, stamp): StampVerification`, `verifyArtifactStamp(artifact, plan, record, stamp): StampVerification`, `verifyIntegrationInputs(inputs): StampVerification`.
- `StampVerification` is `{ valid: boolean; code: string; reason: string }`.

- [ ] **Step 1: Write failing tests** for key-order-stable hashing, modified artifact invalidation, plan-hash mismatch, record-hash mismatch, revoked stamp and missing producer/plan/record evidence.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement canonicalization and verification**.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: add hashed V2 stamp verification`.

### Task 5: Communication and User-Channel Policy

**Files:**
- Create: `packages/core/src/governance/communication-policy.ts`
- Test: `packages/core/test/communication-policy.test.ts`

**Interfaces:**
- Produces: `assertCommunicationAllowed(org, senderId, target, purpose): void`.
- Target supports `user`, commander/department/team agent IDs, and PeerHub topic IDs.
- Produces: `assertCommanderDecisionRequest(org, request): void`.

- [ ] **Step 1: Write tests** for non-commander-to-user rejection, commander-to-user approval, same-level peer acceptance, cross-level peer rejection, scope-change rejection and reviewer/integrator producer rejection.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement policy functions** against `OrganizationV2`.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: enforce V2 communication policy`.

### Task 6: V2 Plan Validator and Stamp-Graph Gate

**Files:**
- Create: `packages/core/src/workflow/v2/plan-validator.ts`
- Create: `packages/core/src/workflow/v2/gates.ts`
- Test: `packages/core/test/v2-plan-validator.test.ts`
- Test: `packages/core/test/v2-gates.test.ts`

**Interfaces:**
- Produces: `validateV2Plan(plan): ValidationResult`.
- Produces: `evaluateV2Gate(snapshot): { canAdvance: boolean; reasons: string[]; missing: string[] }`.
- Snapshot includes organization, plans, records, artifacts, stamps, reviews and integrations.

- [ ] **Step 1: Write failing tests** for missing fixed department, inactive department with tasks, cross-cutting production, missing plan stamp, missing artifact stamp, missing department integration review and missing project integration review.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement validators and gate evaluator**.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: add V2 plan and stamp gates`.

### Task 7: V2 Task State Machine and Blocked Adjudication

**Files:**
- Create: `packages/core/src/workflow/v2/state-machine.ts`
- Test: `packages/core/test/v2-state-machine.test.ts`

**Interfaces:**
- Produces: `TaskStateV2` and `transitionTaskV2(task, event): TaskTransitionResult`.
- Produces: `applyReviewResultV2(task, review, retryBudget): TaskTransitionResult`.
- Produces: `adjudicateBlockedV2(task, adjudication): TaskTransitionResult`.

- [ ] **Step 1: Write tests** for plan FAIL returning to plan review, artifact FAIL returning to execution, retry increment, `nextAttempt > retryBudget → blocked`, blocked → commander_review, and waiting_for_user not becoming blocked.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement state transitions**.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: add V2 task state machine`.

### Task 8: V2 Persistence and PeerHub

**Files:**
- Create: `packages/core/src/store/v2-store.ts`
- Create: `packages/core/src/communication/peer-hub.ts`
- Test: `packages/core/test/v2-store.test.ts`
- Test: `packages/core/test/peer-hub.test.ts`

**Interfaces:**
- Produces `V2Store` methods: `writePlan`, `writeRecord`, `writeArtifact`, `writeReview`, `issueStamp`, `revokeStamp`, `writeIntegration`, `writePeerMessage`, `readPeerThread`.
- Produces `PeerHub.publish/read/resolve/escalate`.

- [ ] **Step 1: Write tests** for atomic writes, content-addressed artifact immutability, path traversal rejection and peer thread resolution.
- [ ] **Step 2: Run focused tests** and verify failure.
- [ ] **Step 3: Implement store and PeerHub**.
- [ ] **Step 4: Run focused tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: add V2 evidence store and PeerHub`.

### Task 9: MCP V2 Tools

**Files:**
- Modify: `packages/state-mcp/src/server.ts`
- Modify: `packages/state-mcp/src/service.ts`
- Test: `packages/state-mcp/test/v2-tools.test.ts`

**Interfaces:**
- Add tools: `submit_construction_plan`, `submit_construction_record`, `submit_artifact`, `validate_stamp`, `record_review`, `record_integration`, `publish_peer_message`, `read_peer_thread`, `resolve_peer_thread`, `submit_escalation`, `request_user_decision`, `record_user_decision`, `adjudicate_blocked`.

- [ ] **Step 1: Write failing registry and policy tests**.
- [ ] **Step 2: Implement service methods** using V2 store and policy.
- [ ] **Step 3: Add identity checks** so callers cannot self-assert a different agent ID.
- [ ] **Step 4: Run MCP tests** and verify PASS.
- [ ] **Step 5: Commit** `feat: expose V2 MCP governance tools`.

### Task 10: CLI V2 Verification Commands

**Files:**
- Modify: `packages/cli/src/commands.ts`
- Test: `packages/cli/test/v2-commands.test.ts`

**Interfaces:**
- Add commands: `plan-v2 submit`, `record-v2 submit`, `artifact-v2 submit`, `stamp verify`, `peer publish`, `peer resolve`, `decision request`, `decision record`, `adjudicate blocked`.
- `verify` fails with machine-readable reasons when any V2 stamp or integration review is invalid.

- [ ] **Step 1: Write failing CLI tests**.
- [ ] **Step 2: Implement commands**.
- [ ] **Step 3: Run focused tests** and verify PASS.
- [ ] **Step 4: Commit** `feat: add V2 CLI governance commands`.

### Task 11: AgentArts V7 Contract and Capability Spike

**Files:**
- Create: `docs/competition/agentarts-v7-contract.md`
- Create: `scripts/agentarts-v7/build-spike.mjs`
- Create: `docs/competition/evidence/2026-11-25-agentarts-v7-spike.md`
- Test: `tests/agentarts-v7-contract.test.ts`

**Interfaces:**
- Contract defines gate tokens: `__GATE_PASS__`, `__GATE_RETRY__`, `__GATE_BLOCKED__`, `__GATE_INVALID__`.
- Spike verifies Code node, Loop, Variable, Subworkflow, MCP availability in AgentArts and exports the resulting DSL.

- [ ] **Step 1: Write the V7 contract test**.
- [ ] **Step 2: Create the spike workflow**.
- [ ] **Step 3: Run the spike in AgentArts console** and archive evidence.
- [ ] **Step 4: Commit** `feat: define AgentArts V7 contract and spike`.

### Task 12: Complete AgentArts V7 Runtime

**Files:**
- Create: `scripts/agentarts-v7/build-master-workflow.mjs`
- Create: `scripts/agentarts-v7/build-department-workflow.mjs`
- Create: `scripts/agentarts-v7/build-team-workflow.mjs`
- Create: `scripts/agentarts-v7/build-review-workflow.mjs`
- Create: `scripts/agentarts-v7/build-integration-workflow.mjs`
- Test: `tests/agentarts-v7-topology.test.ts`

- [ ] **Step 1: Build the five workflow artifacts**.
- [ ] **Step 2: Validate node/edge/ref schemas locally**.
- [ ] **Step 3: Import and run a four-department V7 demo**.
- [ ] **Step 4: Archive version, call chain, final output and DSL**.
- [ ] **Step 5: Commit** `feat: deliver AgentArts V7 runtime`.

---

## Verification

- `pnpm test`
- `pnpm typecheck`
- `pnpm build`
- `pnpm demo:competition`
- `git diff --check`
- all tracked Markdown local links resolve
- AgentArts V7 control-console run succeeds unless blocked by a platform capability; if blocked, record the exact capability and stop without claiming completion.
