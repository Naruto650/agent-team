import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

interface DepartmentVersion {
  id: string;
  resourceId: string;
  name: string;
  versionName: string;
  versionId: string;
  description: string;
}

interface ChildWorkflowNode {
  id: string;
  name: string;
  type: string;
  inputs: Array<{ name: string; value: Record<string, any> }>;
  outputs: Array<{ name: string }>;
  configs: Record<string, any>;
}

const outputName = 'AgentTeam-V7-Master-Subworkflows-Native';
const oldResourceId = 'fcbbb8ab-0ba9-45e7-9614-d729d38e681e';
const departmentNodes = {
  beautification: 'node_role_design',
  development: 'node_role_frontend',
  quality: 'node_role_test',
  maintenance: 'node_role_backend',
} as const;

const departments: DepartmentVersion[] = [
  {
    id: 'beautification',
    resourceId: '5a7c4ed0-c7bb-4bb7-98fb-c91d2b086cd1',
    name: 'AgentTeam-V7-Beautification-Department-Native',
    versionName: 'v20261126000101',
    versionId: '1900000000001',
    description: 'Synthetic Beautification department version used by the local contract test.',
  },
  {
    id: 'development',
    resourceId: '9c6e0f76-51f1-43ec-9e6f-50fcbf97b64a',
    name: 'AgentTeam-V7-Development-Department-Native',
    versionName: 'v20261126000102',
    versionId: '1900000000002',
    description: 'Synthetic Development department version used by the local contract test.',
  },
  {
    id: 'quality',
    resourceId: '36ebaf12-9417-4f65-966f-daa883632191',
    name: 'AgentTeam-V7-Quality-Department-Native',
    versionName: 'v20261126000103',
    versionId: '1900000000003',
    description: 'Synthetic Quality department version used by the local contract test.',
  },
  {
    id: 'maintenance',
    resourceId: 'e2f82c46-1ca5-4490-b3af-78991776bd42',
    name: 'AgentTeam-V7-Maintenance-Department-Native',
    versionName: 'v20261126000104',
    versionId: '1900000000004',
    description: 'Synthetic Maintenance department version used by the local contract test.',
  },
];

let temporaryRoot: string;

beforeAll(async () => {
  temporaryRoot = await mkdtemp(join(tmpdir(), 'agentarts-v7-master-subworkflows-'));
});

afterAll(async () => {
  await rm(temporaryRoot, { recursive: true, force: true });
});

function runBuilder(manifestPath: string, outputDirectory: string) {
  return spawnSync(
    process.execPath,
    ['scripts/agentarts-v7/build-master-subworkflows.mjs', manifestPath, outputDirectory],
    { cwd: process.cwd(), encoding: 'utf8' },
  );
}

function collectRefs(value: unknown, nodeIds: Set<string>, refs: Array<Record<string, any>> = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, nodeIds, refs);
    return refs;
  }
  if (!value || typeof value !== 'object') return refs;
  const record = value as Record<string, any>;
  if (record.type === 'ref' && record.content && nodeIds.has(record.content.ref_node_id)) {
    refs.push(record.content as Record<string, any>);
  }
  for (const child of Object.values(record)) collectRefs(child, nodeIds, refs);
  return refs;
}

describe('AgentArts V7 master child-workflow builder', () => {
  it('binds four submitted department workflows and preserves the review topology', async () => {
    const manifestPath = join(temporaryRoot, 'department-versions.json');
    const outputDirectory = join(temporaryRoot, 'native-import');
    await writeFile(manifestPath, JSON.stringify({ departments }, null, 2), 'utf8');

    const result = runBuilder(manifestPath, outputDirectory);
    expect(result.status, result.stderr).toBe(0);

    const content = await readFile(join(outputDirectory, `${outputName}.jsonl`), 'utf8');
    const [workflow, provider, model] = content.trim().split(/\r?\n/).map((line) => JSON.parse(line));
    expect([workflow.resource_type, provider.resource_type, model.resource_type]).toEqual(['workflow', 'provider', 'model']);

    const nodes = workflow.dsl.nodes as Array<Record<string, any>>;
    const edges = workflow.dsl.edges as Array<Record<string, any>>;
    const nodesById = new Map(nodes.map((node) => [node.id, node]));

    for (const id of [
      'node_start',
      'node_llm',
      'node_department_integration',
      'node_judge_1',
      'node_rework_1',
      'node_judge_2',
      'node_rework_2',
      'node_judge_3',
      'node_rework_3',
      'node_review_1',
      'node_review_2',
      'node_review_3',
      'node_project_integration',
      'node_end',
    ]) {
      expect(nodesById.has(id)).toBe(true);
    }
    expect(nodesById.get('node_start')?.type).toBe('Start');
    expect(nodesById.get('node_llm')?.name).toBe('Commander_Plan');
    expect(nodesById.get('node_end')?.type).toBe('End');

    for (const department of departments) {
      const nodeId = departmentNodes[department.id as keyof typeof departmentNodes];
      const node = nodesById.get(nodeId) as ChildWorkflowNode;
      expect(node.type).toBe('Workflow');
      expect(node.name).toBe(department.name);
      expect(node.inputs.map((input) => input.name)).toEqual(['query', 'task_packet_json', 'session_id']);
      expect(node.inputs.find((input) => input.name === 'query')?.value).toEqual({
        type: 'ref',
        content: {
          ref_node_id: 'node_llm',
          ref_var_name: 'requirements_json',
          source: 'user',
        },
      });
      for (const input of node.inputs.filter((candidate) => candidate.name !== 'query')) {
        expect(input.value).toEqual({
          type: 'ref',
          content: {
            ref_node_id: 'node_start',
            ref_var_name: input.name,
            source: 'user',
          },
        });
      }
      expect(node.outputs.map((output) => output.name)).toEqual(['response_content']);
      expect(Object.keys(node.configs)).toEqual([
        'original_info',
        'version_name',
        'plugins',
        'name',
        'id',
        'version_id',
        'type',
      ]);
      expect(node.configs).toMatchObject({
        original_info: {
          name: department.name,
          name_en: department.name,
          description: department.description,
        },
        version_name: department.versionName,
        plugins: [],
        name: department.name,
        id: department.resourceId,
        version_id: department.versionId,
        type: 'task',
      });
      expect(edges).toContainEqual({
        source: 'node_llm',
        target: nodeId,
        exception_branch: false,
      });
      expect(edges).toContainEqual({
        source: nodeId,
        target: 'node_department_integration',
        exception_branch: false,
      });
    }

    const childNodeIds = new Set(Object.values(departmentNodes));
    expect(edges.filter((edge) => childNodeIds.has(edge.source) && childNodeIds.has(edge.target))).toEqual([]);
    expect(edges.filter((edge) => edge.source === 'node_llm' && childNodeIds.has(edge.target))).toHaveLength(4);

    const integration = nodesById.get('node_department_integration');
    expect(integration?.inputs.map((input: any) => input.name)).toEqual([
      'beautification_result',
      'development_result',
      'quality_result',
      'maintenance_result',
    ]);
    for (const department of departments) {
      const nodeId = departmentNodes[department.id as keyof typeof departmentNodes];
      const inputName = `${department.id}_result`;
      const integrationInput = integration?.inputs.find((input: any) => input.name === inputName);
      expect(integrationInput?.value).toEqual({
        type: 'ref',
        content: {
          ref_node_id: nodeId,
          ref_var_name: 'response_content',
          source: 'system',
        },
      });
    }
    expect(integration?.configs.template_content).toContain('{{beautification_result}}');
    expect(integration?.configs.template_content).toContain('{{maintenance_result}}');

    const downstreamRefs = collectRefs(nodes, childNodeIds);
    expect(downstreamRefs.length).toBeGreaterThan(0);
    expect(downstreamRefs.every((reference) => (
      reference.ref_var_name === 'response_content' && reference.source === 'system'
    ))).toBe(true);

    expect(nodes.filter((node) => childNodeIds.has(node.id)).every((node) => node.type === 'Workflow')).toBe(true);
    const serializedWorkflow = JSON.stringify(workflow);
    expect(serializedWorkflow).not.toMatch(/\b(?:TODO|TBD|PLACEHOLDER|REPLACE_ME|CHANGEME|UNKNOWN)\b/i);
    expect(serializedWorkflow).not.toMatch(/<(?:resourceId|versionId|versionName|name)>/i);

    expect(workflow.resource_id).not.toBe(oldResourceId);
    expect(workflow.dsl.id).toBe(workflow.resource_id);
    expect(workflow.metadata.id).toBe(workflow.resource_id);
    expect(workflow.metadata.name).toBe(outputName);
    expect(workflow.metadata.code).toBe(outputName);
    expect(workflow.metadata.trace_id).toBe(workflow.resource_id);
    expect(workflow.metadata.dsl_path).toContain(workflow.resource_id);
    expect(workflow.metadata.ir_path).toContain(workflow.resource_id);
    expect(workflow.metadata.dsl_path).not.toContain(oldResourceId);
    expect(workflow.metadata.ir_path).not.toContain(oldResourceId);
    expect(model.parents).toEqual([workflow.resource_id]);
    expect(workflow.level2_resources).toEqual(expect.arrayContaining(departments.map((department) => department.resourceId)));

    const schema = JSON.parse(await readFile('docs/competition/evidence/agentarts-native-import/child-workflow-node-schema.json', 'utf8'));
    expect(schema.type).toBe('Workflow');
    expect(Object.keys(schema.configs)).toEqual([
      'original_info',
      'version_name',
      'plugins',
      'name',
      'id',
      'version_id',
      'type',
    ]);
  });

  it('fails clearly when a department version field is missing', async () => {
    const incomplete = structuredClone(departments);
    delete (incomplete.find((department) => department.id === 'quality') as Partial<DepartmentVersion>).versionId;
    const manifestPath = join(temporaryRoot, 'incomplete.json');
    await writeFile(manifestPath, JSON.stringify({ departments: incomplete }, null, 2), 'utf8');

    const result = runBuilder(manifestPath, join(temporaryRoot, 'incomplete-output'));
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Department version manifest entry "quality" is missing required string field "versionId"');
  });
});
