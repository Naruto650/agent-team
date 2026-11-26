import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = 'docs/competition/evidence/agentarts-native-import';

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as T;
}

async function readWorkflow(path: string): Promise<any> {
  const [workflow, provider, model] = (await readFile(join(process.cwd(), path), 'utf8'))
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  return { workflow, provider, model };
}

interface BoundedManifest {
  workflows: Array<{
    id: string;
    name: string;
    resourceId: string;
    file: string;
    teams: string[];
    versionName: string;
    versionId: string;
    executionMode: string;
  }>;
}

describe('AgentArts V7 bounded department workflows', () => {
  it('serializes the three teams inside each department while preserving four department parallelism', async () => {
    const manifest = await readJson<BoundedManifest>(`${root}/bounded-department-natives-manifest.json`);
    expect(manifest.workflows).toHaveLength(4);
    expect(new Set(manifest.workflows.map((entry) => entry.id)).size).toBe(4);

    for (const entry of manifest.workflows) {
      expect(entry.executionMode).toBe('department-parallel-team-serial');
      expect(entry.versionName).toMatch(/^v2026/);
      expect(entry.versionId).toMatch(/^\d+$/);
      const { workflow, model } = await readWorkflow(`${root}/${entry.file}`);
      expect(workflow.resource_id).toBe(entry.resourceId);
      expect(workflow.resource_name).toBe(entry.name);
      expect(workflow.dsl.id).toBe(entry.resourceId);
      expect(workflow.metadata.id).toBe(entry.resourceId);
      expect(workflow.metadata.trace_id).toBe(entry.resourceId);
      expect(model.parents).toEqual([entry.resourceId]);

      const nodes = new Map(workflow.dsl.nodes.map((node: any) => [node.id, node]));
      for (const team of entry.teams) expect([...nodes.values()].some((node: any) => node.name === team)).toBe(true);

      const laneEdges = workflow.dsl.edges.filter((edge: any) => (
        ['node_llm', 'node_role_design', 'node_role_frontend', 'node_role_backend'].includes(edge.source)
        && ['node_role_design', 'node_role_frontend', 'node_role_backend', 'node_department_integration'].includes(edge.target)
      ));
      expect(laneEdges).toEqual(expect.arrayContaining([
        { source: 'node_llm', target: 'node_role_design', exception_branch: false },
        { source: 'node_role_design', target: 'node_role_frontend', exception_branch: false },
        { source: 'node_role_frontend', target: 'node_role_backend', exception_branch: false },
        { source: 'node_role_backend', target: 'node_department_integration', exception_branch: false },
      ]));
      expect(laneEdges).not.toContainEqual({ source: 'node_llm', target: 'node_role_frontend', exception_branch: false });
      expect(laneEdges).not.toContainEqual({ source: 'node_llm', target: 'node_role_backend', exception_branch: false });

      const frontend = nodes.get('node_role_frontend') as any;
      const backend = nodes.get('node_role_backend') as any;
      expect(frontend.inputs.find((input: any) => input.name === 'previous_team_result')?.value.content.ref_node_id).toBe('node_role_design');
      expect(backend.inputs.find((input: any) => input.name === 'previous_team_result')?.value.content.ref_node_id).toBe('node_role_frontend');
      expect(frontend.configs.template_content).toContain('{{previous_team_result}}');
      expect(backend.configs.template_content).toContain('{{previous_team_result}}');
    }
  });

  it('binds the bounded master to the submitted department versions', async () => {
    const manifest = await readJson<BoundedManifest>(`${root}/bounded-department-natives-manifest.json`);
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Bounded-Native.jsonl`);
    expect(workflow.resource_name).toBe('AgentTeam-V7-Master-Bounded-Native');
    const childNodes = workflow.dsl.nodes.filter((node: any) => node.type === 'Workflow');
    expect(childNodes).toHaveLength(4);
    for (const entry of manifest.workflows) {
      const node = childNodes.find((candidate: any) => candidate.configs.id === entry.resourceId);
      expect(node).toBeTruthy();
      expect(node.configs.version_name).toBe(entry.versionName);
      expect(node.configs.version_id).toBe(entry.versionId);
      expect(node.outputs).toEqual([expect.objectContaining({ name: 'response_content' })]);
    }
    const integration = workflow.dsl.nodes.find((node: any) => node.id === 'node_department_integration');
    expect(integration.inputs.map((input: any) => input.name)).toEqual([
      'beautification_result',
      'development_result',
      'quality_result',
      'maintenance_result',
    ]);
  });
});
describe('AgentArts V7 fast department workflows', () => {
  it('disables reasoning and caps output while retaining serial team lanes', async () => {
    const manifest = await readJson<BoundedManifest>(`${root}/fast-department-natives-manifest.json`);
    expect(manifest.workflows).toHaveLength(4);
    for (const entry of manifest.workflows) {
      expect(entry.executionMode).toBe('department-parallel-team-serial-fast');
      const { workflow } = await readWorkflow(`${root}/${entry.file}`);
      const llms = workflow.dsl.nodes.filter((node: any) => node.type === 'LLM');
      expect(llms.length).toBeGreaterThan(0);
      for (const node of llms) {
        expect(node.configs.enable_thinking).toBe(false);
        expect(node.configs.max_tokens).toBeLessThanOrEqual(900);
        expect(node.configs.system_prompt).toContain('关闭推理过程');
      }
      expect(workflow.dsl.edges).toContainEqual({ source: 'node_role_design', target: 'node_role_frontend', exception_branch: false });
      expect(workflow.dsl.edges).toContainEqual({ source: 'node_role_frontend', target: 'node_role_backend', exception_branch: false });
    }
  });

  it('binds the fast master to the submitted fast department versions', async () => {
    const manifest = await readJson<BoundedManifest>(`${root}/fast-department-natives-manifest.json`);
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Fast-Native.jsonl`);
    expect(workflow.resource_name).toBe('AgentTeam-V7-Master-Fast-Native');
    const childNodes = workflow.dsl.nodes.filter((node: any) => node.type === 'Workflow');
    expect(childNodes).toHaveLength(4);
    for (const entry of manifest.workflows) {
      const node = childNodes.find((candidate: any) => candidate.configs.id === entry.resourceId);
      expect(node).toBeTruthy();
      expect(node.configs.version_name).toBe(entry.versionName);
      expect(node.configs.version_id).toBe(entry.versionId);
    }
  });
});
describe('AgentArts V7 final master review order', () => {
  it('reviews project integration before commander final acceptance and end', async () => {
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Final-Native.jsonl`);
    expect(workflow.resource_name).toBe('AgentTeam-V7-Master-Final-Native');
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_department_integration', target: 'node_review_1', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_1', target: 'node_project_integration', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_project_integration', target: 'node_review_2', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_review_2', target: 'node_judge_2', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_2', target: 'node_review_3', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_3', target: 'node_end', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).not.toContainEqual({ source: 'node_project_integration', target: 'node_end', exception_branch: false });
    const project = workflow.dsl.nodes.find((node: any) => node.id === 'node_project_integration');
    expect(project.inputs.map((input: any) => input.name)).toEqual(['requirements_json', 'development_result', 'test_result', 'task_packet_json']);
    const review2 = workflow.dsl.nodes.find((node: any) => node.id === 'node_review_2');
    expect(review2.inputs.find((input: any) => input.name === 'project_integration_result')?.value.content.ref_node_id).toBe('node_project_integration');
    const review3 = workflow.dsl.nodes.find((node: any) => node.id === 'node_review_3');
    expect(review3.inputs.find((input: any) => input.name === 'project_integration_result')?.value.content.ref_node_id).toBe('node_project_integration');
  });
});
describe('AgentArts V7 bounded-review master', () => {
  it('terminates every failed rework path in an explicit blocked end instead of looping', async () => {
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Bounded-Review-Native.jsonl`);
    expect(workflow.resource_name).toBe('AgentTeam-V7-Master-Bounded-Review-Native');
    expect(workflow.dsl.nodes.filter((node: any) => node.type === 'Workflow')).toHaveLength(4);
    expect(workflow.dsl.nodes.filter((node: any) => node.type === 'Code')).toHaveLength(3);
    expect(workflow.dsl.nodes.filter((node: any) => node.type === 'End')).toHaveLength(4);
    for (const [rework, code, end] of [
      ['node_rework_1', 'node_blocked_department', 'node_blocked_department_end'],
      ['node_rework_2', 'node_blocked_project', 'node_blocked_project_end'],
      ['node_rework_3', 'node_blocked_commander', 'node_blocked_commander_end'],
    ]) {
      expect(workflow.dsl.edges).toContainEqual({ source: rework, target: code, exception_branch: false });
      expect(workflow.dsl.edges).toContainEqual({ source: code, target: end, exception_branch: false });
    }
    expect(workflow.dsl.edges).not.toContainEqual({ source: 'node_rework_1', target: 'node_review_1', exception_branch: false });
    expect(workflow.dsl.edges).not.toContainEqual({ source: 'node_rework_2', target: 'node_project_integration', exception_branch: false });
    expect(workflow.dsl.edges).not.toContainEqual({ source: 'node_rework_3', target: 'node_project_integration', exception_branch: false });
  });
});
describe('AgentArts V7 structured quality contract', () => {
  it('forces the Quality child final output into the review JSON contract', async () => {
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Quality-Department-Structured.jsonl`);
    const integration = workflow.dsl.nodes.find((node: any) => node.id === 'node_project_integration');
    expect(integration.configs.system_prompt).toContain('"role": "test"');
    expect(integration.configs.system_prompt).toContain('"execution_status": "not_run|completed|failed"');
    expect(integration.configs.system_prompt).toContain('不得声称测试已通过');
    expect(integration.configs.enable_thinking).toBe(false);
  });

  it('binds the structured Quality version into the bounded-review master', async () => {
    const quality = await readJson<{ resourceId: string; versionName: string; versionId: string }>(
      `${root}/quality-structured-version.json`,
    );
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Bounded-Review-FastReviews-Native.jsonl`);
    const node = workflow.dsl.nodes.find((candidate: any) => candidate.type === 'Workflow' && candidate.configs.id === quality.resourceId);
    expect(node).toBeTruthy();
    expect(node.configs.version_name).toBe(quality.versionName);
    expect(node.configs.version_id).toBe(quality.versionId);
  });
});
describe('AgentArts V7 hardened master', () => {
  it('keeps the successful project and Commander review path machine-verifiable', async () => {
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Review-Hardened-Native.jsonl`);
    expect(workflow.resource_name).toBe('AgentTeam-V7-Master-Review-Hardened-Native');
    expect(workflow.dsl.nodes.filter((node: any) => node.type === 'Workflow')).toHaveLength(4);
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_review_1', target: 'node_judge_1', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_1', target: 'node_project_integration', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_project_integration', target: 'node_review_2', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_review_2', target: 'node_judge_2', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_2', target: 'node_review_3', branch: 'if', exception_branch: false });
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_3', target: 'node_end', branch: 'if', exception_branch: false });
    const project = workflow.dsl.nodes.find((node: any) => node.id === 'node_project_integration');
    expect(project.configs.enable_thinking).toBe(true);
    expect(project.configs.system_prompt).toContain('canonical_contracts');
    expect(project.configs.system_prompt).toContain('execution_status');
  });
});
describe('AgentArts V7 hardened master output contract', () => {
  it('requires canonical evidence and execution disclosure through final review', async () => {
    const { workflow } = await readWorkflow(`${root}/AgentTeam-V7-Master-Review-Hardened-Native.jsonl`);
    expect(workflow.resource_name).toBe('AgentTeam-V7-Master-Review-Hardened-Native');
    const project = workflow.dsl.nodes.find((node: any) => node.id === 'node_project_integration');
    expect(project.configs.system_prompt).toContain('canonical_contracts');
    expect(project.configs.system_prompt).toContain('execution_status');
    expect(project.configs.system_prompt).toContain('not_run');
    const finalReview = workflow.dsl.nodes.find((node: any) => node.id === 'node_review_3');
    expect(finalReview.configs.system_prompt).toContain('DECISION:PASS');
    expect(workflow.dsl.edges).toContainEqual({ source: 'node_judge_3', target: 'node_end', branch: 'if', exception_branch: false });
  });
});
