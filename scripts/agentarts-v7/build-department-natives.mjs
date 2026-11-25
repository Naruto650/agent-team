import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const departments = [
  {
    id: 'beautification', name: 'Beautification',
    teams: ['Visual_Design_Team', 'Prototype_Team', 'UX_Content_Team'],
    summary: '视觉、品牌、原型、组件库、响应式与视觉验收',
  },
  {
    id: 'development', name: 'Development',
    teams: ['Frontend_Team', 'Backend_Team', 'Integration_API_Team'],
    summary: '前端、后端、接口契约、数据流与前后端联调',
  },
  {
    id: 'quality', name: 'Quality',
    teams: ['Test_Design_Team', 'Automation_Team', 'Release_Validation_Team'],
    summary: '测试设计、自动化、回归、验收矩阵与质量门禁',
  },
  {
    id: 'maintenance', name: 'Maintenance',
    teams: ['Build_Deploy_Team', 'Database_Ops_Team', 'Observability_Team'],
    summary: '构建、部署、数据库、备份恢复、可观测性与稳定性',
  },
];

function rebasePath(value, oldIds, resourceId) {
  return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? '');
}

async function buildOne(template, department, outputDirectory) {
  const lines = (await readFile(template, 'utf8')).trim().split(/\r?\n/);
  const [workflow, provider, model] = lines.map((line) => JSON.parse(line));
  const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
  const resourceId = randomUUID();
  const name = `AgentTeam-V7-${department.name}-Department-Native`;
  const description = `${department.name} Department V7 workflow: ${department.summary}; three team Agents execute in parallel, followed by department integration and review/rework gates.`;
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
  byId.node_llm.name = `${department.name}_Department_Plan`;
  byId.node_llm.configs.system_prompt = `你是 ${department.name} Department Agent。读取 Commander 的任务包，拆分 ${department.teams.join('、')} 三个队的任务，定义写入边界、施工方案、验收标准、风险与记录要求。不得越过部门边界或伪造其他部门产物。`;
  for (const [nodeId, teamName] of [['node_role_design', department.teams[0]], ['node_role_frontend', department.teams[1]], ['node_role_backend', department.teams[2]]]) {
    const node = byId[nodeId];
    node.name = teamName;
    node.configs.system_prompt = `你是 ${teamName}，隶属于 ${department.name} Department。领取部门任务后提交施工方案、实际变更/产物、验收证据、风险和施工记录；接受独立审查，审查失败时只按审查意见返工本人负责的内容。`;
  }
  byId.node_department_integration.name = `${department.name}_Department_Integration`;
  byId.node_department_integration.configs.system_prompt = `你是 ${department.name} Department Integration Agent。只整合本部门三个队已提交且证据完整的产物，消除接口冲突并输出部门交付包、来源证据、未解决风险；不得代替审查节点签发 PASS。`;
  byId.node_role_test.name = `${department.name}_Quality_Gate`;
  byId.node_review_1.name = 'Team_Output_Review';
  byId.node_judge_1.name = 'Team_Output_Gate';
  byId.node_rework_1.name = 'Team_Output_Rework';
  byId.node_review_2.name = 'Department_Review';
  byId.node_judge_2.name = 'Department_Gate';
  byId.node_rework_2.name = 'Department_Rework';
  byId.node_review_3.name = 'Department_Integration_Review';
  byId.node_judge_3.name = 'Department_Integration_Gate';
  byId.node_rework_3.name = 'Department_Integration_Rework';
  byId.node_project_integration.name = `${department.name}_Delivery_Integration`;
  byId.node_end.name = '结束';
  const output = resolve(outputDirectory, `${name}.jsonl`);
  await writeFile(output, [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
  return { id: department.id, name, resourceId, file: output.split(/[\\/]/).pop(), teams: department.teams };
}

export async function buildDepartmentNatives(templatePath, outputDirectory) {
  await mkdir(outputDirectory, { recursive: true });
  const workflows = [];
  for (const department of departments) workflows.push(await buildOne(templatePath, department, outputDirectory));
  const manifest = { generatedAt: new Date().toISOString(), template: templatePath.split(/[\\/]/).pop(), workflows };
  await writeFile(resolve(outputDirectory, 'department-natives-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

const isEntrypoint = process.argv[1]?.endsWith('build-department-natives.mjs');
if (isEntrypoint) {
  const template = resolve(process.argv[2] ?? 'docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Vertical-Native.jsonl');
  const output = resolve(process.argv[3] ?? 'docs/competition/evidence/agentarts-native-import');
  const manifest = await buildDepartmentNatives(template, output);
  console.log(JSON.stringify(manifest, null, 2));
}
