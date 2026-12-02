import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const inputPath = process.argv[2] ?? resolve(
  'docs/competition/evidence/bounded-stage-execution/beautification-three-team-workflow-details.json',
);
const outputPath = process.argv[3] ?? resolve(
  'docs/competition/evidence/bounded-stage-execution/four-department-stage-pilot-draft.json',
);

const workflow = JSON.parse(await readFile(inputPath, 'utf8'));
const clone = (value) => structuredClone(value);
const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
const executionModel = {
  model_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
  model_name: 'deepseek-v4.1-flash',
  model_type: 'LLM',
  model_deployment_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
  auth_id: 'cbef440a-4aa2-46e2-85bb-87b1cc0c3762',
};
const reference = (nodeId) => ({
  type: 'ref',
  content: { ref_node_id: nodeId, ref_var_name: 'raw_output', source: 'user' },
});
const referenceVariable = (nodeId, variableName, source = 'user') => ({
  type: 'ref',
  content: { ref_node_id: nodeId, ref_var_name: variableName, source },
});
const input = (name, nodeId, description) => ({
  name,
  type: 'string',
  description,
  required: true,
  source: 'user',
  reflection: false,
  value: reference(nodeId),
});
const startInput = (name) => {
  const item = input(name, 'node_start', '用户任务输入');
  item.value = referenceVariable('node_start', name, 'system');
  return item;
};
const output = (name, description) => ({
  name,
  type: 'string',
  description,
  required: true,
  source: 'user',
  reflection: false,
  value: { type: 'generated', default: '', hint: '' },
});

const teams = [
  { key: 'Frontend', id: 'development.frontend', focus: '页面结构、组件路由、状态和接口对接' },
  { key: 'Backend', id: 'development.backend', focus: 'API、业务逻辑、鉴权、校验和日志' },
  { key: 'Database', id: 'development.database', focus: '数据模型、约束、迁移和索引' },
  { key: 'Test', id: 'quality.test', focus: '测试计划、边界用例、兼容性和可复现证据' },
  { key: 'Optimization', id: 'quality.optimization', focus: '性能预算、测量方案和优化建议' },
  { key: 'Security', id: 'quality.security', focus: '输入安全、鉴权边界、限流和依赖风险' },
  { key: 'Deployment', id: 'maintenance.deployment', focus: '构建、环境、发布准备和回滚方案' },
  { key: 'Operations', id: 'maintenance.operations', focus: '日志、监控、告警和可用性方案' },
  { key: 'Iteration', id: 'maintenance.iteration', focus: '反馈分类、缺陷责任和版本迭代计划' },
];

const stampCode = (key) => key.toUpperCase();
const strictOutput =
  '输出约束（最高优先级）：只输出一个严格合法的 JSON 对象；禁止 Markdown 代码围栏、注释、前后说明或省略号；字符串内双引号必须正确转义；不得中途截断。无法完成时也必须输出完整 JSON，并用 __GATE_RETRY__ 与缺口说明表示失败。';
const tokenBudget = { plan: 4000, planReview: 2400, execute: 8000, artifactReview: 3200 };

function createTeam(team, index) {
  const prefix = `node_stage4_team_${index}`;
  const ids = Object.fromEntries(
    ['plan', 'planReview', 'execute', 'artifactReview'].map((part) => [
      part,
      `${prefix}_${part}`,
    ]),
  );
  const stamp = stampCode(team.key, team.id);
  const planStamp = `PS-${stamp}-DEMO-1`;
  const artifactStamp = `AS-${stamp}-DEMO-1`;
  const templates = {
    plan: byId.get('node_1795717634423'),
    planReview: byId.get('node_1795717644785'),
    execute: byId.get('node_1795717466219'),
    artifactReview: byId.get('node_1795717645140'),
  };
  for (const template of Object.values(templates)) {
    if (!template) throw new Error('missing three-team LLM node template');
  }

  const definitions = [
    {
      key: 'plan',
      name: `${team.key}_Plan`,
      source: 'node_start',
      inputName: 'query',
      prompt: `你是 AgentTeam-V7 ${team.id} 的 Plan Agent。根据 query 制定 ${team.focus} 的施工方案，不得执行测试、部署或联系用户。只输出紧凑 JSON：stage='team_plan_review', team_id='${team.id}', agent_id='${team.id}', construction_plan={steps,acceptance}, attempt=1, execution_status='not_run'。${strictOutput}`,
    },
    {
      key: 'planReview',
      name: `${team.key}_PlanReview`,
      source: ids.plan,
      inputName: 'query',
      prompt: `你是独立 Review Agent review.team.${team.id}.plan，审查 ${team.id} 的施工方案。不得生产或修改产物。只输出紧凑 JSON：stage='team_plan_review', team_id='${team.id}', decision='__GATE_PASS__'或'__GATE_RETRY__', reviewer_id='review.team.${team.id}.plan', plan_stamp_id='${planStamp}', criteria_all_passed, reasons, execution_status='not_run'。${strictOutput}`,
    },
    {
      key: 'execute',
      name: `${team.key}_Execute`,
      source: ids.planReview,
      inputName: 'query',
      prompt: `你是 ${team.id} 的 Execute Agent。query 是独立方案审查结果。只在 decision='__GATE_PASS__' 且 plan_stamp_id='${planStamp}' 时制定 ${team.focus} 的施工记录和设计级交付物。artifact 必须完整覆盖本队职责，不得用省略号或“详见上文”。只输出紧凑 JSON：stage='team_execute_artifact_review', team_id='${team.id}', agent_id='${team.id}', plan_stamp_id='${planStamp}', construction_record, artifact, execution_status='not_run', tests='not_run', deploy='none'。不得声称真实测试、部署或哈希已执行。${strictOutput}`,
    },
    {
      key: 'artifactReview',
      name: `${team.key}_ArtifactReview`,
      source: ids.execute,
      inputName: 'query',
      prompt: `你是独立 Review Agent review.team.${team.id}.artifact，审查 ${team.id} 的施工记录和设计级交付物，不得生产或修复。只输出紧凑 JSON：stage='team_execute_artifact_review', team_id='${team.id}', decision='__GATE_PASS__'或'__GATE_RETRY__', reviewer_id='review.team.${team.id}.artifact', plan_stamp_id='${planStamp}', artifact_stamp_id='${artifactStamp}', criteria_all_passed, reasons, execution_status='not_run'。${strictOutput}`,
    },
  ];

  return definitions.map((definition) => {
    const node = clone(templates[definition.key]);
    node.id = ids[definition.key];
    node.name = definition.name;
    node.inputs = [
      definition.source === 'node_start'
        ? startInput(definition.inputName)
        : input(definition.inputName, definition.source, '上游治理输入'),
    ];
    node.configs = {
      ...node.configs,
      system_prompt: definition.prompt,
      template_content: '{{query}}',
      isDefaultName: false,
      enable_thinking: false,
      max_tokens: tokenBudget[definition.key],
    };
    return node;
  });
}

function departmentIntegrationId(departmentId) {
  return departmentId === 'development'
    ? 'node_1796099174302'
    : `node_stage4_${departmentId}_integration`;
}

function departmentIntegration(departmentId, label, teamIndexes, template) {
  const id = departmentIntegrationId(departmentId);
  const departmentTeams = teamIndexes.map((index) => teams[index]);
  const node = clone(template);
  node.id = id;
  node.name = `${label}_Integration`;
  node.inputs = departmentTeams.map((team, index) =>
    input(
      `team_${index + 1}`,
      `node_stage4_team_${teamIndexes[index]}_artifactReview`,
      `${team.id} 成品审查 JSON`,
    ),
  );
  node.configs = {
    ...node.configs,
    isDefaultName: false,
    enable_thinking: false,
    max_tokens: 5000,
    template_content: node.inputs.map((item) => `${item.name}: {{${item.name}}}`).join('\n'),
    system_prompt: `你是 ${departmentId} 部门的 Department Integration Agent，不自审。只聚合三队 decision 均为 __GATE_PASS__ 且 plan_stamp_id/artifact_stamp_id 完整的输入。闭合跨队设计级契约，未执行的真实验证必须写入 verification_backlog。只输出紧凑 JSON：stage='department_integration', department_id='${departmentId}', integrator_id='integration.${departmentId}', candidate_decision='__GATE_PASS__'或'__GATE_INVALID__', input_reviews, integration_artifact, consistency_checks, verification_backlog, unresolved_risks, execution_status='not_run'。不得声称真实测试、部署或哈希。${strictOutput}`,
  };
  return node;
}

function departmentReview(departmentId, label, template) {
  const node = clone(template);
  node.id = `node_stage4_${departmentId}_review`;
  node.name = `${label}_IntegrationReview`;
  node.inputs = [input('query', departmentIntegrationId(departmentId), '部门整合 JSON')];
  node.configs = {
    ...node.configs,
    isDefaultName: false,
    enable_thinking: false,
    max_tokens: 4000,
    template_content: '{{query}}',
    system_prompt: departmentReviewPrompt(departmentId),
  };
  return node;
}

function departmentReviewPrompt(departmentId) {
  return `你是独立 Integration Review Agent review.${departmentId}.integration，不参与生产或修复。query 是 ${departmentId} 部门整合 JSON。只有三队 input_reviews 全部 PASS、各队 plan/artifact 戳完整、consistency_checks 已闭合、execution_status='not_run' 时才 PASS。只输出紧凑 JSON：stage='department_integration_review', department_id='${departmentId}', decision='__GATE_PASS__'或'__GATE_RETRY__', reviewer_id='review.${departmentId}.integration', integration_stamp_id='IS-${departmentId.toUpperCase()}-DEMO-1', input_plan_stamp_ids, input_artifact_stamp_ids, criteria_all_passed, reasons, verification_backlog, unresolved_risks, execution_status='not_run'。控制输出长度：reasons 最多 4 条且每条不超过 100 字；verification_backlog 最多 5 项；unresolved_risks 最多 3 项；禁止复述输入全文或生成额外审计章节。${strictOutput}`;
}

const newNodes = teams.flatMap(createTeam);
const integrationTemplate = byId.get('node_llm');
const reviewTemplate = byId.get('node_1795717656550');
const departments = [
  ['development', 'Development', [0, 1, 2]],
  ['quality', 'Quality', [3, 4, 5]],
  ['maintenance', 'Maintenance', [6, 7, 8]],
];
for (const [departmentId, label, indexes] of departments) {
  newNodes.push(departmentIntegration(departmentId, label, indexes, integrationTemplate));
  newNodes.push(departmentReview(departmentId, label, reviewTemplate));
}

const projectGate = clone(temporaryCodeTemplate());
projectGate.id = 'node_1796099954218';
projectGate.name = 'Project_Department_Evidence_Gate';
projectGate.inputs = [
  input('beautification', 'node_1795717656550', '美化部审查 JSON'),
  ...departments.map(([departmentId, label]) =>
    input(departmentId, `node_stage4_${departmentId}_review`, `${label} 部审查 JSON`),
  ),
];
projectGate.outputs = [
  output('gate_token', '确定性部门齐全性门禁 token'),
  output('validated_inputs', '通过校验的四部门原始审查 JSON'),
  output('diagnostics', '缺部门、错误戳或无效证据说明'),
];
projectGate.configs = {
  code: `import json\n\n\ndef parse_payload(value):\n    if isinstance(value, dict):\n        return value\n    if not isinstance(value, str) or not value.strip():\n        raise ValueError('empty input')\n    text = value.strip()\n    if text.startswith('\`\`\`'):\n        lines = text.splitlines()\n        if lines and lines[-1].strip() == '\`\`\`':\n            lines = lines[1:-1]\n        else:\n            lines = lines[1:]\n        text = '\\n'.join(lines).strip()\n    start = text.find('{')\n    if start < 0:\n        raise ValueError('json object not found')\n    item, _ = json.JSONDecoder().raw_decode(text[start:])\n    if not isinstance(item, dict):\n        raise ValueError('json root must be object')\n    return item\n\n\ndef main(args: dict) -> dict:\n    expected = {\n        'beautification': 'IS-BEAUTIFICATION-DEMO-1',\n        'development': 'IS-DEVELOPMENT-DEMO-1',\n        'quality': 'IS-QUALITY-DEMO-1',\n        'maintenance': 'IS-MAINTENANCE-DEMO-1',\n    }\n    validated = {}\n    errors = []\n    for department, stamp in expected.items():\n        raw = args.get(department)\n        if not isinstance(raw, (str, dict)) or not raw:\n            errors.append('missing:' + department)\n            continue\n        try:\n            item = parse_payload(raw)\n        except Exception:\n            errors.append('invalid_json:' + department)\n            continue\n        if item.get('stage') != 'department_integration_review':\n            errors.append('wrong_stage:' + department)\n        if item.get('department_id') != department:\n            errors.append('wrong_department:' + department)\n        if item.get('reviewer_id') != 'review.' + department + '.integration':\n            errors.append('wrong_reviewer:' + department)\n        if item.get('decision') != '__GATE_PASS__' or item.get('criteria_all_passed') is not True:\n            errors.append('not_passed:' + department)\n        if item.get('integration_stamp_id') != stamp:\n            errors.append('wrong_stamp:' + department)\n        if not isinstance(item.get('input_plan_stamp_ids'), list) or len(item.get('input_plan_stamp_ids')) < 3:\n            errors.append('missing_plan_stamps:' + department)\n        if not isinstance(item.get('input_artifact_stamp_ids'), list) or len(item.get('input_artifact_stamp_ids')) < 3:\n            errors.append('missing_artifact_stamps:' + department)\n        if item.get('execution_status') != 'not_run':\n            errors.append('unexpected_execution:' + department)\n        validated[department] = item\n    return {\n        'gate_token': '__GATE_PASS__' if not errors else '__GATE_INVALID__',\n        'validated_inputs': json.dumps(validated, ensure_ascii=False) if not errors else '{}',\n        'diagnostics': json.dumps(errors, ensure_ascii=False),\n    }\n`,
  isDefaultName: false,
  exec_env: 'local',
};
newNodes.push(projectGate);

const projectIntegration = byId.get('node_1796054535035');
projectIntegration.id = 'node_stage4_project_integration';
projectIntegration.name = 'Four_Department_Project_Integration';
projectIntegration.inputs = [input('validated_inputs', projectGate.id, 'Code 已验证四部门审查 JSON')];
projectIntegration.inputs[0].value = referenceVariable(projectGate.id, 'validated_inputs');
projectIntegration.configs = {
  ...projectIntegration.configs,
  isDefaultName: false,
  enable_thinking: false,
  max_tokens: 1800,
  template_content: '{{validated_inputs}}',
  system_prompt: `你是 Integration Department 的项目整合操作员。输入是 Code 节点已验证的四部门审查 JSON。保留每部 decision、reviewer_id、integration_stamp_id、verification_backlog 和 unresolved_risks。缺任一部门或 Code 未通过时不得生成项目交付。只输出紧凑 JSON：stage='project_assembly_final_validation', integrator_id='integration.project', department_inputs={beautification,development,quality,maintenance}, project_artifact={status:'ready_for_project_review',stamp_id:'PI-FOUR-DEPT-DEMO-1'}, artifact_hash='not_provided', verification_backlog, unresolved_risks, execution_status='not_run'。`,
};
const projectReview = byId.get('node_1796054535373');
projectReview.id = 'node_stage4_project_review';
projectReview.name = 'Four_Department_Project_IntegrationReview';
projectReview.inputs = [input('query', projectIntegration.id, '四部门项目整合 JSON')];
projectReview.configs = {
  ...projectReview.configs,
  isDefaultName: false,
  enable_thinking: false,
  max_tokens: 1600,
  template_content: '{{query}}',
  system_prompt: `你是独立 Project Integration Review Agent review.project.integration，不生产或修复。只验证 Code 已提供的四部门部门级 PASS 及 IntegrationStamp：IS-BEAUTIFICATION-DEMO-1、IS-DEVELOPMENT-DEMO-1、IS-QUALITY-DEMO-1、IS-MAINTENANCE-DEMO-1。只输出紧凑 JSON：stage='project_assembly_final_validation', decision='__GATE_PASS__'或'__GATE_RETRY__', reviewer_id='review.project.integration', project_integration_stamp_id='PIS-FOUR-DEPT-DEMO-1', input_project_artifact_stamp_id='PI-FOUR-DEPT-DEMO-1', department_inputs, criteria_all_passed, reasons, verification_backlog, unresolved_risks, execution_status='not_run'。`,
};
const commander = byId.get('node_1796054833619');
commander.id = 'node_stage4_commander';
commander.name = 'Four_Department_Commander_FinalValidation';
commander.inputs = [input('query', projectReview.id, '独立项目整合审查 JSON')];
commander.configs = {
  ...commander.configs,
  isDefaultName: false,
  enable_thinking: false,
  max_tokens: 1600,
  template_content: '{{query}}',
  system_prompt: `你是唯一可面向用户的 Commander。只验证独立项目整合审查；不得补签缺失印章或声称真实测试、部署或 AgentOps trace。必须存在四部门部门级 PASS 和各自 IntegrationStamp。只输出紧凑 JSON：stage='commander_final_validation', commander_id='commander', decision='__GATE_PASS__'或'__GATE_BLOCKED__', reviewed_project_integration_stamp_id='PIS-FOUR-DEPT-DEMO-1', validated_departments=['beautification','development','quality','maintenance'], final_artifact_hash='not_provided', topology_validation='passed', runtime_validation='not_run', verification_backlog, unresolved_risks, execution_status='not_run'。`,
};
const end = byId.get('node_end');
end.inputs = end.inputs.map((item) => ({ ...item, value: reference(commander.id) }));

const baseIds = new Set([
  'node_start',
  ...['1795717634423', '1795717644785', '1795717466219', '1795717645140', '1796059200001', '1796059200002', '1796059200003', '1796059200004', '1796059200005', '1796059200006', '1796059200007', '1796059200008'].map((id) => `node_${id}`),
  'node_llm',
  'node_1795717656550',
]);
const preservedNodes = workflow.nodes.filter((node) => baseIds.has(node.id));
const nodes = [...preservedNodes, ...newNodes, projectIntegration, projectReview, commander, end];
for (const node of nodes) {
  if (node.type !== 'LLM') continue;
  const configs = node.configs;
  if (!configs || typeof configs.system_prompt !== 'string') continue;
  if (!configs.system_prompt.includes('输出约束（最高优先级）')) {
    configs.system_prompt = `${configs.system_prompt}\n${strictOutput}`;
  }
  if (/_Execute$/.test(node.name)) configs.max_tokens = 8000;
  else if (/_Plan$/.test(node.name)) configs.max_tokens = 4000;
  else if (/_PlanReview$/.test(node.name)) configs.max_tokens = 2400;
  else if (/_ArtifactReview$/.test(node.name)) configs.max_tokens = 3200;
  else if (/_Integration$/.test(node.name)) configs.max_tokens = 5000;
  else if (/_IntegrationReview$/.test(node.name)) configs.max_tokens = 5000;
  else if (/Commander/.test(node.name)) configs.max_tokens = 1800;
}
const beautificationReview = nodes.find((node) => node.id === 'node_1795717656550');
if (beautificationReview) {
  beautificationReview.inputs = [input('query', 'node_llm', '部门整合 JSON')];
  beautificationReview.configs = {
    ...beautificationReview.configs,
    isDefaultName: false,
    enable_thinking: false,
    max_tokens: 4000,
    template_content: '{{query}}',
    system_prompt: departmentReviewPrompt('beautification'),
  };
}
const edges = workflow.edges.filter(
  (edge) => baseIds.has(edge.source) && baseIds.has(edge.target),
);
const edge = (source, target) => ({ source, target, exception_branch: false });
edges.push(edge('node_1795717656550', projectGate.id));
for (const [index] of teams.entries()) {
  const prefix = `node_stage4_team_${index}`;
  edges.push(edge(`${prefix}_plan`, `${prefix}_planReview`));
  edges.push(edge(`${prefix}_planReview`, `${prefix}_execute`));
  edges.push(edge(`${prefix}_execute`, `${prefix}_artifactReview`));
}
for (const teamIndex of departments[0][2]) {
  edges.push(edge('node_1795717656550', `node_stage4_team_${teamIndex}_plan`));
}
for (const [departmentIndex, [departmentId, , indexes]] of departments.entries()) {
  const integrationId = departmentIntegrationId(departmentId);
  for (const index of indexes) {
    edges.push(edge(`node_stage4_team_${index}_artifactReview`, integrationId));
  }
  edges.push(edge(integrationId, `node_stage4_${departmentId}_review`));
  const reviewId = `node_stage4_${departmentId}_review`;
  const nextDepartment = departments[departmentIndex + 1];
  if (nextDepartment) {
    for (const teamIndex of nextDepartment[2]) {
      edges.push(edge(reviewId, `node_stage4_team_${teamIndex}_plan`));
    }
  } else {
    edges.push(edge(reviewId, projectGate.id));
  }
}
edges.push(edge(projectGate.id, projectIntegration.id));
edges.push(edge(projectIntegration.id, projectReview.id));
edges.push(edge(projectReview.id, commander.id));
edges.push(edge(commander.id, end.id));

const layouts = {};
for (const [index, team] of teams.entries()) {
  const row = index < 3 ? index : index < 6 ? index - 3 : index - 6;
  const band = Math.floor(index / 3);
  const y = band * 800 + row * 180;
  for (const [column, part] of ['plan', 'planReview', 'execute', 'artifactReview'].entries()) {
    layouts[`node_stage4_team_${index}_${part}`] = { x: column * 400, y };
  }
  const departmentId = teams[index].id.split('.')[0];
  layouts[departmentIntegrationId(departmentId)] = { x: 1750, y: band * 800 + 180 };
  layouts[`node_stage4_${departmentId}_review`] = { x: 2100, y: band * 800 + 180 };
}
Object.assign(layouts, {
  node_start: { x: -450, y: 1200 },
  node_llm: { x: 1750, y: 180 },
  node_1795717656550: { x: 2100, y: 180 },
  [projectGate.id]: { x: 2500, y: 1200 },
  [projectIntegration.id]: { x: 2900, y: 1200 },
  [projectReview.id]: { x: 3300, y: 1200 },
  [commander.id]: { x: 3700, y: 1200 },
  [end.id]: { x: 4100, y: 1200 },
});
for (const id of ['1795717634423', '1795717644785', '1795717466219', '1795717645140']) {
  layouts[`node_${id}`] = { x: (Number(id.slice(-1)) || 0) * 400, y: 0 };
}
for (const [offset, id] of ['1796059200001', '1796059200002', '1796059200003', '1796059200004'].entries()) {
  layouts[id] = { x: offset * 400, y: 180 };
}
for (const [offset, id] of ['1796059200005', '1796059200006', '1796059200007', '1796059200008'].entries()) {
  layouts[id] = { x: offset * 400, y: 360 };
}

const result = {
  ...workflow,
  name: 'AgentTeam-V7-Bounded-Four-Department-Pilot-Native',
  description: 'LEGACY TEMPLATE ONLY — do not execute. The project-level tail predates the fail-closed branch and deterministic final gate and has been retired in favour of project-assembly.json. The serviceable team/reviewer nodes remain in this file only as a generation template. Console role nodes only; not deployed; runtime validation not_run.',
  legacy: {
    status: 'retired',
    reason:
      'The project-level tail lacks a fail-closed blocked branch and a deterministic final Commander gate.',
    replacement: 'docs/competition/evidence/bounded-stage-execution/four-department-stages/project-assembly.json',
  },
  nodes,
  edges,
  layouts,
};
result.configs = {
  ...(result.configs ?? {}),
  default_model: {
    model: executionModel.model_deployment_id,
    model_deployment_id: executionModel.model_deployment_id,
    model_name: executionModel.model_name,
    model_type: executionModel.model_type,
    openai: 'openai',
  },
  default_model_switch: false,
};
result.nodes.forEach((node) => {
  if (node.configs && node.type === 'LLM') {
    node.configs.isDefaultName = false;
    node.configs.model = clone(persistedModelTemplate());
  }
});
await mkdir(resolve(outputPath, '..'), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
console.log(`${outputPath}: ${nodes.length} nodes, ${edges.length} edges`);

function temporaryCodeTemplate() {
  return {
    id: 'code-template',
    name: '代码',
    type: 'Code',
    inputs: [],
    outputs: [],
    configs: { code: 'def main(args: dict) -> dict:\n    return {}\n', isDefaultName: false, exec_env: 'local' },
  };
}

function persistedModelTemplate() {
  return executionModel;
}
