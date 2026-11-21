# ZCode Runner Integration Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a first-class ZCode CLI runner to Agent Team.

**Architecture:** Add `packages/zcode-adapter` implementing `AgentRunner` by spawning ZCode's `zcode.cjs -p --json` CLI with `ELECTRON_RUN_AS_NODE=1`. Parse the JSON result, return the final response and session metadata. Add `--runner zcode` to the CLI and document prerequisites.

**Tech Stack:** TypeScript, Node 24, Vitest, ZCode CLI.

**Spec:** `docs/策划案.md`

### Task 1: ZCode adapter

- Create package, runner, fake-exec tests.
- Test JSON extraction with preamble.
- Test non-zero exit.
- Commit.

### Task 2: CLI integration and docs

- Add `--runner zcode`.
- Add package dependency and aliases.
- Update plugin skill and README.
- Run full tests/typecheck.

### Task 3: Real ZCode acceptance

- Run a real ZCode task in a temp directory.
- Verify file creation and workflow completion.
- Merge to main.

