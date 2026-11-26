import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const TEMPLATE = resolve(ROOT, 'AgentTeam-V7-Team-Native.jsonl');
const MANIFEST_PATH = resolve('docs/competition/evidence/agentarts-agentstudio/team-agent-manifest.json');
const OUTPUT_NAME = 'AgentTeam-V7-Team-Review-Pilot-Native';
const OUTPUT = resolve(ROOT, `${OUTPUT_NAME}.jsonl`);
const PILOT_MANIFEST = resolve(ROOT, 'team-review-pilot-manifest.json');

const clone = (value) => structuredClone(value);
const ref = (nodeId, varName, source = 'user') => ({ type: 'ref', content: { ref_node_id: nodeId, ref_var_name: varName, source } });
const edge = (source, target, branch) => ({ source, target, exception_branch: false, ...(branch ? { branch } : {}) });

const teamManifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
const team = teamManifest.teams.find((candidate) => candidate.id === 'beautification.ui');
if (!team?.platformAgentId || !team?.versionName) throw new Error('beautification.ui must be platform-verified and versioned');
if (team.deploymentState !== 'not_deployed') throw new Error('team pilot must not require a deployed agent');

const lines = (await readFile(TEMPLATE, 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line));
const [templateWorkflow, providerLine, modelLine] = lines;
const startTemplate = templateWorkflow.dsl.nodes.find((node) => node.type === 'Start');
const llmTemplate = templateWorkflow.dsl.nodes.find((node) => node.type === 'LLM');
const branchTemplate = templateWorkflow.dsl.nodes.find((node) => node.type === 'Branch');
const endTemplate = templateWorkflow.dsl.nodes.find((node) => node.type === 'End');
const codeTemplate = JSON.parse(await readFile(resolve(ROOT, 'code-node-schema.json'), 'utf8'));

function inputSpec(name, nodeId, varName, description, required = true) {
  return {
    name,
    type: 'string',
    description,
    required,
    source: 'user',
    reflection: false,
    value: ref(nodeId, varName),
  };
}

function literalInput(name, content, description) {
  return {
    name,
    type: 'string',
    description,
    required: true,
    source: 'user',
    reflection: false,
    value: { type: 'literal', content, hint: '' },
  };
}

function outputSpec(name, description) {
  return {
    name,
    type: 'string',
    description,
    required: true,
    source: 'user',
    reflection: false,
    value: { default: '', type: 'generated', hint: '' },
  };
}

function llmNode(id, name, prompt, inputs, outputName, description) {
  const node = clone(llmTemplate);
  node.id = id;
  node.name = name;
  node.inputs = inputs;
  node.outputs = [outputSpec(outputName, description)];
  node.configs = {
    ...node.configs,
    system_prompt: prompt,
    template_content: inputs.map((input) => `${input.name}：{{${input.name}}}`).join('\n'),
    enable_thinking: false,
    max_tokens: /review/i.test(id) ? 700 : 1400,
    temperature: 0.1,
    isDefaultName: false,
  };
  return node;
}

function codeNode(id, name, inputs, outputs, code) {
  const node = clone(codeTemplate);
  node.id = id;
  node.name = name;
  node.inputs = inputs;
  node.outputs = outputs.map(([outputName, description]) => outputSpec(outputName, description));
  node.configs = { ...node.configs, code, isDefaultName: false, exec_env: 'local' };
  return node;
}

function branchNode(id, name, sourceNodeId, token) {
  const node = clone(branchTemplate);
  node.id = id;
  node.name = name;
  node.configs = { isDefaultName: false };
  const condition = node.branches.find((branch) => branch.id === 'if').configs.conditions[0];
  condition.operator = 'contain';
  condition.left.value = ref(sourceNodeId, 'gate_token');
  condition.right.value = { type: 'literal', content: token, hint: '' };
  return node;
}

function startNode() {
  const node = clone(startTemplate);
  node.id = 'start';
  node.name = '开始';
  return node;
}

function endNode(id, name, sourceNodeId, varName = 'final_output') {
  const node = clone(endTemplate);
  node.id = id;
  node.name = name;
  node.inputs = node.inputs.map((input) => ({ ...input, value: ref(sourceNodeId, varName) }));
  return node;
}

const identity = {
  teamId: team.id,
  assetId: team.platformAgentId,
  assetVersion: team.versionName,
  assetName: team.assetName,
  planReviewer: `review.team.${team.id}.plan`,
  artifactReviewer: `review.team.${team.id}.artifact`,
};

const identityBlock = `team_id=${identity.teamId}; asset_id=${identity.assetId}; asset_version=${identity.assetVersion}; asset_name=${identity.assetName}`;

const pythonHelpers = String.raw`
import hashlib, json, re

def parse_obj(value):
    if isinstance(value, dict):
        return value
    if not isinstance(value, str):
        return None
    start = value.find('{')
    end = value.rfind('}')
    if start < 0 or end < start:
        return None
    try:
        return json.loads(value[start:end + 1])
    except Exception:
        return None

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))

def digest(value):
    return 'sha256:' + hashlib.sha256(canonical(value).encode('utf-8')).hexdigest()

def outcome(token, diagnostics, **extra):
    result = {'gate_token': token, 'diagnostics': diagnostics}
    result.update(extra)
    return result

def nonempty_list(value):
    return isinstance(value, list) and len(value) > 0

def invalid(message):
    return outcome('__GATE_INVALID__', message)
`;

const planGateCode = String.raw`${pythonHelpers}

def main(args: dict) -> dict:
    try:
        plan = parse_obj(args.get('plan_result'))
        review = parse_obj(args.get('review_result'))
        if plan is None or review is None:
            return invalid('plan_or_review_not_json')
        if plan.get('team_id') != args.get('expected_team_id'):
            return invalid('plan_team_id_mismatch')
        if plan.get('agent_id') != args.get('expected_team_id'):
            return invalid('plan_producer_mismatch')
        if plan.get('asset_id') != args.get('expected_asset_id'):
            return invalid('plan_asset_id_mismatch')
        if plan.get('asset_version') != args.get('expected_asset_version'):
            return invalid('plan_asset_version_mismatch')
        if review.get('team_id') != args.get('expected_team_id'):
            return invalid('review_team_id_mismatch')
        if review.get('reviewer_agent_id') != args.get('expected_reviewer_id'):
            return invalid('reviewer_id_mismatch')
        producer = review.get('producer_agent_id')
        if producer != plan.get('agent_id') or producer == review.get('reviewer_agent_id'):
            return invalid('self_review_or_producer_mismatch')
        if not plan.get('plan_id') or not review.get('review_id'):
            return invalid('plan_or_review_id_missing')
        for field in ['objective', 'inputs', 'write_scope', 'steps', 'acceptance', 'criteria', 'evidence_plan']:
            if not nonempty_list(plan.get(field)):
                return invalid('plan_field_missing_' + field)
        attempt = int(args.get('attempt', '1'))
        budget = int(args.get('retry_budget', '1'))
        if str(review.get('decision', '')).upper() != 'PASS':
            if attempt > budget:
                return outcome('__GATE_BLOCKED__', 'plan_retry_budget_exhausted')
            return outcome('__GATE_RETRY__', 'plan_review_failed')
        plan_hash = digest(plan)
        criteria_hash = digest(plan.get('criteria'))
        stamp = {
            'stamp_type': 'PlanStamp',
            'stamp_id': 'PS-' + str(plan.get('plan_id')),
            'workflow_id': args.get('workflow_id', 'AgentTeam-V7-Team-Review-Pilot-Native'),
            'team_id': plan.get('team_id'),
            'producer_agent_id': plan.get('agent_id'),
            'reviewer_agent_id': review.get('reviewer_agent_id'),
            'review_id': review.get('review_id'),
            'attempt': attempt,
            'plan_hash': plan_hash,
            'criteria_hash': criteria_hash,
            'status': 'valid',
            'decision': 'PASS'
        }
        return outcome('__GATE_PASS__', 'plan_review_passed', plan_stamp_json=canonical(stamp), plan_result_json=canonical(plan))
    except Exception as exc:
        return invalid('plan_gate_exception:' + str(exc))
`;

const artifactGateCode = String.raw`${pythonHelpers}

def main(args: dict) -> dict:
    try:
        execution = parse_obj(args.get('execution_result'))
        review = parse_obj(args.get('review_result'))
        plan_stamp = parse_obj(args.get('plan_stamp_json'))
        if execution is None or review is None or plan_stamp is None:
            return invalid('artifact_gate_input_not_json')
        if execution.get('team_id') != args.get('expected_team_id'):
            return invalid('artifact_team_id_mismatch')
        if execution.get('agent_id') != args.get('expected_team_id'):
            return invalid('artifact_producer_mismatch')
        if execution.get('asset_id') != args.get('expected_asset_id'):
            return invalid('artifact_asset_id_mismatch')
        if execution.get('asset_version') != args.get('expected_asset_version'):
            return invalid('artifact_asset_version_mismatch')
        if review.get('team_id') != args.get('expected_team_id'):
            return invalid('artifact_review_team_mismatch')
        if review.get('reviewer_agent_id') != args.get('expected_reviewer_id'):
            return invalid('artifact_reviewer_mismatch')
        producer = review.get('producer_agent_id')
        if producer != execution.get('agent_id') or producer == review.get('reviewer_agent_id'):
            return invalid('artifact_self_review_or_producer_mismatch')
        if plan_stamp.get('status') != 'valid' or plan_stamp.get('team_id') != execution.get('team_id'):
            return invalid('plan_stamp_invalid')
        if not execution.get('construction_record') or not execution.get('artifact'):
            return invalid('construction_record_or_artifact_missing')
        if not nonempty_list(execution.get('acceptance')) or not nonempty_list(execution.get('evidence')):
            return invalid('acceptance_or_evidence_missing')
        if execution.get('execution_status') != 'not_run':
            return invalid('pilot_must_disclose_not_run')
        attempt = int(args.get('attempt', '1'))
        budget = int(args.get('retry_budget', '1'))
        if str(review.get('decision', '')).upper() != 'PASS':
            if attempt > budget:
                return outcome('__GATE_BLOCKED__', 'artifact_retry_budget_exhausted')
            return outcome('__GATE_RETRY__', 'artifact_review_failed')
        artifact_hash = digest(execution.get('artifact'))
        record_hash = digest(execution.get('construction_record'))
        criteria_hash = plan_stamp.get('criteria_hash')
        stamp = {
            'stamp_type': 'ArtifactStamp',
            'stamp_id': 'AS-' + str(execution.get('execution_id')),
            'workflow_id': args.get('workflow_id', 'AgentTeam-V7-Team-Review-Pilot-Native'),
            'team_id': execution.get('team_id'),
            'producer_agent_id': execution.get('agent_id'),
            'reviewer_agent_id': review.get('reviewer_agent_id'),
            'review_id': review.get('review_id'),
            'attempt': attempt,
            'artifact_hash': artifact_hash,
            'record_hash': record_hash,
            'plan_hash': plan_stamp.get('plan_hash'),
            'criteria_hash': criteria_hash,
            'plan_stamp_id': plan_stamp.get('stamp_id'),
            'status': 'valid',
            'decision': 'PASS'
        }
        delivery = canonical({**execution, 'review': review})
        return outcome('__GATE_PASS__', 'artifact_review_passed', artifact_stamp_json=canonical(stamp), artifact_result_json=delivery)
    except Exception as exc:
        return invalid('artifact_gate_exception:' + str(exc))
`;

const planJoinCode = String.raw`${pythonHelpers}

def main(args: dict) -> dict:
    candidates = [
        (args.get('gate_token_1', ''), args.get('plan_stamp_1', ''), args.get('plan_result_1', '')),
        (args.get('gate_token_2', ''), args.get('plan_stamp_2', ''), args.get('plan_result_2', '')),
    ]
    for token, stamp, plan in candidates:
        if token == '__GATE_PASS__' and stamp and plan:
            return outcome('__GATE_PASS__', 'plan_branch_selected', plan_stamp_json=stamp, plan_result_json=plan)
    return invalid('no_passing_plan_branch')
`;

const artifactJoinCode = String.raw`${pythonHelpers}

def main(args: dict) -> dict:
    candidates = [
        (args.get('gate_token_1', ''), args.get('artifact_stamp_1', ''), args.get('artifact_result_1', '')),
        (args.get('gate_token_2', ''), args.get('artifact_stamp_2', ''), args.get('artifact_result_2', '')),
    ]
    plan = parse_obj(args.get('plan_result_json'))
    plan_stamp = parse_obj(args.get('plan_stamp_json'))
    for token, stamp_json, result_json in candidates:
        execution = parse_obj(result_json)
        stamp = parse_obj(stamp_json)
        if token != '__GATE_PASS__' or execution is None or stamp is None or plan is None or plan_stamp is None:
            continue
        final = {
            'role': 'team_delivery',
            'team_id': execution.get('team_id'),
            'agent_id': execution.get('agent_id'),
            'asset_id': execution.get('asset_id'),
            'asset_version': execution.get('asset_version'),
            'plan': plan,
            'plan_stamp': plan_stamp,
            'construction_record': execution.get('construction_record'),
            'artifact': execution.get('artifact'),
            'review': execution.get('review'),
            'artifact_stamp': stamp,
            'acceptance': execution.get('acceptance'),
            'evidence': execution.get('evidence'),
            'risks': execution.get('risks', []),
            'execution_status': 'not_run',
            'terminal_state': 'passed',
            'retry_policy': {'plan_retry_budget': 1, 'artifact_retry_budget': 1}
        }
        return outcome('__GATE_PASS__', 'artifact_branch_selected', final_output=canonical(final))
    return invalid('no_passing_artifact_branch')
`;

const blockedResultCode = String.raw`${pythonHelpers}

def main(args: dict) -> dict:
    stage = 'plan'
    if args.get('artifact_gate_token'):
        stage = 'artifact'
    payload = {
        'role': 'team_delivery',
        'team_id': args.get('team_id', '${identity.teamId}'),
        'asset_id': args.get('asset_id', '${identity.assetId}'),
        'asset_version': args.get('asset_version', '${identity.assetVersion}'),
        'status': 'blocked',
        'reason': stage + '_review_failed_after_rework',
        'execution_status': 'not_run',
        'terminal_state': 'blocked'
    }
    return outcome('__GATE_BLOCKED__', 'retry_budget_exhausted', final_output=canonical(payload))
`;

const invalidResultCode = String.raw`${pythonHelpers}

def main(args: dict) -> dict:
    payload = {
        'role': 'team_delivery',
        'team_id': '${identity.teamId}',
        'asset_id': '${identity.assetId}',
        'asset_version': '${identity.assetVersion}',
        'status': 'invalid',
        'reason': 'gate_evidence_invalid',
        'execution_status': 'not_run',
        'terminal_state': 'invalid'
    }
    return outcome('__GATE_INVALID__', 'fail_closed', final_output=canonical(payload))
`;

const planPrompt = `你是原队 Agent ${identity.teamId}，资产 ${identity.assetId}，版本 ${identity.assetVersion}。当前只执行 phase=plan。\n必须遵守：只向所属部门/总指挥汇报，不直接面向用户；同级可协作但不可审批；不得伪造 PASS 或印章；未执行测试必须披露 not_run。\n根据任务输出唯一合法 JSON，不要 Markdown、解释或代码块。字段：agent_id=${identity.teamId}, asset_id=${identity.assetId}, asset_version=${identity.assetVersion}, team_id=${identity.teamId}, phase="plan", attempt=1, plan_id="PLAN-${identity.teamId.replaceAll('.', '-')}-A1", objective, inputs(array), write_scope(array), steps(array), acceptance(array), criteria(array of {id,text,status:"not_checked"}), evidence_plan(array), risks(array), execution_status="not_run"。所有数组不得为空。`;

const planReviewPrompt = (attempt) => `你是独立审查 Agent ${identity.planReviewer}。审查 ${identity.teamId} 第 ${attempt} 次施工方案，producer_agent_id 必须是 ${identity.teamId}，reviewer_agent_id 必须是 ${identity.planReviewer}，二者不得相同。\n通过条件：计划身份/版本正确，objective、inputs、write_scope、steps、acceptance、criteria、evidence_plan 完整，验收标准可验证。只输出合法 JSON，不要印章或 Markdown。字段：review_id="REVIEW-${identity.teamId.replaceAll('.', '-')}-PLAN-A${attempt}", team_id, review_scope="plan", producer_agent_id, reviewer_agent_id, decision="PASS"或"FAIL", criteria_checked(array), findings(array), attempt=${attempt}。不得伪造 PASS。`;

const artifactReviewPrompt = (attempt) => `你是独立审查 Agent ${identity.artifactReviewer}。审查 ${identity.teamId} 第 ${attempt} 次施工记录与成品，producer_agent_id 必须是 ${identity.teamId}，reviewer_agent_id 必须是 ${identity.artifactReviewer}，二者不得相同。\n通过条件：construction_record 和 artifact 非空；acceptance、evidence 非空；execution_status 必须是 not_run，不能声称真实测试通过；计划与产物一致。只输出合法 JSON，不要印章或 Markdown。字段：review_id="REVIEW-${identity.teamId.replaceAll('.', '-')}-ARTIFACT-A${attempt}", team_id, review_scope="artifact", producer_agent_id, reviewer_agent_id, decision="PASS"或"FAIL", criteria_checked(array), findings(array), attempt=${attempt}。不得伪造 PASS。`;

const planReworkPrompt = `你是原队 Agent ${identity.teamId}，资产 ${identity.assetId}，版本 ${identity.assetVersion}。根据首次计划审查意见修订方案，以 attempt=2 重新提交。只输出合法 JSON，不要 Markdown。保持 phase="plan"，plan_id 以 A2 结尾，完整包含 objective、inputs、write_scope、steps、acceptance、criteria、evidence_plan、risks、execution_status="not_run"。不得变更 team_id、asset_id 或 asset_version。`;

const executePrompt = `你是原队 Agent ${identity.teamId}，资产 ${identity.assetId}，版本 ${identity.assetVersion}。只依据已通过的计划和 PlanStamp 施工。这是架构试点，不允许真实执行测试，execution_status 必须为 not_run。\n只输出合法 JSON，不要 Markdown。字段：execution_id="EXEC-${identity.teamId.replaceAll('.', '-')}-A1", team_id=${identity.teamId}, agent_id=${identity.teamId}, asset_id=${identity.assetId}, asset_version=${identity.assetVersion}, plan_id(来自计划), construction_record({summary,steps_completed,changes,verification}), artifact({type,summary,payload,evidence_refs}), acceptance(array), evidence(array), risks(array), execution_status="not_run"。不得声称测试通过。`;

const artifactReworkPrompt = `你是原队 Agent ${identity.teamId}。根据成品审查意见修订施工记录、成品和证据，重新提交。必须保持 execution_status="not_run"；不得伪造测试通过、PASS 或印章。只输出合法 JSON，结构必须与上一次执行结果一致，execution_id 以 A2 结尾，并保留 team_id、asset_id、asset_version、plan_id。`;

const nodes = [
  startNode(),
  llmNode('plan', `Team Agent ${identity.teamId} - Plan`, planPrompt, [inputSpec('query', 'start', 'query', '任务输入', true)], 'plan_result', '施工方案 JSON'),
  llmNode('plan_review_1', `Review ${identity.planReviewer} - A1`, planReviewPrompt(1), [
    inputSpec('plan_result', 'plan', 'plan_result', '待审查方案'),
    inputSpec('query', 'start', 'query', '任务上下文'),
  ], 'review_result', '方案审查 JSON'),
  codeNode('plan_gate_1', 'Plan Gate A1', [
    inputSpec('plan_result', 'plan', 'plan_result', '方案 JSON'),
    inputSpec('review_result', 'plan_review_1', 'review_result', '审查 JSON'),
    literalInput('attempt', '1', '当前尝试'),
    literalInput('retry_budget', '1', '总指挥预算'),
    literalInput('expected_team_id', identity.teamId, '期望队 ID'),
    literalInput('expected_asset_id', identity.assetId, '期望资产 ID'),
    literalInput('expected_asset_version', identity.assetVersion, '期望资产版本'),
    literalInput('expected_reviewer_id', identity.planReviewer, '独立审查者 ID'),
  ], [['gate_token', '门禁 token'], ['plan_stamp_json', '机器签发方案章'], ['plan_result_json', '规范化方案'], ['diagnostics', '诊断']], planGateCode),
  branchNode('plan_decision_1', 'Plan Gate A1 - PASS', 'plan_gate_1', '__GATE_PASS__'),
  branchNode('plan_retry_1', 'Plan Gate A1 - RETRY', 'plan_gate_1', '__GATE_RETRY__'),
  llmNode('plan_rework', `Team Agent ${identity.teamId} - Plan Rework`, planReworkPrompt, [
    inputSpec('plan_result', 'plan', 'plan_result', '原方案'),
    inputSpec('review_result', 'plan_review_1', 'review_result', '首次审查意见'),
    inputSpec('query', 'start', 'query', '任务上下文'),
  ], 'plan_result', '返工方案 JSON'),
  llmNode('plan_review_2', `Review ${identity.planReviewer} - A2`, planReviewPrompt(2), [
    inputSpec('plan_result', 'plan_rework', 'plan_result', '返工后方案'),
    inputSpec('review_result', 'plan_review_1', 'review_result', '首次审查意见'),
  ], 'review_result', '二次方案审查 JSON'),
  codeNode('plan_gate_2', 'Plan Gate A2', [
    inputSpec('plan_result', 'plan_rework', 'plan_result', '返工方案 JSON'),
    inputSpec('review_result', 'plan_review_2', 'review_result', '二次审查 JSON'),
    literalInput('attempt', '2', '当前尝试'),
    literalInput('retry_budget', '1', '总指挥预算'),
    literalInput('expected_team_id', identity.teamId, '期望队 ID'),
    literalInput('expected_asset_id', identity.assetId, '期望资产 ID'),
    literalInput('expected_asset_version', identity.assetVersion, '期望资产版本'),
    literalInput('expected_reviewer_id', identity.planReviewer, '独立审查者 ID'),
  ], [['gate_token', '门禁 token'], ['plan_stamp_json', '机器签发方案章'], ['plan_result_json', '规范化方案'], ['diagnostics', '诊断']], planGateCode),
  branchNode('plan_decision_2', 'Plan Gate A2 - PASS', 'plan_gate_2', '__GATE_PASS__'),
  branchNode('plan_blocked_2', 'Plan Gate A2 - BLOCKED', 'plan_gate_2', '__GATE_BLOCKED__'),
  codeNode('plan_join', 'Plan Branch Join', [
    inputSpec('gate_token_1', 'plan_gate_1', 'gate_token', 'A1 token', false),
    inputSpec('plan_stamp_1', 'plan_gate_1', 'plan_stamp_json', 'A1 方案章', false),
    inputSpec('plan_result_1', 'plan_gate_1', 'plan_result_json', 'A1 方案', false),
    inputSpec('gate_token_2', 'plan_gate_2', 'gate_token', 'A2 token', false),
    inputSpec('plan_stamp_2', 'plan_gate_2', 'plan_stamp_json', 'A2 方案章', false),
    inputSpec('plan_result_2', 'plan_gate_2', 'plan_result_json', 'A2 方案', false),
  ], [['gate_token', '合并后 token'], ['plan_stamp_json', '合并后方案章'], ['plan_result_json', '合并后方案'], ['diagnostics', '诊断']], planJoinCode),
  llmNode('execute', `Team Agent ${identity.teamId} - Execute`, executePrompt, [
    inputSpec('plan_result_json', 'plan_join', 'plan_result_json', '已通过方案 JSON'),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', '有效 PlanStamp'),
    inputSpec('query', 'start', 'query', '任务上下文'),
  ], 'execution_result', '施工记录与成品 JSON'),
  llmNode('artifact_review_1', `Review ${identity.artifactReviewer} - A1`, artifactReviewPrompt(1), [
    inputSpec('execution_result', 'execute', 'execution_result', '施工与成品 JSON'),
    inputSpec('plan_result_json', 'plan_join', 'plan_result_json', '已通过方案'),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', '有效 PlanStamp'),
  ], 'review_result', '成品审查 JSON'),
  codeNode('artifact_gate_1', 'Artifact Gate A1', [
    inputSpec('execution_result', 'execute', 'execution_result', '施工与成品 JSON'),
    inputSpec('review_result', 'artifact_review_1', 'review_result', '审查 JSON'),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', 'PlanStamp'),
    literalInput('attempt', '1', '当前尝试'),
    literalInput('retry_budget', '1', '总指挥预算'),
    literalInput('expected_team_id', identity.teamId, '期望队 ID'),
    literalInput('expected_asset_id', identity.assetId, '期望资产 ID'),
    literalInput('expected_asset_version', identity.assetVersion, '期望资产版本'),
    literalInput('expected_reviewer_id', identity.artifactReviewer, '独立审查者 ID'),
  ], [['gate_token', '门禁 token'], ['artifact_stamp_json', '机器签发成品章'], ['artifact_result_json', '规范化成品结果'], ['diagnostics', '诊断']], artifactGateCode),
  branchNode('artifact_decision_1', 'Artifact Gate A1 - PASS', 'artifact_gate_1', '__GATE_PASS__'),
  branchNode('artifact_retry_1', 'Artifact Gate A1 - RETRY', 'artifact_gate_1', '__GATE_RETRY__'),
  llmNode('artifact_rework', `Team Agent ${identity.teamId} - Artifact Rework`, artifactReworkPrompt, [
    inputSpec('execution_result', 'execute', 'execution_result', '原施工与成品'),
    inputSpec('review_result', 'artifact_review_1', 'review_result', '首次审查意见'),
    inputSpec('plan_result_json', 'plan_join', 'plan_result_json', '已通过方案'),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', '有效 PlanStamp'),
  ], 'execution_result', '返工成品 JSON'),
  llmNode('artifact_review_2', `Review ${identity.artifactReviewer} - A2`, artifactReviewPrompt(2), [
    inputSpec('execution_result', 'artifact_rework', 'execution_result', '返工后成品'),
    inputSpec('review_result', 'artifact_review_1', 'review_result', '首次审查意见'),
    inputSpec('plan_result_json', 'plan_join', 'plan_result_json', '已通过方案'),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', '有效 PlanStamp'),
  ], 'review_result', '二次成品审查 JSON'),
  codeNode('artifact_gate_2', 'Artifact Gate A2', [
    inputSpec('execution_result', 'artifact_rework', 'execution_result', '返工成品 JSON'),
    inputSpec('review_result', 'artifact_review_2', 'review_result', '二次审查 JSON'),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', 'PlanStamp'),
    literalInput('attempt', '2', '当前尝试'),
    literalInput('retry_budget', '1', '总指挥预算'),
    literalInput('expected_team_id', identity.teamId, '期望队 ID'),
    literalInput('expected_asset_id', identity.assetId, '期望资产 ID'),
    literalInput('expected_asset_version', identity.assetVersion, '期望资产版本'),
    literalInput('expected_reviewer_id', identity.artifactReviewer, '独立审查者 ID'),
  ], [['gate_token', '门禁 token'], ['artifact_stamp_json', '机器签发成品章'], ['artifact_result_json', '规范化成品结果'], ['diagnostics', '诊断']], artifactGateCode),
  branchNode('artifact_decision_2', 'Artifact Gate A2 - PASS', 'artifact_gate_2', '__GATE_PASS__'),
  branchNode('artifact_blocked_2', 'Artifact Gate A2 - BLOCKED', 'artifact_gate_2', '__GATE_BLOCKED__'),
  codeNode('artifact_join', 'Artifact Branch Join', [
    inputSpec('gate_token_1', 'artifact_gate_1', 'gate_token', 'A1 token', false),
    inputSpec('artifact_stamp_1', 'artifact_gate_1', 'artifact_stamp_json', 'A1 成品章', false),
    inputSpec('artifact_result_1', 'artifact_gate_1', 'artifact_result_json', 'A1 成品', false),
    inputSpec('gate_token_2', 'artifact_gate_2', 'gate_token', 'A2 token', false),
    inputSpec('artifact_stamp_2', 'artifact_gate_2', 'artifact_stamp_json', 'A2 成品章', false),
    inputSpec('artifact_result_2', 'artifact_gate_2', 'artifact_result_json', 'A2 成品', false),
    inputSpec('plan_result_json', 'plan_join', 'plan_result_json', '已通过方案', false),
    inputSpec('plan_stamp_json', 'plan_join', 'plan_stamp_json', '有效 PlanStamp', false),
  ], [['gate_token', '合并后 token'], ['final_output', '最终交付 JSON'], ['diagnostics', '诊断']], artifactJoinCode),
  endNode('success_end', '完成', 'artifact_join'),
  codeNode('blocked_result', 'Bounded Blocked Result', [
    inputSpec('plan_gate_token', 'plan_gate_2', 'gate_token', '计划 blocked token', false),
    inputSpec('artifact_gate_token', 'artifact_gate_2', 'gate_token', '成品 blocked token', false),
    literalInput('team_id', identity.teamId, '队 ID'),
    literalInput('asset_id', identity.assetId, '资产 ID'),
    literalInput('asset_version', identity.assetVersion, '资产版本'),
  ], [['gate_token', 'blocked token'], ['final_output', 'blocked JSON'], ['diagnostics', '诊断']], blockedResultCode),
  endNode('blocked_end', '阻断', 'blocked_result'),
  codeNode('invalid_result', 'Fail Closed Invalid Result', [], [['gate_token', 'invalid token'], ['final_output', 'invalid JSON'], ['diagnostics', '诊断']], invalidResultCode),
  endNode('invalid_end', '无效终止', 'invalid_result'),
];

const edges = [
  edge('start', 'plan'),
  edge('plan', 'plan_review_1'),
  edge('plan_review_1', 'plan_gate_1'),
  edge('plan_gate_1', 'plan_decision_1'),
  edge('plan_decision_1', 'plan_join', 'if'),
  edge('plan_decision_1', 'plan_retry_1', 'default'),
  edge('plan_retry_1', 'plan_rework', 'if'),
  edge('plan_retry_1', 'invalid_result', 'default'),
  edge('plan_rework', 'plan_review_2'),
  edge('plan_review_2', 'plan_gate_2'),
  edge('plan_gate_2', 'plan_decision_2'),
  edge('plan_decision_2', 'plan_join', 'if'),
  edge('plan_decision_2', 'plan_blocked_2', 'default'),
  edge('plan_blocked_2', 'blocked_result', 'if'),
  edge('plan_blocked_2', 'invalid_result', 'default'),
  edge('plan_join', 'execute'),
  edge('execute', 'artifact_review_1'),
  edge('artifact_review_1', 'artifact_gate_1'),
  edge('artifact_gate_1', 'artifact_decision_1'),
  edge('artifact_decision_1', 'artifact_join', 'if'),
  edge('artifact_decision_1', 'artifact_retry_1', 'default'),
  edge('artifact_retry_1', 'artifact_rework', 'if'),
  edge('artifact_retry_1', 'invalid_result', 'default'),
  edge('artifact_rework', 'artifact_review_2'),
  edge('artifact_review_2', 'artifact_gate_2'),
  edge('artifact_gate_2', 'artifact_decision_2'),
  edge('artifact_decision_2', 'artifact_join', 'if'),
  edge('artifact_decision_2', 'artifact_blocked_2', 'default'),
  edge('artifact_blocked_2', 'blocked_result', 'if'),
  edge('artifact_blocked_2', 'invalid_result', 'default'),
  edge('artifact_join', 'success_end'),
  edge('blocked_result', 'blocked_end'),
  edge('invalid_result', 'invalid_end'),
];

const resourceId = randomUUID();
const description = 'V7 bounded team review pilot: one real AgentStudio team identity; independent plan review and machine-issued PlanStamp; execution; independent artifact review and machine-issued ArtifactStamp; one rework per stage; explicit blocked and invalid terminals; tests remain not_run.';
const oldIds = [templateWorkflow.resource_id, templateWorkflow.metadata?.id, templateWorkflow.dsl?.id].filter(Boolean);
const rebase = (value) => typeof value === 'string' ? oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value) : value;
const workflow = {
  ...templateWorkflow,
  resource_id: resourceId,
  resource_name: OUTPUT_NAME,
  dsl: {
    ...templateWorkflow.dsl,
    id: resourceId,
    name: OUTPUT_NAME,
    description,
    nodes,
    edges,
    layouts: Object.fromEntries(nodes.map((node, index) => [node.id, { x: index * 280, y: node.id.includes('review') || node.id.includes('rework') ? 220 : 0 }])),
    configs: templateWorkflow.dsl.configs ?? {},
    comments: {},
  },
  metadata: {
    ...templateWorkflow.metadata,
    id: resourceId,
    name: OUTPUT_NAME,
    code: OUTPUT_NAME,
    description,
    trace_id: resourceId,
    dsl_path: rebase(templateWorkflow.metadata?.dsl_path),
    ir_path: rebase(templateWorkflow.metadata?.ir_path),
    created_at: Date.now(),
    updated_at: Date.now(),
    published_at: 0,
    deploy_wf_version: 0,
    last_version_id: '',
    test_status: 0,
  },
};
modelLine.parents = [resourceId];

await mkdir(ROOT, { recursive: true });
await writeFile(OUTPUT, [workflow, providerLine, modelLine].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
const manifest = {
  schemaVersion: 'agentarts-v7-team-review-pilot-manifest/v1',
  generatedAt: new Date().toISOString(),
  workflowName: OUTPUT_NAME,
  resourceId,
  file: `${OUTPUT_NAME}.jsonl`,
  team,
  truthBoundary: 'Local/importable workflow topology only until a real AgentArts version is submitted and invoked. LLM nodes carry the team identity; the platform palette has no native Agent node.',
  retryBudget: { plan: 1, artifact: 1 },
  terminalStates: ['passed', 'blocked', 'invalid'],
};
await writeFile(PILOT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(OUTPUT);
