import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface Workflow {
  workflow: { id: string; name: string };
  hierarchy?: { levels: string[]; businessDepartments: string[]; crossCuttingDepartments: string[] };
  userChannel?: { allowedAgentId: string };
  hierarchyLevel?: string;
  nodes: Array<{ id: string; type: string; title: string; config?: Record<string, unknown> }>;
  edges: Array<{ from: string; to: string; when?: string }>;
}

const GATE_TOKENS = ['__GATE_PASS__', '__GATE_RETRY__', '__GATE_BLOCKED__', '__GATE_INVALID__'];

async function json<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as T;
}

async function text(path: string): Promise<string> {
  return readFile(join(process.cwd(), path), 'utf8');
}

async function build(): Promise<Record<'master' | 'department' | 'team' | 'review' | 'integration', Workflow>> {
  execFileSync(process.execPath, ['scripts/agentarts-v7/build-all-workflows.mjs'], {
    cwd: process.cwd(),
    stdio: 'pipe',
  });
  const root = 'docs/competition/evidence/agentarts-v7-workflows';
  return {
    master: await json<Workflow>(`${root}/master.json`),
    department: await json<Workflow>(`${root}/department.json`),
    team: await json<Workflow>(`${root}/team.json`),
    review: await json<Workflow>(`${root}/review.json`),
    integration: await json<Workflow>(`${root}/integration.json`),
  };
}

function nodeIds(workflow: Workflow): Set<string> {
  return new Set(workflow.nodes.map((node) => node.id));
}

describe('AgentArts V7 runtime topology', () => {
  it('builds five structurally valid workflow artifacts', async () => {
    const workflows = await build();
    expect(Object.keys(workflows)).toEqual(['master', 'department', 'team', 'review', 'integration']);
    for (const workflow of Object.values(workflows)) {
      const ids = nodeIds(workflow);
      expect(ids.size).toBe(workflow.nodes.length);
      for (const edge of workflow.edges) {
        expect(ids.has(edge.from)).toBe(true);
        expect(ids.has(edge.to)).toBe(true);
        expect(edge.from).not.toBe(edge.to);
      }
    }
    const manifest = await json<{ workflows: Record<string, string>; truthBoundary: string }>(
      'docs/competition/evidence/agentarts-v7-workflows/manifest.json',
    );
    expect(manifest.workflows).toEqual({
      master: 'master.json',
      department: 'department.json',
      team: 'team.json',
      review: 'review.json',
      integration: 'integration.json',
    });
    expect(manifest.truthBoundary).toContain('local-structural-artifacts-only');
  });

  it('pins exactly three hierarchy levels, four business departments and two shared controls', async () => {
    const { master } = await build();
    expect(master.hierarchy).toEqual({
      levels: ['commander', 'department', 'team'],
      businessDepartments: ['beautification', 'development', 'quality', 'maintenance'],
      crossCuttingDepartments: ['review', 'integration'],
    });
    expect(master.userChannel).toEqual({
      allowedAgentId: 'commander',
      purpose: 'commander_decision_and_acceptance_only',
    });
    const userNodes = master.nodes.filter((node) => node.type === 'user_input');
    expect(userNodes.length).toBeGreaterThanOrEqual(2);
    expect(userNodes.every((node) => node.config?.actorAgentId === 'commander')).toBe(true);
  });

  it('gives department and team responsibilities both plan and artifact review', async () => {
    const { department, team } = await build();
    for (const workflow of [department, team]) {
      const titles = workflow.nodes.map((node) => node.title);
      expect(titles.some((title) => /plan/i.test(title) && /review/i.test(title))).toBe(true);
      expect(titles.some((title) => /artifact/i.test(title) && /review/i.test(title))).toBe(true);
      expect(workflow.nodes.filter((node) => node.type === 'branch').length).toBeGreaterThanOrEqual(2);
    }
    expect(department.nodes.some((node) => node.type === 'parallel')).toBe(true);
    expect(department.nodes.some((node) => node.type === 'join')).toBe(true);
  });

  it('routes every gate through all four fixed machine tokens', async () => {
    const workflows = await build();
    for (const workflow of Object.values(workflows)) {
      const branches = workflow.nodes.filter((node) => node.type === 'branch');
      for (const branch of branches) {
        if (branch.id.includes('gate') || branch.config?.conditions) {
          expect(branch.config?.conditions).toEqual(GATE_TOKENS);
        }
      }
    }
  });

  it('ships a native AgentArts JSONL Team workflow in the exported resource format', async () => {
    const content = await text('docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Team-Native.jsonl');
    const lines = content.trim().split('\n').map((line) => JSON.parse(line) as Record<string, any>);
    expect(lines.map((line) => line.resource_type)).toEqual(['workflow', 'provider', 'model']);
    const workflow = lines[0]!;
    expect(workflow.resource_name).toBe('AgentTeam-V7-Team-Native');
    expect(workflow.dsl.name).toBe('AgentTeam-V7-Team-Native');
    expect(workflow.metadata.id).toBe(workflow.resource_id);
    expect(workflow.metadata.code).toBe('AgentTeam-V7-Team-Native');
    expect(workflow.metadata.trace_id).toBe(workflow.resource_id);
    expect(workflow.metadata.dsl_path).toContain(workflow.resource_id);
    expect(workflow.metadata.ir_path).toContain(workflow.resource_id);
    const types = new Set(workflow.dsl.nodes.map((node: any) => node.type));
    for (const type of ['Start', 'LLM', 'Branch', 'End']) expect(types.has(type)).toBe(true);
    const branchEdges = workflow.dsl.edges.filter((edge: any) => edge.branch);
    expect(new Set(branchEdges.map((edge: any) => edge.branch))).toEqual(new Set(['default', 'if']));
    expect(workflow.dsl.nodes.filter((node: any) => node.type === 'Branch').every((node: any) => !('layoutX' in node))).toBe(true);
    const end = workflow.dsl.nodes.find((node: any) => node.type === 'End');
    expect(end.inputs.map((input: any) => input.name)).toContain('final_output');
    expect(JSON.stringify(workflow.dsl)).toContain('__GATE_PASS__');
    expect(JSON.stringify(workflow.dsl)).toContain('__GATE_RETRY__');
  });

  it('ships the platform-imported V7 vertical slice with four business teams and three review gates', async () => {
    const content = await text('docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Vertical-Native.jsonl');
    const workflow = JSON.parse(content.trim().split('\n')[0]!) as Record<string, any>;
    expect(workflow.resource_name).toBe('AgentTeam-V7-Vertical-Native');
    expect(workflow.metadata.id).toBe(workflow.resource_id);
    expect(workflow.dsl.nodes).toHaveLength(18);
    expect(workflow.dsl.edges).toHaveLength(22);
    const names = new Set(workflow.dsl.nodes.map((node: any) => node.name));
    for (const name of [
      'Beautification_Team',
      'Development_Team',
      'Maintenance_Team',
      'Quality_Team',
      'Department_Integration',
      'Project_Integration',
      'Plan_Gate',
      'Department_Gate',
      'Commander_Gate',
    ]) {
      expect(names.has(name)).toBe(true);
    }
    expect(workflow.dsl.nodes.filter((node: any) => node.type === 'Branch')).toHaveLength(3);
    expect(JSON.stringify(workflow.dsl)).toContain('DECISION:PASS');
  });

  it('ships a four-department native topology with all business departments before integration', async () => {
    const content = await text('docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Four-Departments-Native.jsonl');
    const workflow = JSON.parse(content.trim().split('\n')[0]!) as Record<string, any>;
    expect(workflow.resource_name).toBe('AgentTeam-V7-Four-Departments-Native');
    expect(workflow.metadata.id).toBe(workflow.resource_id);
    const names = workflow.dsl.nodes.map((node: any) => node.name);
    for (const name of ['Beautification_Department', 'Development_Department', 'Quality_Department', 'Maintenance_Department']) {
      expect(names).toContain(name);
    }
    const departmentIds = ['node_role_design', 'node_role_frontend', 'node_role_test', 'node_role_backend'];
    for (const id of departmentIds) {
      expect(workflow.dsl.edges).toContainEqual({ source: id, target: 'node_department_integration', exception_branch: false });
    }
    expect(workflow.dsl.edges).not.toContainEqual({ source: 'node_department_integration', target: 'node_role_test', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_department_integration', target: 'node_review_1', exception_branch: false });
    const integration = workflow.dsl.nodes.find((node: any) => node.id === 'node_department_integration');
    expect(integration.inputs.map((input: any) => input.name)).toContain('test_result');
  });

  it('ships four native department workflows containing twelve team Agents', async () => {
    const manifest = await json<{ workflows: Array<{ name: string; resourceId: string; file: string; teams: string[] }> }>(
      'docs/competition/evidence/agentarts-native-import/department-natives-manifest.json',
    );
    expect(manifest.workflows).toHaveLength(4);
    const teamNames = manifest.workflows.flatMap((workflow) => workflow.teams);
    expect(teamNames).toHaveLength(12);
    expect(new Set(teamNames).size).toBe(12);
    for (const item of manifest.workflows) {
      const content = await text(`docs/competition/evidence/agentarts-native-import/${item.file}`);
      const workflow = JSON.parse(content.trim().split('\n')[0]!) as Record<string, any>;
      expect(workflow.resource_name).toBe(item.name);
      expect(workflow.resource_id).toBe(item.resourceId);
      expect(workflow.metadata.id).toBe(item.resourceId);
      expect(workflow.dsl.nodes).toHaveLength(18);
      expect(workflow.dsl.edges).toHaveLength(22);
      const names = new Set(workflow.dsl.nodes.map((node: any) => node.name));
      for (const team of item.teams) expect(names.has(team)).toBe(true);
      expect(names.has('Department_Review')).toBe(true);
      expect(names.has('Department_Integration_Review')).toBe(true);
    }
  });

  it('keeps review and integration as shared controls with two-stage integration review', async () => {
    const { review, integration } = await build();
    expect(review.hierarchyLevel).toBe('shared-control');
    expect(review.nodes.some((node) => node.type === 'agent' && node.config?.departmentId === 'review')).toBe(true);
    expect(review.nodes.some((node) => node.id === 'review_pass')).toBe(true);
    expect(integration.hierarchyLevel).toBe('shared-control');
    expect(integration.nodes.some((node) => node.title.includes('Review integration plan'))).toBe(true);
    expect(integration.nodes.some((node) => node.title.includes('Review integration artifact'))).toBe(true);
    const retry = integration.nodes.find((node) => node.id === 'integration_retry');
    expect(retry?.config?.failureClasses).toEqual([
      'merge_operation',
      'source_content',
      'source_contract',
    ]);
  });
});
