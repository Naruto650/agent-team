import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const INPUT = resolve(ROOT, 'AgentTeam-V7-Master-Fast-Native.jsonl');
const OUTPUT_NAME = process.argv[2] ?? 'AgentTeam-V7-Master-Final-Fast';
const OUTPUT = resolve(ROOT, `${OUTPUT_NAME}.jsonl`);

function ref(nodeId, varName, source = 'user') {
  return { type: 'ref', content: { ref_node_id: nodeId, ref_var_name: varName, source } };
}

function field(name, type, description, refValue) {
  return { name, type, description, required: true, source: 'user', reflection: false, value: refValue };
}

function rebasePath(value, oldIds, resourceId) {
  return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? '');
}

const [workflow, provider, model] = (await readFile(INPUT, 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line));
const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
const resourceId = randomUUID();
const description = 'V7 final topology: Commander plan feeds four parallel department child workflows; department integration is reviewed before project integration; project integration receives Review and Commander final review with bounded rework; only a passing final review reaches End.';
workflow.resource_id = resourceId;
workflow.resource_name = OUTPUT_NAME;
workflow.dsl.id = resourceId;
workflow.dsl.name = OUTPUT_NAME;
workflow.dsl.description = description;
workflow.metadata = {
  ...workflow.metadata,
  id: resourceId,
  name: OUTPUT_NAME,
  code: OUTPUT_NAME,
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

const nodes = Object.fromEntries(workflow.dsl.nodes.map((node) => [node.id, node]));
nodes.node_review_1.name = 'Department_Integration_Review';
nodes.node_rework_1.name = 'Department_Integration_Rework';
nodes.node_review_2.name = 'Project_Integration_Review';
nodes.node_rework_2.name = 'Project_Integration_Rework';
nodes.node_review_3.name = 'Commander_Final_Review';
nodes.node_rework_3.name = 'Commander_Final_Rework';

nodes.node_project_integration.inputs = [
  field('requirements_json', 'string', 'Commander plan', ref('node_llm', 'requirements_json')),
  field('development_result', 'string', 'Department integration output', ref('node_department_integration', 'development_result')),
  field('test_result', 'string', 'Quality department output', ref('node_role_test', 'response_content', 'system')),
  field('task_packet_json', 'string', 'Governance task packet', ref('node_start', 'task_packet_json')),
];
nodes.node_project_integration.configs.template_content = 'requirements_json：{{requirements_json}}\n\ndevelopment_result：{{development_result}}\n\ntest_result：{{test_result}}\n\ntask_packet_json：{{task_packet_json}}';

nodes.node_review_2.inputs = [
  field('requirements_json', 'string', 'Commander plan', ref('node_llm', 'requirements_json')),
  field('project_integration_result', 'string', 'Project integration output under review', ref('node_project_integration', 'result_integration')),
  field('review_1', 'string', 'Department integration review', ref('node_review_1', 'review_result')),
  field('rework_1_result', 'string', 'Department integration rework', ref('node_rework_1', 'rework_1_result')),
];
nodes.node_review_2.configs.system_prompt = '你是独立项目整合审查 Agent。审查 project_integration_result 是否真正消耗四部门结果、列出来源证据、处理接口冲突和未解决风险。只输出两行：DECISION:PASS 或 DECISION:FAIL，第二行为合法 JSON。';
nodes.node_review_2.configs.template_content = 'project_integration_result：{{project_integration_result}}\n\nreview_1：{{review_1}}\n\nrework_1_result：{{rework_1_result}}';

nodes.node_rework_2.inputs = [
  field('requirements_json', 'string', 'Commander plan', ref('node_llm', 'requirements_json')),
  field('project_integration_result', 'string', 'Current project integration output', ref('node_project_integration', 'result_integration')),
  field('review', 'string', 'Project integration review failure', ref('node_review_2', 'review_result')),
];
nodes.node_rework_2.configs.system_prompt = '你是原项目整合 Agent。只按项目整合审查意见修复整合产物，补全来源证据、冲突处理和未解决风险；不得签发 PASS。';
nodes.node_rework_2.configs.template_content = 'project_integration_result：{{project_integration_result}}\n\nreview：{{review}}';

nodes.node_review_3.inputs = [
  field('requirements_json', 'string', 'Commander plan', ref('node_llm', 'requirements_json')),
  field('project_integration_result', 'string', 'Project integration output under final review', ref('node_project_integration', 'result_integration')),
  field('review_2', 'string', 'Project integration review', ref('node_review_2', 'review_result')),
  field('rework_2_result', 'string', 'Project integration rework', ref('node_rework_2', 'rework_2_result')),
];
nodes.node_review_3.configs.system_prompt = '你是 Commander 最终验收 Agent。独立核验项目整合结果、审查结论、施工记录、证据边界和未解决风险。只输出两行：DECISION:PASS 或 DECISION:FAIL，第二行为合法 JSON。';
nodes.node_review_3.configs.template_content = 'project_integration_result：{{project_integration_result}}\n\nreview_2：{{review_2}}\n\nrework_2_result：{{rework_2_result}}';

nodes.node_rework_3.inputs = [
  field('requirements_json', 'string', 'Commander plan', ref('node_llm', 'requirements_json')),
  field('project_integration_result', 'string', 'Current project integration output', ref('node_project_integration', 'result_integration')),
  field('review', 'string', 'Commander final review failure', ref('node_review_3', 'review_result')),
];
nodes.node_rework_3.configs.system_prompt = '你是 Commander 最终返工 Agent。只按最终审查意见修复项目整合产物和证据，不得伪造 PASS；完成后交回项目整合复审。';
nodes.node_rework_3.configs.template_content = 'project_integration_result：{{project_integration_result}}\n\nreview：{{review}}';

for (const node of workflow.dsl.nodes) {
  if (node.type !== 'LLM' || !node.configs) continue;
  node.configs.enable_thinking = false;
  node.configs.max_tokens = /Review|Rework|Gate/.test(node.name) ? 500 : 900;
  node.configs.temperature = 0.1;
  node.configs.system_prompt = `${node.configs.system_prompt ?? ''}\n\n重要：比赛演示拓扑，关闭推理过程，不复述输入，只输出满足节点契约的最短完整结果。`;
}

const managed = new Set([
  'node_review_1', 'node_judge_1', 'node_rework_1',
  'node_review_2', 'node_judge_2', 'node_rework_2',
  'node_review_3', 'node_judge_3', 'node_rework_3',
  'node_project_integration', 'node_end',
]);
workflow.dsl.edges = workflow.dsl.edges.filter((edge) => !managed.has(edge.source) && !managed.has(edge.target));
workflow.dsl.edges.push(
  { source: 'node_department_integration', target: 'node_review_1', exception_branch: false },
  { source: 'node_review_1', target: 'node_judge_1', exception_branch: false },
  { source: 'node_judge_1', target: 'node_project_integration', branch: 'if', exception_branch: false },
  { source: 'node_judge_1', target: 'node_rework_1', branch: 'default', exception_branch: false },
  { source: 'node_rework_1', target: 'node_review_1', exception_branch: false },
  { source: 'node_project_integration', target: 'node_review_2', exception_branch: false },
  { source: 'node_review_2', target: 'node_judge_2', exception_branch: false },
  { source: 'node_judge_2', target: 'node_review_3', branch: 'if', exception_branch: false },
  { source: 'node_judge_2', target: 'node_rework_2', branch: 'default', exception_branch: false },
  { source: 'node_rework_2', target: 'node_project_integration', exception_branch: false },
  { source: 'node_review_3', target: 'node_judge_3', exception_branch: false },
  { source: 'node_judge_3', target: 'node_end', branch: 'if', exception_branch: false },
  { source: 'node_judge_3', target: 'node_rework_3', branch: 'default', exception_branch: false },
  { source: 'node_rework_3', target: 'node_project_integration', exception_branch: false },
);

await writeFile(OUTPUT, [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
console.log(OUTPUT);