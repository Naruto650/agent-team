import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const PILOT = 'docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Team-Review-Pilot-Native.jsonl';
const TEAM_ID = 'beautification.ui';
const ASSET_ID = '2d0a24d1-4ccc-4450-83f2-1a2f5ff4940a';
const VERSION = 'v20261126111954';

async function loadPilot(): Promise<Record<string, any>> {
  const lines = (await readFile(PILOT, 'utf8')).trim().split(/\r?\n/);
  expect(lines).toHaveLength(3);
  return JSON.parse(lines[0]!);
}

describe('AgentArts V7 team review pilot', () => {
  it('binds a real AgentStudio team identity and exports importable JSONL', async () => {
    const workflow = await loadPilot();
    expect(workflow.resource_name).toBe('AgentTeam-V7-Team-Review-Pilot-Native');
    expect(workflow.dsl.name).toBe('AgentTeam-V7-Team-Review-Pilot-Native');
    const prompts = workflow.dsl.nodes.map((node: any) => node.configs?.system_prompt ?? '').join('\n');
    expect(prompts).toContain(`team_id=${TEAM_ID}`);
    expect(prompts).toContain(`asset_id=${ASSET_ID}`);
    expect(prompts).toContain(`asset_version=${VERSION}`);
    expect(prompts).toContain(`review.team.${TEAM_ID}.plan`);
    expect(prompts).toContain(`review.team.${TEAM_ID}.artifact`);
  });

  it('runs plan review before execution and artifact review after execution', async () => {
    const workflow = await loadPilot();
    const ids = new Set(workflow.dsl.nodes.map((node: any) => node.id));
    expect(ids.size).toBe(workflow.dsl.nodes.length);
    for (const edge of workflow.dsl.edges) {
      expect(ids.has(edge.source)).toBe(true);
      expect(ids.has(edge.target)).toBe(true);
      expect(edge.source).not.toBe(edge.target);
    }
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan', target: 'plan_review_1', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_gate_1', target: 'plan_decision_1', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_decision_1', target: 'plan_join', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_join', target: 'execute', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'execute', target: 'artifact_review_1', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'artifact_join', target: 'success_end', exception_branch: false });
  });

  it('bounds rework and separates blocked from invalid terminal paths', async () => {
    const workflow = await loadPilot();
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_decision_1', target: 'plan_retry_1', branch: 'default', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_retry_1', target: 'plan_rework', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_rework', target: 'plan_review_2', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_decision_2', target: 'plan_blocked_2', branch: 'default', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_blocked_2', target: 'blocked_result', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'blocked_result', target: 'blocked_end', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'plan_retry_1', target: 'invalid_result', branch: 'default', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'invalid_result', target: 'invalid_end', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'artifact_decision_1', target: 'artifact_retry_1', branch: 'default', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'artifact_retry_1', target: 'artifact_rework', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'artifact_rework', target: 'artifact_review_2', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'artifact_decision_2', target: 'artifact_blocked_2', branch: 'default', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'artifact_blocked_2', target: 'blocked_result', branch: 'if', exception_branch: false });
  });

  it('issues machine-computed stamps only after independent review passes', async () => {
    const workflow = await loadPilot();
    const byId = Object.fromEntries(workflow.dsl.nodes.map((node: any) => [node.id, node]));
    for (const id of ['plan_gate_1', 'plan_gate_2', 'artifact_gate_1', 'artifact_gate_2']) {
      const node = byId[id];
      expect(node.type).toBe('Code');
      expect(node.configs.code).toContain('hashlib.sha256');
      expect(node.configs.code).toContain('reviewer_agent_id');
      expect(node.configs.code).toContain('producer_agent_id');
      expect(node.configs.code).toContain('expected_asset_version');
      expect(node.configs.code).toContain('__GATE_PASS__');
      expect(node.configs.code).toContain('__GATE_RETRY__');
      expect(node.configs.code).toContain('__GATE_BLOCKED__');
      expect(node.configs.code).toContain('__GATE_INVALID__');
    }
    for (const branchId of ['plan_decision_1', 'plan_retry_1', 'plan_decision_2', 'plan_blocked_2', 'artifact_decision_1', 'artifact_retry_1', 'artifact_decision_2', 'artifact_blocked_2']) {
      const branch = byId[branchId];
      expect(branch.type).toBe('Branch');
      const condition = branch.branches.find((entry: any) => entry.id === 'if').configs.conditions[0];
      expect(condition.left.value.content.ref_var_name).toBe('gate_token');
      expect(['__GATE_PASS__', '__GATE_RETRY__', '__GATE_BLOCKED__']).toContain(condition.right.value.content);
    }
  });

  it('keeps tests-not-run and final delivery evidence explicit', async () => {
    const workflow = await loadPilot();
    const joined = workflow.dsl.nodes.map((node: any) => JSON.stringify(node)).join('\n');
    expect(joined).toContain('execution_status');
    expect(joined).toContain('not_run');
    expect(joined).toContain('construction_record');
    expect(joined).toContain('PlanStamp');
    expect(joined).toContain('ArtifactStamp');
    expect(joined).toContain('不得伪造');
    expect(joined).not.toContain('DECISION:PASS__GATE');
  });
});
