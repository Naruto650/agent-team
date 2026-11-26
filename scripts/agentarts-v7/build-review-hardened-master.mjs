import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const INPUT = resolve(ROOT, 'AgentTeam-V7-Master-Bounded-Review-FastReviews-Native.jsonl');
const OUTPUT_NAME = 'AgentTeam-V7-Master-Review-Hardened-Native';
const OUTPUT = resolve(ROOT, `${OUTPUT_NAME}.jsonl`);

function rebasePath(value, oldIds, resourceId) {
  return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? '');
}

const [workflow, provider, model] = (await readFile(INPUT, 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line));
const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
const resourceId = randomUUID();
const description = 'V7 hardened-review master: four department child workflows run in parallel; department integration emits a machine-readable evidence manifest; project integration canonicalizes interface contracts and records unresolved evidence honestly; review and Commander acceptance use bounded blocked paths.';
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

const byId = Object.fromEntries(workflow.dsl.nodes.map((node) => [node.id, node]));
byId.node_department_integration.configs.system_prompt = `你是 Department Integration Agent。只输出一个合法 JSON 对象，不得输出 Markdown、推理或额外文字。\n\n必须使用以下结构：\n{\n  "role": "department_integration",\n  "departments": [\n    {"name": "beautification|development|quality|maintenance", "source_ref": "string", "received": true, "evidence": [{"path": "string", "status": "present|missing|not_provided", "hash_status": "provided|not_provided"}], "risks": [{"title": "string", "status": "open|resolved"}]}\n  ],\n  "canonical_contracts": [{"name": "string", "path": "string", "aliases": ["string"], "status": "canonicalized"}],\n  "conflicts": [{"id": "string", "status": "resolved|open", "resolution": "string"}],\n  "missing_evidence": [{"item": "string", "impact": "string"}],\n  "execution_status": "not_run",\n  "review_ready": true\n}\n\n规则：必须包含四个部门；没有提供的哈希或文件必须标为 not_provided/missing，禁止伪造；冲突必须明确给出 canonical path 或 resolution；execution_status 只能是 not_run。`;

byId.node_project_integration.configs.system_prompt = `你是 Project Integration Agent。只输出一个合法 JSON 对象，不得输出 Markdown、推理或额外文字。\n\n必须使用以下结构：\n{\n  "role": "project_integration",\n  "scope": "topology_validation",\n  "departments_consumed": ["beautification", "development", "quality", "maintenance"],\n  "source_evidence": [{"department": "string", "evidence": "string", "status": "present|missing|not_provided"}],\n  "canonical_contracts": [{"name": "string", "path": "string", "aliases": ["string"], "resolution": "string"}],\n  "conflicts_resolved": [{"id": "string", "resolution": "string"}],\n  "missing_evidence": [{"item": "string", "impact": "string"}],\n  "execution_status": "not_run",\n  "acceptance": [{"criterion": "string", "status": "met|not_met|not_checked"}],\n  "review_ready": true\n}\n\n规则：必须消费四部门结果；接口冲突要给出统一 canonical path 和 alias 映射；缺失证据必须如实记录，不能用 not_run 冒充 passed；只按拓扑验证范围验收，不声称真实测试或部署已完成。`;

byId.node_review_2.configs.system_prompt = `你是独立项目整合审查 Agent。只输出两行：第一行 DECISION:PASS 或 DECISION:FAIL，第二行为合法 JSON。\n\nPASS 条件：\n1. 包含 beautification、development、quality、maintenance 四部门；\n2. 每个部门都有 source/evidence 或明确的 missing/not_provided 说明；\n3. 每个已知接口冲突都有 canonical path 或 resolution；\n4. execution_status=not_run 被如实披露，且没有声称测试通过；\n5. acceptance 明确区分 met、not_met、not_checked。\n\n这是拓扑验证范围的审查，不要求真实测试执行，但绝不能把 not_run 写成 passed。若上述字段缺失或冲突未处理则 FAIL。`;
byId.node_review_3.configs.system_prompt = `你是 Commander 最终验收 Agent。只输出两行：第一行 DECISION:PASS 或 DECISION:FAIL，第二行为合法 JSON。\n\nPASS 条件：\n1. project_integration_result 明确列出四部门、来源证据和 canonical contracts；\n2. 所有已知冲突均有 resolution；\n3. execution_status=not_run 被明确披露，不存在伪造的测试通过或部署完成声明；\n4. project_integration_review=DECISION:PASS。\n\n通过只代表拓扑演示交付合格，不代表真实代码测试、部署或生产验收完成。`;

await writeFile(OUTPUT, [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
console.log(OUTPUT);