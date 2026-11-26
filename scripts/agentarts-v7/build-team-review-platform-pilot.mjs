import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const DIAGNOSTICS = resolve('docs/competition/evidence/agentarts-import-diagnostics');
const TEMPLATE = resolve(ROOT, 'AgentTeam-V7-Team-Native.jsonl');
const TEAM_MANIFEST = resolve('docs/competition/evidence/agentarts-agentstudio/team-agent-manifest.json');
const NAME = 'AgentTeam-V7-Team-Review-Pilot-LLM-Native';
const OUTPUT = resolve(DIAGNOSTICS, `${NAME}.jsonl`);
const MANIFEST = resolve(DIAGNOSTICS, 'team-review-pilot-llm-manifest.json');

const teamManifest = JSON.parse(await readFile(TEAM_MANIFEST, 'utf8'));
const team = teamManifest.teams.find((item) => item.id === 'beautification.ui');
if (!team?.platformAgentId || !team?.versionName) throw new Error('UI team must be platform-verified');

const [workflowTemplate, provider, model] = (await readFile(TEMPLATE, 'utf8')).trim().split(/\r?\n/).map(JSON.parse);
const startTemplate = workflowTemplate.dsl.nodes.find((node) => node.type === 'Start');
const llmTemplate = workflowTemplate.dsl.nodes.find((node) => node.type === 'LLM');
const branchTemplate = workflowTemplate.dsl.nodes.find((node) => node.type === 'Branch');
const endTemplate = workflowTemplate.dsl.nodes.find((node) => node.type === 'End');

const clone = (value) => structuredClone(value);
const edge = (source, target, branch) => ({ source, target, exception_branch: false, ...(branch ? { branch } : {}) });
const ref = (nodeId, varName, source = 'user') => ({ type: 'ref', content: { ref_node_id: nodeId, ref_var_name: varName, source } });

function input(name, nodeId, varName, description, required = true) {
  return { name, type: 'string', description, required, source: 'user', reflection: false, value: ref(nodeId, varName) };
}
function output(name, description) {
  return { name, type: 'string', description, required: true, source: 'user', reflection: false, value: { type: 'generated', default: '' } };
}
function start() {
  const node = clone(startTemplate);
  node.id = 'start';
  node.name = '开始';
  return node;
}
function llm(id, name, prompt, inputs, outputName, description) {
  const node = clone(llmTemplate);
  node.id = id;
  node.name = name;
  node.inputs = inputs;
  node.outputs = [output(outputName, description)];
  node.configs = {
    ...node.configs,
    system_prompt: prompt,
    template_content: inputs.map((item) => `${item.name}: {{${item.name}}}`).join('\n'),
    enable_thinking: false,
    max_tokens: /review|finalize/i.test(id) ? 900 : 1500,
    temperature: 0.1,
    isDefaultName: false,
  };
  return node;
}
function branch(id, name, sourceNodeId, token) {
  const node = clone(branchTemplate);
  node.id = id;
  node.name = name;
  node.configs = { isDefaultName: false };
  const condition = node.branches.find((item) => item.id === 'if').configs.conditions[0];
  condition.operator = 'contain';
  condition.left.value = ref(sourceNodeId, 'review_result');
  condition.right.value = { type: 'literal', content: token, hint: '' };
  return node;
}
function end(id, name, sourceNodeId, sourceVar) {
  const node = clone(endTemplate);
  node.id = id;
  node.name = name;
  node.inputs = node.inputs.map((item) => ({ ...item, value: ref(sourceNodeId, sourceVar) }));
  return node;
}

const identity = `agent_id=${team.id}; asset_id=${team.platformAgentId}; asset_version=${team.versionName}`;
const planBase = `你是原队 Agent ${team.id}，AgentStudio 资产 ${team.platformAgentId}，版本 ${team.versionName}。\n系统约束：不直接面向用户；同级可协作不可审批；先方案后施工；不得自审、不得伪造 PASS 或印章；未执行测试必须披露 not_run。`;
const planPrompt = `${planBase}\n只输出一个合法 JSON，不要 Markdown。字段：agent_id="${team.id}", asset_id="${team.platformAgentId}", asset_version="${team.versionName}", team_id="${team.id}", phase="plan", attempt=1, plan_id="PLAN-UI-A1", objective, inputs(array), write_scope(array), steps(array), acceptance(array), criteria(array of {id,text,status:"not_checked"}), evidence_plan(array), risks(array), execution_status="not_run"。所有数组非空。`;
const planReworkPrompt = `${planBase}\n根据首次审查意见修订方案，attempt=2，plan_id="PLAN-UI-A2"。只输出完整合法 JSON，结构与首次方案一致，execution_status="not_run"。不得更改身份和版本。`;
const planReview1Prompt = `你是独立方案审查 Agent review.team.${team.id}.plan。\n审查 producer_agent_id=${team.id} 的方案；reviewer_agent_id 必须等于 review.team.${team.id}.plan，不得与 producer 相同。通过条件：身份/版本正确，objective、inputs、write_scope、steps、acceptance、criteria、evidence_plan 完整。\n只输出合法 JSON：review_id="P-REVIEW-UI-A1", team_id="${team.id}", review_scope="plan", producer_agent_id="${team.id}", reviewer_agent_id="review.team.${team.id}.plan", decision="PASS"或"FAIL", criteria_checked(array), findings(array), attempt=1, plan_review_mark({review_id,producer_agent_id,reviewer_agent_id,plan_id,decision,attempt,signature_status:"simulated_not_cryptographic"}), gate_token="__GATE_PASS__"或"__GATE_RETRY__"或"__GATE_INVALID__"。不得输出密码学有效签名。`;
const planReview2Prompt = `你是独立方案审查 Agent review.team.${team.id}.plan。审查 producer_agent_id=${team.id} 的第二次方案，reviewer_agent_id="review.team.${team.id}.plan"。\n只输出合法 JSON，字段同第一次：review_id="P-REVIEW-UI-A2", decision="PASS"或"FAIL", attempt=2, plan_review_mark, gate_token。第二次失败时 gate_token 必须是 "__GATE_BLOCKED__"；输入结构非法才是 "__GATE_INVALID__"。不得自审或伪造密码学签名。`;
const executePrompt = `你是原队 Agent ${team.id}，资产 ${team.platformAgentId}，版本 ${team.versionName}。只依据已通过方案施工，输出施工记录和成品。这是架构试点，禁止真实执行测试，execution_status 必须是 not_run。\n如果 plan_original 和 plan_reworked 只有一个非空，使用非空方案。只输出合法 JSON：execution_id="EXEC-UI-A1", team_id="${team.id}", agent_id="${team.id}", asset_id="${team.platformAgentId}", asset_version="${team.versionName}", plan_id, construction_record({summary,steps_completed,changes,verification}), artifact({type,summary,payload,evidence_refs}), acceptance(array), evidence(array), risks(array), execution_status="not_run"。不得声称测试通过。`;
const artifactReview1Prompt = `你是独立成品审查 Agent review.team.${team.id}.artifact。\n审查 producer_agent_id=${team.id} 的施工记录和成品；reviewer_agent_id 必须等于 review.team.${team.id}.artifact，不得与 producer 相同。通过条件：construction_record 和 artifact 非空，acceptance/evidence 非空，execution_status="not_run"，未声称测试通过。\n只输出合法 JSON：review_id="A-REVIEW-UI-A1", team_id="${team.id}", review_scope="artifact", producer_agent_id="${team.id}", reviewer_agent_id="review.team.${team.id}.artifact", decision="PASS"或"FAIL", criteria_checked(array), findings(array), attempt=1, artifact_review_mark({review_id,producer_agent_id,reviewer_agent_id,execution_id,decision,attempt,signature_status:"simulated_not_cryptographic"}), gate_token="__GATE_PASS__"或"__GATE_RETRY__"或"__GATE_INVALID__"。不得自审或伪造密码学签名。`;
const artifactReview2Prompt = `你是独立成品审查 Agent review.team.${team.id}.artifact。审查第二次成品提交。\n只输出合法 JSON，字段同第一次：review_id="A-REVIEW-UI-A2", decision="PASS"或"FAIL", attempt=2, artifact_review_mark, gate_token。第二次失败时必须输出 "__GATE_BLOCKED__"；输入非法才是 "__GATE_INVALID__"。不得自审或伪造密码学签名。`;
const artifactReworkPrompt = `你是原队 Agent ${team.id}。根据成品审查意见修订施工记录、成品和验收证据，重新提交。保留身份、资产版本、plan_id，execution_id 改为 "EXEC-UI-A2"。只输出完整合法 JSON，execution_status="not_run"，不得声称测试通过或伪造密码学签名。`;
const finalizePrompt = `你是本队最终交付整理 Agent。只选择一条 __GATE_PASS__ 的成品审查分支，不得修改审查结论。\n只输出合法 JSON：role="team_delivery", team_id="${team.id}", agent_id="${team.id}", asset_id="${team.platformAgentId}", asset_version="${team.versionName}", plan, execution, plan_review, artifact_review, acceptance, evidence, risks, execution_status="not_run", terminal_state="passed", review_mark_signature_status="simulated_not_cryptographic"。明确披露平台试点未执行真实测试，且审查标记不等同于密码学印章。`;

const nodes = [
  start(),
  llm('plan', 'Team Agent - Plan', planPrompt, [input('query', 'start', 'query', '任务输入')], 'plan_result', '施工方案 JSON'),
  llm('plan_review_1', 'Review Agent - Plan A1', planReview1Prompt, [input('plan_result', 'plan', 'plan_result', '方案'), input('query', 'start', 'query', '任务上下文')], 'review_result', '方案审查 JSON'),
  branch('plan_branch_1', 'Plan Branch A1 PASS', 'plan_review_1', '__GATE_PASS__'),
  branch('plan_retry_1', 'Plan Branch A1 RETRY', 'plan_review_1', '__GATE_RETRY__'),
  llm('plan_rework', 'Team Agent - Plan Rework', planReworkPrompt, [input('plan_result', 'plan', 'plan_result', '原方案'), input('review_result', 'plan_review_1', 'review_result', '首次审查')], 'plan_result', '返工方案 JSON'),
  llm('plan_review_2', 'Review Agent - Plan A2', planReview2Prompt, [input('plan_result', 'plan_rework', 'plan_result', '返工方案'), input('review_result', 'plan_review_1', 'review_result', '首次审查')], 'review_result', '二次方案审查 JSON'),
  branch('plan_branch_2', 'Plan Branch A2 PASS', 'plan_review_2', '__GATE_PASS__'),
  branch('plan_blocked_2', 'Plan Branch A2 BLOCKED', 'plan_review_2', '__GATE_BLOCKED__'),
  llm('execute', 'Team Agent - Execute', executePrompt, [
    input('plan_original', 'plan', 'plan_result', '首次通过方案', false),
    input('plan_reworked', 'plan_rework', 'plan_result', '返工通过方案', false),
    input('plan_review_original', 'plan_review_1', 'review_result', '首次方案审查', false),
    input('plan_review_reworked', 'plan_review_2', 'review_result', '二次方案审查', false),
  ], 'execution_result', '施工记录与成品 JSON'),
  llm('artifact_review_1', 'Review Agent - Artifact A1', artifactReview1Prompt, [input('execution_result', 'execute', 'execution_result', '施工与成品')], 'review_result', '成品审查 JSON'),
  branch('artifact_branch_1', 'Artifact Branch A1 PASS', 'artifact_review_1', '__GATE_PASS__'),
  branch('artifact_retry_1', 'Artifact Branch A1 RETRY', 'artifact_review_1', '__GATE_RETRY__'),
  llm('artifact_rework', 'Team Agent - Artifact Rework', artifactReworkPrompt, [input('execution_result', 'execute', 'execution_result', '原成品'), input('review_result', 'artifact_review_1', 'review_result', '首次审查')], 'execution_result', '返工成品 JSON'),
  llm('artifact_review_2', 'Review Agent - Artifact A2', artifactReview2Prompt, [input('execution_result', 'artifact_rework', 'execution_result', '返工成品'), input('review_result', 'artifact_review_1', 'review_result', '首次审查')], 'review_result', '二次成品审查 JSON'),
  branch('artifact_branch_2', 'Artifact Branch A2 PASS', 'artifact_review_2', '__GATE_PASS__'),
  branch('artifact_blocked_2', 'Artifact Branch A2 BLOCKED', 'artifact_review_2', '__GATE_BLOCKED__'),
  llm('finalize', 'Team Agent - Finalize Delivery', finalizePrompt, [
    input('execution_original', 'execute', 'execution_result', '原成品', false),
    input('execution_reworked', 'artifact_rework', 'execution_result', '返工成品', false),
    input('artifact_review_1', 'artifact_review_1', 'review_result', '首次成品审查', false),
    input('artifact_review_2', 'artifact_review_2', 'review_result', '二次成品审查', false),
  ], 'final_output', '最终队交付 JSON'),
  end('success_end', '完成', 'finalize', 'final_output'),
  end('plan_blocked_end', '计划阻断', 'plan_review_2', 'review_result'),
  end('plan_retry_invalid_end', '计划A1无效', 'plan_review_1', 'review_result'),
  end('plan_blocked_invalid_end', '计划A2无效', 'plan_review_2', 'review_result'),
  end('artifact_retry_invalid_end', '成品A1无效', 'artifact_review_1', 'review_result'),
  end('artifact_blocked_invalid_end', '成品A2无效', 'artifact_review_2', 'review_result'),
];

const edges = [
  edge('start', 'plan'), edge('plan', 'plan_review_1'), edge('plan_review_1', 'plan_branch_1'),
  edge('plan_branch_1', 'execute', 'if'), edge('plan_branch_1', 'plan_retry_1', 'default'),
  edge('plan_retry_1', 'plan_rework', 'if'), edge('plan_retry_1', 'plan_retry_invalid_end', 'default'),
  edge('plan_rework', 'plan_review_2'), edge('plan_review_2', 'plan_branch_2'),
  edge('plan_branch_2', 'execute', 'if'), edge('plan_branch_2', 'plan_blocked_2', 'default'),
  edge('plan_blocked_2', 'plan_blocked_end', 'if'), edge('plan_blocked_2', 'plan_blocked_invalid_end', 'default'),
  edge('execute', 'artifact_review_1'), edge('artifact_review_1', 'artifact_branch_1'),
  edge('artifact_branch_1', 'finalize', 'if'), edge('artifact_branch_1', 'artifact_retry_1', 'default'),
  edge('artifact_retry_1', 'artifact_rework', 'if'), edge('artifact_retry_1', 'artifact_retry_invalid_end', 'default'),
  edge('artifact_rework', 'artifact_review_2'), edge('artifact_review_2', 'artifact_branch_2'),
  edge('artifact_branch_2', 'finalize', 'if'), edge('artifact_branch_2', 'artifact_blocked_2', 'default'),
  edge('artifact_blocked_2', 'artifact_blocked_invalid_end', 'if'), edge('artifact_blocked_2', 'artifact_blocked_invalid_end', 'default'),
  edge('finalize', 'success_end'),
];

const resourceId = randomUUID();
const description = 'V7 platform-importable team review pilot using LLM-only nodes: one real AgentStudio team identity, independent plan review, one bounded plan rework, execution, independent artifact review, one bounded artifact rework, advisory review marks, explicit blocked/invalid terminals, no real test execution.';
const oldIds = [workflowTemplate.resource_id, workflowTemplate.metadata?.id, workflowTemplate.dsl?.id].filter(Boolean);
const rebase = (value) => typeof value === 'string' ? oldIds.reduce((current, id) => current.split(id).join(resourceId), value) : value;
const workflow = {
  ...workflowTemplate,
  resource_id: resourceId,
  resource_name: NAME,
  dsl: {
    ...workflowTemplate.dsl,
    id: resourceId,
    name: NAME,
    description,
    nodes,
    edges,
    layouts: Object.fromEntries(nodes.map((node, index) => [node.id, { x: index * 270, y: /review|rework|blocked/.test(node.id) ? 220 : 0 }])),
  },
  metadata: {
    ...workflowTemplate.metadata,
    id: resourceId,
    name: NAME,
    code: NAME,
    description,
    trace_id: resourceId,
    dsl_path: rebase(workflowTemplate.metadata?.dsl_path),
    ir_path: rebase(workflowTemplate.metadata?.ir_path),
    created_at: Date.now(),
    updated_at: Date.now(),
    published_at: 0,
    deploy_wf_version: 0,
    last_version_id: '',
    test_status: 0,
  },
};
model.parents = [resourceId];
await mkdir(DIAGNOSTICS, { recursive: true });
await writeFile(OUTPUT, [workflow, provider, model].map(JSON.stringify).join('\n') + '\n', 'utf8');
await writeFile(MANIFEST, JSON.stringify({
  schemaVersion: 'agentarts-v7-team-review-pilot-llm-manifest/v1',
  generatedAt: new Date().toISOString(),
  workflowName: NAME,
  resourceId,
  file: `${NAME}.jsonl`,
  team,
  platformImportConstraint: 'A new workflow JSONL containing Code nodes returned an AgentArts service-internal error even for a three-node control. This platform pilot therefore uses only Start/LLM/Branch/End.',
  truthBoundary: 'Advisory review marks are model-produced and explicitly not cryptographic stamps. The local V7 governance core remains the signed-stamp authority.',
  retryBudget: { plan: 1, artifact: 1 },
}, null, 2) + '\n', 'utf8');
console.log(OUTPUT);
