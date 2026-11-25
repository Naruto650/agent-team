import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const BASE_DIRECTORY = resolve('docs/competition/evidence/agentarts-native-import');
const MANIFEST_NAME = 'bounded-department-natives-manifest.json';

const departments = [
  { id: 'beautification', name: 'Beautification', teams: ['Visual_Design_Team', 'Prototype_Team', 'UX_Content_Team'] },
  { id: 'development', name: 'Development', teams: ['Frontend_Team', 'Backend_Team', 'Integration_API_Team'] },
  { id: 'quality', name: 'Quality', teams: ['Test_Design_Team', 'Automation_Team', 'Release_Validation_Team'] },
  { id: 'maintenance', name: 'Maintenance', teams: ['Build_Deploy_Team', 'Database_Ops_Team', 'Observability_Team'] },
];

const teamNodes = [
  { id: 'node_role_design', nameIndex: 0 },
  { id: 'node_role_frontend', nameIndex: 1 },
  { id: 'node_role_backend', nameIndex: 2 },
];

function edge(source, target, branch) {
  return { source, target, exception_branch: false, ...(branch ? { branch } : {}) };
}

function rebasePath(value, oldIds, resourceId) {
  return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? '');
}

function previousTeamInput(previousNode) {
  const output = previousNode.outputs?.[0];
  if (!output?.name) throw new Error(`Previous team node ${previousNode.id} has no output`);
  return {
    name: 'previous_team_result',
    type: 'string',
    description: '前序团队已提交的结果；本队必须读取并保持接口、术语和验收标准一致',
    required: true,
    source: 'user',
    reflection: false,
    value: {
      type: 'ref',
      content: {
        ref_node_id: previousNode.id,
        ref_var_name: output.name,
        source: output.source ?? 'user',
      },
    },
  };
}

async function buildOne(department) {
  const templateName = `AgentTeam-V7-${department.name}-Department-Native.jsonl`;
  const templatePath = resolve(BASE_DIRECTORY, templateName);
  const lines = (await readFile(templatePath, 'utf8')).trim().split(/\r?\n/);
  const [workflow, provider, model] = lines.map((line) => JSON.parse(line));
  const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
  const resourceId = randomUUID();
  const name = `AgentTeam-V7-${department.name}-Department-Bounded`;
  const description = `${department.name} Department V7 workflow: four departments run in parallel, while the three team Agents inside this department run in a bounded serial lane to stay within the MaaS 4 requests/second quota. Department integration and review/rework gates follow.`;

  workflow.resource_id = resourceId;
  workflow.resource_name = name;
  workflow.dsl.id = resourceId;
  workflow.dsl.name = name;
  workflow.dsl.description = description;
  workflow.metadata = {
    ...workflow.metadata,
    id: resourceId,
    name,
    code: name,
    description,
    trace_id: resourceId,
    dsl_path: rebasePath(workflow.metadata?.dsl_path, oldIds, resourceId),
    ir_path: rebasePath(workflow.metadata?.ir_path, oldIds, resourceId),
    created_at: Date.now(),
    updated_at: Date.now(),
    published_at: 0,
    deploy_wf_version: 0,
    last_version_id: '',
    test_status: 0,
  };
  model.parents = [resourceId];

  const byId = Object.fromEntries(workflow.dsl.nodes.map((node) => [node.id, node]));
  for (const node of workflow.dsl.nodes) {
    if (!node.configs) continue;
    if (node.id === 'node_llm') {
      node.configs.system_prompt = `${node.configs.system_prompt}\n\n当前运行受 MaaS 每秒 4 次请求限制。部门内三个队采用受控串行流水线，不得虚构前序团队尚未提交的结果。`;
    }
    if (teamNodes.some((team) => team.id === node.id)) {
      node.configs.system_prompt = `${node.configs.system_prompt}\n\n部门内团队按串行流水线执行；若存在前序团队结果，必须读取、对齐并说明差异，禁止越过部门边界。`;
    }
    if (node.id === 'node_department_integration') {
      node.configs.system_prompt = `${node.configs.system_prompt}\n\n三个队虽然串行执行，但都受部门并发预算控制；整合时必须保留各队来源、审查状态、未解决风险与后续队对前序结果的对齐说明。`;
    }
  }

  for (let index = 1; index < teamNodes.length; index += 1) {
    const current = byId[teamNodes[index].id];
    const previous = byId[teamNodes[index - 1].id];
    current.inputs = (current.inputs ?? []).filter((input) => input.name !== 'previous_team_result');
    current.inputs.push(previousTeamInput(previous));
    const template = current.configs?.template_content ?? '';
    if (!template.includes('{{previous_team_result}}')) {
      current.configs.template_content = `${template}\n\nprevious_team_result：{{previous_team_result}}`.trim();
    }
  }

  workflow.dsl.edges = workflow.dsl.edges.filter((candidate) => {
    const remove = (
      (candidate.source === 'node_llm' && ['node_role_frontend', 'node_role_backend'].includes(candidate.target))
      || (['node_role_design', 'node_role_frontend'].includes(candidate.source) && candidate.target === 'node_department_integration')
    );
    return !remove;
  });
  workflow.dsl.edges.push(edge('node_role_design', 'node_role_frontend'));
  workflow.dsl.edges.push(edge('node_role_frontend', 'node_role_backend'));

  const file = `${name}.jsonl`;
  const output = resolve(BASE_DIRECTORY, file);
  await writeFile(output, [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
  return { id: department.id, name, resourceId, file, teams: department.teams, executionMode: 'department-parallel-team-serial' };
}

export async function buildBoundedDepartmentNatives() {
  await mkdir(BASE_DIRECTORY, { recursive: true });
  const workflows = [];
  for (const department of departments) workflows.push(await buildOne(department));
  const manifest = {
    generatedAt: new Date().toISOString(),
    quotaBoundary: 'MaaS model deployment permits 4 requests per second; four departments run in parallel with one active team per department.',
    workflows,
  };
  await writeFile(resolve(BASE_DIRECTORY, MANIFEST_NAME), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

if (process.argv[1]?.endsWith('build-bounded-department-natives.mjs')) {
  const manifest = await buildBoundedDepartmentNatives();
  console.log(JSON.stringify(manifest, null, 2));
}