import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const INPUT = resolve(ROOT, 'AgentTeam-V7-Quality-Department-Fast.jsonl');
const OUTPUT_NAME = 'AgentTeam-V7-Quality-Department-Structured';
const OUTPUT = resolve(ROOT, `${OUTPUT_NAME}.jsonl`);

function rebasePath(value, oldIds, resourceId) {
  return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? '');
}

const [workflow, provider, model] = (await readFile(INPUT, 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line));
const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
const resourceId = randomUUID();
const description = 'Quality Department V7 structured output workflow. Three quality teams run in a bounded serial lane; the final quality delivery is constrained to a machine-checkable JSON contract.';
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

const integration = workflow.dsl.nodes.find((node) => node.id === 'node_project_integration');
integration.configs.system_prompt = `你是 Quality Delivery Integration Agent。只输出一个合法 JSON 对象，不得输出 Markdown、解释、前后缀或代码块。\n\n必须严格遵守：\n{\n  "role": "test",\n  "tests": [{"id": "string", "name": "string", "status": "not_run|passed|failed"}],\n  "files": [{"path": "string", "status": "present|missing"}],\n  "acceptance": {"criterion": "case_id"},\n  "execution_status": "not_run|completed|failed",\n  "risks": [{"title": "string", "resolved": false}]\n}\n\n规则：\n1. 如果没有实际执行测试，execution_status 必须是 not_run，所有测试 status 必须是 not_run。\n2. 不得声称测试已通过。\n3. tests 不得为空；至少列出输入中出现的测试用例或明确列出缺失测试。\n4. files 不得为空；至少列出一个输入中出现的文件路径，否则填 {"path":"missing-evidence","status":"missing"}。\n5. 只返回 JSON 对象，不要任何其它字符。`;

await writeFile(OUTPUT, [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
console.log(OUTPUT);