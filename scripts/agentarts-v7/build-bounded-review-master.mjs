import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const INPUT = resolve(ROOT, 'AgentTeam-V7-Master-Final-Native.jsonl');
const CODE_SCHEMA = resolve(ROOT, 'code-node-schema.json');
const QUALITY_OVERRIDE = process.argv[2];
const OUTPUT_NAME = process.argv[3] ?? 'AgentTeam-V7-Master-Bounded-Review-Native';
const OUTPUT = resolve(ROOT, `${OUTPUT_NAME}.jsonl`);

function clone(value) { return structuredClone(value); }
function ref(nodeId, varName, source = 'user') { return { type: 'ref', content: { ref_node_id: nodeId, ref_var_name: varName, source } }; }
function rebasePath(value, oldIds, resourceId) { return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? ''); }

const lines = (await readFile(INPUT, 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line));
const [workflow, provider, model] = lines;
const codeTemplate = JSON.parse(await readFile(CODE_SCHEMA, 'utf8'));
const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
const resourceId = randomUUID();
const description = 'V7 bounded-review master: four Fast department child workflows run in parallel; department integration, project integration and Commander final review each have one rework attempt, followed by an explicit blocked terminal state instead of an unbounded loop.';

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

if (QUALITY_OVERRIDE) {
  const quality = JSON.parse(await readFile(resolve(QUALITY_OVERRIDE), 'utf8'));
  const qualityNode = workflow.dsl.nodes.find((node) => node.type === 'Workflow' && node.configs?.name?.includes('Quality'));
  if (!qualityNode) throw new Error('Quality child workflow node was not found');
  qualityNode.name = quality.name;
  qualityNode.configs = {
    ...qualityNode.configs,
    original_info: {
      name: quality.name,
      name_en: quality.name,
      description: qualityNode.configs.original_info?.description ?? quality.name,
    },
    name: quality.name,
    id: quality.resourceId,
    version_name: quality.versionName,
    version_id: quality.versionId,
    type: 'task',
  };
}

function blockedCode(id, name, reason) {
  const node = clone(codeTemplate);
  node.id = id;
  node.name = name;
  node.inputs = [];
  node.outputs = [{
    name: 'result',
    type: 'string',
    description: 'blocked terminal result',
    required: true,
    source: 'user',
    reflection: false,
    value: { type: 'generated', default: '' },
  }];
  node.configs = {
    code: `def main(args: dict) -> dict:\n    return {"result": "{\\\"status\\\":\\\"blocked\\\",\\\"reason\\\":\\\"${reason}\\\"}"}\n`,
    isDefaultName: false,
    exec_env: 'local',
  };
  return node;
}

function blockedEnd(template, id, name, sourceId) {
  const node = clone(template);
  node.id = id;
  node.name = name;
  node.inputs = (node.inputs ?? []).map((input) => ({
    ...input,
    value: ref(sourceId, 'result'),
  }));
  return node;
}

const byIdForValidation = Object.fromEntries(workflow.dsl.nodes.map((node) => [node.id, node]));
byIdForValidation.node_review_2.inputs = (byIdForValidation.node_review_2.inputs ?? []).filter((input) => input.name !== 'rework_1_result');
byIdForValidation.node_review_2.configs.template_content = 'project_integration_result：{{project_integration_result}}\n\nreview_1：{{review_1}}';
byIdForValidation.node_review_3.inputs = (byIdForValidation.node_review_3.inputs ?? []).filter((input) => input.name !== 'rework_2_result');
byIdForValidation.node_review_3.configs.template_content = 'project_integration_result：{{project_integration_result}}\n\nreview_2：{{review_2}}';

for (const node of workflow.dsl.nodes) {
  if (node.type !== 'LLM' || !node.configs) continue;
  if (!/Review|Rework/.test(node.name)) continue;
  node.configs.enable_thinking = false;
  node.configs.max_tokens = 500;
  node.configs.temperature = 0.1;
  node.configs.system_prompt = `${node.configs.system_prompt ?? ''}\n\n审查/返工节点必须直接给结论，不展示推理过程，不复述输入。`;
}

const endTemplate = workflow.dsl.nodes.find((node) => node.type === 'End');
const newNodes = [
  blockedCode('node_blocked_department', 'Department_Integration_Blocked', 'department_integration_review_failed_after_rework'),
  blockedEnd(endTemplate, 'node_blocked_department_end', '结束-部门整合Blocked', 'node_blocked_department'),
  blockedCode('node_blocked_project', 'Project_Integration_Blocked', 'project_integration_review_failed_after_rework'),
  blockedEnd(endTemplate, 'node_blocked_project_end', '结束-项目整合Blocked', 'node_blocked_project'),
  blockedCode('node_blocked_commander', 'Commander_Final_Blocked', 'commander_final_review_failed_after_rework'),
  blockedEnd(endTemplate, 'node_blocked_commander_end', '结束-Commander最终Blocked', 'node_blocked_commander'),
];
workflow.dsl.nodes.push(...newNodes);

workflow.dsl.edges = workflow.dsl.edges.filter((edge) => {
  if (edge.source === 'node_rework_1' && edge.target === 'node_review_1') return false;
  if (edge.source === 'node_rework_2' && edge.target === 'node_project_integration') return false;
  if (edge.source === 'node_rework_3' && edge.target === 'node_project_integration') return false;
  return true;
});
workflow.dsl.edges.push(
  { source: 'node_rework_1', target: 'node_blocked_department', exception_branch: false },
  { source: 'node_blocked_department', target: 'node_blocked_department_end', exception_branch: false },
  { source: 'node_rework_2', target: 'node_blocked_project', exception_branch: false },
  { source: 'node_blocked_project', target: 'node_blocked_project_end', exception_branch: false },
  { source: 'node_rework_3', target: 'node_blocked_commander', exception_branch: false },
  { source: 'node_blocked_commander', target: 'node_blocked_commander_end', exception_branch: false },
);

for (const [index, node] of newNodes.entries()) {
  workflow.dsl.layouts[node.id] = { x: 3000, y: -300 + index * 120 };
}

await writeFile(OUTPUT, [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
console.log(OUTPUT);