import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve(
  'docs/competition/evidence/bounded-stage-execution/four-department-stage-pilot-draft.json',
);
const outputDir = resolve(
  'docs/competition/evidence/bounded-stage-execution/four-department-stages',
);
const base = JSON.parse(await readFile(source, 'utf8'));
const byId = new Map(base.nodes.map((node) => [node.id, node]));
const clone = (value) => structuredClone(value);
const executionModel = {
  model_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
  model_name: 'deepseek-v4.1-flash',
  model_type: 'LLM',
  model_deployment_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
  auth_id: 'cbef440a-4aa2-46e2-85bb-87b1cc0c3762',
};
const edge = (sourceId, targetId, branch) => ({
  source: sourceId,
  target: targetId,
  exception_branch: false,
  ...(branch ? { branch } : {}),
});
const ref = (nodeId, variableName) => ({
  type: 'ref',
  content: { ref_node_id: nodeId, ref_var_name: variableName, source: 'user' },
});
const inputSpec = (name, nodeId, variableName, description, required = true) => ({
  name,
  type: 'string',
  description,
  required,
  source: 'user',
  reflection: false,
  value: ref(nodeId, variableName),
});
const outputSpec = (name, description) => ({
  name,
  type: 'string',
  description,
  required: true,
  source: 'user',
  reflection: false,
  value: { default: '', type: 'generated', hint: '' },
});

function codeNode(id, name, inputs, outputs, code) {
  return {
    id,
    name,
    type: 'Code',
    inputs,
    outputs: outputs.map(([outputName, description]) =>
      outputSpec(outputName, description),
    ),
    configs: { code, isDefaultName: false, exec_env: 'local' },
  };
}

function branchNode(id, name, sourceNodeId, token) {
  return {
    id,
    name,
    type: 'Branch',
    configs: { isDefaultName: false },
    branches: [
      {
        id: 'if',
        configs: {
          logic: 'and',
          conditions: [
            {
              operator: 'contain',
              left: {
                name: '',
                type: 'string',
                description: '',
                required: true,
                source: 'user',
                reflection: false,
                value: ref(sourceNodeId, 'gate_token'),
              },
              right: {
                description: '',
                name: '',
                required: false,
                source: 'user',
                refWithout: false,
                value: { type: 'literal', content: token, hint: '' },
              },
            },
          ],
        },
      },
      { id: 'default' },
    ],
  };
}

function applyExecutionModel(workflow) {
  workflow.configs = {
    ...(workflow.configs ?? {}),
    default_model: {
      model: executionModel.model_deployment_id,
      model_deployment_id: executionModel.model_deployment_id,
      model_name: executionModel.model_name,
      model_type: executionModel.model_type,
      openai: 'openai',
    },
    default_model_switch: false,
  };
  for (const node of workflow.nodes) {
    if (node.type === 'LLM') {
      node.configs = {
        ...(node.configs ?? {}),
        model: clone(executionModel),
      };
    }
  }
  return workflow;
}

const departments = [
  {
    id: 'beautification',
    label: 'Beautification',
    teams: ['UI', 'UX', 'Visual'],
    integrationId: 'node_llm',
    reviewId: 'node_1795717656550',
  },
  {
    id: 'development',
    label: 'Development',
    teams: ['Frontend', 'Backend', 'Database'],
    integrationId: 'node_1796099174302',
    reviewId: 'node_stage4_development_review',
  },
  {
    id: 'quality',
    label: 'Quality',
    teams: ['Test', 'Optimization', 'Security'],
    integrationId: 'node_stage4_quality_integration',
    reviewId: 'node_stage4_quality_review',
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    teams: ['Deployment', 'Operations', 'Iteration'],
    integrationId: 'node_stage4_maintenance_integration',
    reviewId: 'node_stage4_maintenance_review',
  },
];

const expectedDepartmentEvidence = Object.fromEntries(
  departments.map((department) => [
    department.id,
    {
      stamp: `IS-${department.id.toUpperCase()}-DEMO-1`,
      planStamps: department.teams.map((team) => `PS-${team.toUpperCase()}-DEMO-1`),
      artifactStamps: department.teams.map((team) => `AS-${team.toUpperCase()}-DEMO-1`),
    },
  ]),
);

const projectGateCode = String.raw`import json

EXPECTED = ${JSON.stringify(expectedDepartmentEvidence, null, 4)}


def invalid(errors):
    return {
        'gate_token': '__GATE_INVALID__',
        'validated_inputs': '{}',
        'diagnostics': json.dumps(errors, ensure_ascii=False),
    }


def parse_payload(value):
    if isinstance(value, dict):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ValueError('empty input')
    text = value.strip()
    mark = chr(96) * 3
    if text.startswith(mark):
        lines = text.splitlines()
        if lines and lines[-1].strip() == mark:
            lines = lines[1:-1]
        else:
            lines = lines[1:]
        text = '\n'.join(lines).strip()
    start = text.find('{')
    if start < 0:
        raise ValueError('json object not found')
    item, _ = json.JSONDecoder().raw_decode(text[start:])
    if not isinstance(item, dict):
        raise ValueError('json root must be object')
    return item


def same_stamp_set(value, expected):
    if not isinstance(value, list) or len(value) != len(expected):
        return False
    if any(not isinstance(item, str) or not item.strip() for item in value):
        return False
    return sorted(value) == sorted(expected)


def main(args: dict) -> dict:
    try:
        payload = parse_payload(args.get('query'))
    except Exception:
        return invalid(['invalid_query'])

    validated = {}
    errors = []
    for department, spec in EXPECTED.items():
        raw = payload.get(department)
        if not isinstance(raw, (str, dict)) or not raw:
            errors.append('missing:' + department)
            continue
        try:
            item = parse_payload(raw)
        except Exception:
            errors.append('invalid_json:' + department)
            continue

        local = []
        if item.get('stage') != 'department_integration_review':
            local.append('wrong_stage')
        if item.get('department_id') != department:
            local.append('wrong_department')
        if item.get('reviewer_id') != 'review.' + department + '.integration':
            local.append('wrong_reviewer')
        if item.get('decision') != '__GATE_PASS__' or item.get('criteria_all_passed') is not True:
            local.append('not_passed')
        if item.get('integration_stamp_id') != spec['stamp']:
            local.append('wrong_stamp')
        if not same_stamp_set(item.get('input_plan_stamp_ids'), spec['planStamps']):
            local.append('wrong_plan_stamps')
        if not same_stamp_set(item.get('input_artifact_stamp_ids'), spec['artifactStamps']):
            local.append('wrong_artifact_stamps')
        if not isinstance(item.get('verification_backlog'), list):
            local.append('invalid_verification_backlog')
        if not isinstance(item.get('unresolved_risks'), list):
            local.append('invalid_unresolved_risks')
        if item.get('execution_status') != 'not_run':
            local.append('unexpected_execution')

        if local:
            errors.extend(department + ':' + error for error in local)
        else:
            validated[department] = item

    if errors:
        return invalid(errors)
    return {
        'gate_token': '__GATE_PASS__',
        'validated_inputs': json.dumps(validated, ensure_ascii=False),
        'diagnostics': '[]',
    }
`;

const gateBlockedCode = String.raw`import json


def parse_diagnostics(value):
    if isinstance(value, list):
        return value
    if not isinstance(value, str) or not value.strip():
        return []
    try:
        item = json.loads(value)
        return item if isinstance(item, list) else [str(item)]
    except Exception:
        return [value]


def main(args: dict) -> dict:
    token = args.get('gate_token') or '__GATE_INVALID__'
    diagnostics = parse_diagnostics(args.get('diagnostics'))
    payload = {
        'stage': 'project_assembly_final_validation',
        'decision': '__GATE_BLOCKED__',
        'gate_token': token,
        'diagnostics': diagnostics,
        'execution_status': 'not_run',
    }
    return {
        'gate_token': token,
        'final_output': json.dumps(payload, ensure_ascii=False),
        'diagnostics': json.dumps(diagnostics, ensure_ascii=False),
    }
`;

const finalGateCode = String.raw`import json

EXPECTED_DEPARTMENTS = ['beautification', 'development', 'quality', 'maintenance']
EXPECTED_PROJECT_STAMP = 'PIS-FOUR-DEPT-DEMO-1'
EXPECTED_PROJECT_ARTIFACT_STAMP = 'PI-FOUR-DEPT-DEMO-1'


def parse_payload(value):
    if isinstance(value, dict):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ValueError('empty input')
    text = value.strip()
    mark = chr(96) * 3
    if text.startswith(mark):
        lines = text.splitlines()
        if lines and lines[-1].strip() == mark:
            lines = lines[1:-1]
        else:
            lines = lines[1:]
        text = '\n'.join(lines).strip()
    start = text.find('{')
    if start < 0:
        raise ValueError('json object not found')
    item, _ = json.JSONDecoder().raw_decode(text[start:])
    if not isinstance(item, dict):
        raise ValueError('json root must be object')
    return item


def blocked(reasons):
    payload = {
        'stage': 'project_assembly_final_validation',
        'decision': '__GATE_BLOCKED__',
        'reasons': reasons,
        'execution_status': 'not_run',
    }
    return {
        'decision': '__GATE_BLOCKED__',
        'final_output': json.dumps(payload, ensure_ascii=False),
        'diagnostics': json.dumps(reasons, ensure_ascii=False),
    }


def main(args: dict) -> dict:
    reasons = []
    if args.get('department_gate_token') != '__GATE_PASS__':
        reasons.append('department_gate_not_pass')

    try:
        review = parse_payload(args.get('project_review_output'))
    except Exception:
        review = None
        reasons.append('invalid_project_review_json')
    try:
        commander = parse_payload(args.get('commander_output'))
    except Exception:
        commander = None
        reasons.append('invalid_commander_json')

    if review is None:
        return blocked(reasons)
    if review.get('stage') != 'project_assembly_final_validation':
        reasons.append('wrong_review_stage')
    if review.get('reviewer_id') != 'review.project.integration':
        reasons.append('wrong_project_reviewer')
    if review.get('decision') != '__GATE_PASS__' or review.get('criteria_all_passed') is not True:
        reasons.append('project_review_not_pass')
    if review.get('project_integration_stamp_id') != EXPECTED_PROJECT_STAMP:
        reasons.append('wrong_project_integration_stamp')
    if review.get('input_project_artifact_stamp_id') != EXPECTED_PROJECT_ARTIFACT_STAMP:
        reasons.append('wrong_project_artifact_stamp')
    if review.get('execution_status') != 'not_run':
        reasons.append('unexpected_review_execution')

    if commander is None:
        return blocked(reasons)
    if commander.get('stage') != 'commander_final_validation':
        reasons.append('wrong_commander_stage')
    if commander.get('commander_id') != 'commander':
        reasons.append('wrong_commander')
    if commander.get('decision') != '__GATE_PASS__':
        reasons.append('commander_not_pass')
    if commander.get('reviewed_project_integration_stamp_id') != EXPECTED_PROJECT_STAMP:
        reasons.append('wrong_reviewed_project_stamp')
    departments = commander.get('validated_departments')
    if not isinstance(departments, list) or sorted(departments) != sorted(EXPECTED_DEPARTMENTS):
        reasons.append('wrong_validated_departments')
    if commander.get('topology_validation') != 'passed':
        reasons.append('topology_not_passed')
    if commander.get('runtime_validation') != 'not_run':
        reasons.append('runtime_validation_misreported')
    if not isinstance(commander.get('verification_backlog'), list):
        reasons.append('invalid_verification_backlog')
    if not isinstance(commander.get('unresolved_risks'), list):
        reasons.append('invalid_unresolved_risks')
    if commander.get('execution_status') != 'not_run':
        reasons.append('unexpected_final_execution')
    artifact_hash = commander.get('final_artifact_hash')
    if not isinstance(artifact_hash, str) or not artifact_hash.strip():
        reasons.append('missing_final_artifact_hash')

    if reasons:
        return blocked(reasons)

    artifact_status = 'not_provided' if artifact_hash == 'not_provided' else 'provided'
    payload = {
        'stage': 'project_assembly_final_validation',
        'decision': '__GATE_PASS__',
        'commander_id': commander.get('commander_id'),
        'reviewed_project_integration_stamp_id': EXPECTED_PROJECT_STAMP,
        'validated_departments': EXPECTED_DEPARTMENTS,
        'topology_validation': 'passed',
        'runtime_validation': 'not_run',
        'artifact_validation': artifact_status,
        'final_artifact_hash': artifact_hash,
        'verification_backlog': commander.get('verification_backlog'),
        'unresolved_risks': commander.get('unresolved_risks'),
        'execution_status': 'not_run',
    }
    return {
        'decision': '__GATE_PASS__',
        'final_output': json.dumps(payload, ensure_ascii=False),
        'diagnostics': '[]',
    }
`;

const resultJoinCode = String.raw`import json


def parse_payload(value):
    if isinstance(value, dict):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ValueError('empty input')
    text = value.strip()
    mark = chr(96) * 3
    if text.startswith(mark):
        lines = text.splitlines()
        if lines and lines[-1].strip() == mark:
            lines = lines[1:-1]
        else:
            lines = lines[1:]
        text = '\n'.join(lines).strip()
    start = text.find('{')
    if start < 0:
        raise ValueError('json object not found')
    item, _ = json.JSONDecoder().raw_decode(text[start:])
    if not isinstance(item, dict):
        raise ValueError('json root must be object')
    return item


def main(args: dict) -> dict:
    raw = args.get('final_output') or args.get('blocked_output')
    if not isinstance(raw, (str, dict)) or not raw:
        payload = {
            'stage': 'project_assembly_final_validation',
            'decision': '__GATE_BLOCKED__',
            'reasons': ['missing_branch_result'],
            'execution_status': 'not_run',
        }
    else:
        try:
            payload = parse_payload(raw)
        except Exception:
            payload = {
                'stage': 'project_assembly_final_validation',
                'decision': '__GATE_BLOCKED__',
                'reasons': ['invalid_branch_result'],
                'execution_status': 'not_run',
            }
    decision = payload.get('decision')
    if decision not in ('__GATE_PASS__', '__GATE_BLOCKED__'):
        decision = '__GATE_BLOCKED__'
        payload['decision'] = decision
    return {
        'decision': decision,
        'final_output': json.dumps(payload, ensure_ascii=False),
        'diagnostics': '[]',
    }
`;

const files = [];
for (const department of departments) {
  const teamNodes = department.teams.flatMap((team) =>
    ['Plan', 'PlanReview', 'Execute', 'ArtifactReview'].map((part) => {
      const node = base.nodes.find((candidate) => candidate.name === `${team}_${part}`);
      if (!node) throw new Error(`missing team node: ${team}_${part}`);
      return clone(node);
    }),
  );
  const integration = clone(byId.get(department.integrationId));
  const review = clone(byId.get(department.reviewId));
  const start = clone(byId.get('node_start'));
  const end = clone(byId.get('node_end'));
  end.name = '结束-部门审查';
  end.inputs = end.inputs.map((item) => ({
    ...item,
    value: ref(department.reviewId, 'raw_output'),
  }));

  const nodes = [start, ...teamNodes, integration, review, end];
  const edges = [];
  let previousNodeId = start.id;
  for (const team of department.teams) {
    const plan = teamNodes.find((node) => node.name === `${team}_Plan`);
    const planReview = teamNodes.find((node) => node.name === `${team}_PlanReview`);
    const execute = teamNodes.find((node) => node.name === `${team}_Execute`);
    const artifactReview = teamNodes.find(
      (node) => node.name === `${team}_ArtifactReview`,
    );
    edges.push(edge(previousNodeId, plan.id));
    edges.push(edge(plan.id, planReview.id));
    edges.push(edge(planReview.id, execute.id));
    edges.push(edge(execute.id, artifactReview.id));
    previousNodeId = artifactReview.id;
  }
  edges.push(edge(previousNodeId, integration.id));
  edges.push(edge(integration.id, review.id));
  edges.push(edge(review.id, end.id));

  const layouts = { node_start: { x: -300, y: 320 } };
  department.teams.forEach((team, row) => {
    ['Plan', 'PlanReview', 'Execute', 'ArtifactReview'].forEach((part, column) => {
      const node = teamNodes.find((candidate) => candidate.name === `${team}_${part}`);
      layouts[node.id] = { x: column * 420, y: row * 220 - 220 };
    });
  });
  layouts[integration.id] = { x: 1850, y: 220 };
  layouts[review.id] = { x: 2280, y: 220 };
  layouts[end.id] = { x: 2710, y: 220 };

  const workflow = applyExecutionModel({
    ...clone(base),
    legacy: undefined,
    name: `AgentTeam-V7-Bounded-Department-${department.label}-Stage-Native`,
    description: `Single-department bounded stage for ${department.id}: three teams execute in a bounded serial lane with separate plan/artifact reviews, department integration and independent integration review. execution_status=not_run; not deployed.`,
    nodes,
    edges,
    layouts,
  });
  const fileName = `department-${department.id}.json`;
  files.push(fileName);
  await mkdir(outputDir, { recursive: true });
  await writeFile(resolve(outputDir, fileName), `${JSON.stringify(workflow, null, 2)}\n`, 'utf8');
}

const start = clone(byId.get('node_start'));
const gate = clone(byId.get('node_1796099954218'));
const projectIntegration = clone(byId.get('node_stage4_project_integration'));
const projectReview = clone(byId.get('node_stage4_project_review'));
const commander = clone(byId.get('node_stage4_commander'));
const end = clone(byId.get('node_end'));

const queryInput = clone(
  base.nodes.find((node) => node.name === 'Frontend_Plan').inputs[0],
);
queryInput.description = '包含 beautification/development/quality/maintenance 四个部门审查 JSON 的对象';
gate.inputs = [queryInput];
gate.configs = {
  ...gate.configs,
  code: projectGateCode,
};
const gateBranch = branchNode(
  'node_project_gate_branch',
  'Project Department Evidence - PASS',
  gate.id,
  '__GATE_PASS__',
);
const gateBlocked = codeNode(
  'node_project_gate_blocked',
  'Project Department Evidence - Blocked Result',
  [
    inputSpec('gate_token', gate.id, 'gate_token', '部门证据门禁 token'),
    inputSpec('diagnostics', gate.id, 'diagnostics', '部门证据门禁诊断'),
  ],
  [
    ['gate_token', '阻断 token'],
    ['final_output', '阻断结果 JSON'],
    ['diagnostics', '阻断诊断'],
  ],
  gateBlockedCode,
);
const finalGate = codeNode(
  'node_project_final_gate',
  'Project Final Deterministic Gate',
  [
    inputSpec('commander_output', commander.id, 'raw_output', 'Commander 最终验证 JSON'),
    inputSpec('project_review_output', projectReview.id, 'raw_output', '项目整合审查 JSON'),
    inputSpec('department_gate_token', gate.id, 'gate_token', '部门证据门禁 token'),
  ],
  [
    ['decision', '最终确定性门禁 token'],
    ['final_output', '确定性最终结果 JSON'],
    ['diagnostics', '最终门禁诊断'],
  ],
  finalGateCode,
);
const resultJoin = codeNode(
  'node_project_result_join',
  'Project Assembly Result Join',
  [
    inputSpec(
      'blocked_output',
      gateBlocked.id,
      'final_output',
      '部门门禁失败结果',
      false,
    ),
    inputSpec(
      'final_output',
      finalGate.id,
      'final_output',
      '最终门禁结果',
      false,
    ),
  ],
  [
    ['decision', '最终分支决策'],
    ['final_output', '最终交付 JSON'],
    ['diagnostics', '结果合并诊断'],
  ],
  resultJoinCode,
);
projectIntegration.inputs = [queryInput];
projectIntegration.inputs[0] = {
  ...projectIntegration.inputs[0],
  name: 'validated_inputs',
  description: 'Code 已验证四部门审查 JSON',
  value: ref(gate.id, 'validated_inputs'),
};
projectReview.inputs = [
  {
    ...clone(queryInput),
    name: 'query',
    description: '四部门项目整合 JSON',
    value: ref(projectIntegration.id, 'raw_output'),
  },
];
commander.inputs = [
  {
    ...clone(queryInput),
    name: 'query',
    description: '独立项目整合审查 JSON',
    value: ref(projectReview.id, 'raw_output'),
  },
];
end.inputs = end.inputs.map((item) => ({
  ...item,
  value: ref(resultJoin.id, 'final_output'),
}));

const projectWorkflow = applyExecutionModel({
  ...clone(base),
  legacy: undefined,
  name: 'AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native',
  description:
    'Project assembly run for four department review JSONs: strict deterministic department evidence gate, fail-closed branch on invalid evidence, project integration, independent project integration review, Commander final validation and a second deterministic final gate. execution_status=not_run; not deployed.',
  nodes: [
    start,
    gate,
    gateBranch,
    gateBlocked,
    projectIntegration,
    projectReview,
    commander,
    finalGate,
    resultJoin,
    end,
  ],
  edges: [
    edge(start.id, gate.id),
    edge(gate.id, gateBranch.id),
    edge(gateBranch.id, projectIntegration.id, 'if'),
    edge(gateBranch.id, gateBlocked.id, 'default'),
    edge(gateBlocked.id, resultJoin.id),
    edge(projectIntegration.id, projectReview.id),
    edge(projectReview.id, commander.id),
    edge(commander.id, finalGate.id),
    edge(finalGate.id, resultJoin.id),
    edge(resultJoin.id, end.id),
  ],
  layouts: {
    [start.id]: { x: -300, y: 200 },
    [gate.id]: { x: 200, y: 200 },
    [gateBranch.id]: { x: 600, y: 200 },
    [gateBlocked.id]: { x: 600, y: 460 },
    [projectIntegration.id]: { x: 1000, y: 200 },
    [projectReview.id]: { x: 1400, y: 200 },
    [commander.id]: { x: 1800, y: 200 },
    [finalGate.id]: { x: 2200, y: 200 },
    [resultJoin.id]: { x: 2600, y: 200 },
    [end.id]: { x: 3000, y: 200 },
  },
});
files.push('project-assembly.json');
await writeFile(
  resolve(outputDir, 'project-assembly.json'),
  `${JSON.stringify(projectWorkflow, null, 2)}\n`,
  'utf8',
);
await writeFile(
  resolve(outputDir, 'manifest.json'),
  `${JSON.stringify(
    {
      schemaVersion: 'agentarts-four-department-split-stages/v1',
      departmentFiles: files.slice(0, 4),
      projectAssemblyFile: 'project-assembly.json',
      projectInputContract: {
        query:
          'JSON object with keys beautification, development, quality, maintenance; each value is one department integration review JSON',
      },
      executionMode: 'department-team-serial',
      projectAssemblyMode: 'fail-closed-branch-and-deterministic-final-gate',
      executionModel: {
        providerId: 'c10f8362-93a7-4606-b95a-cbd3242ff423',
        modelId: executionModel.model_id,
        model_name: executionModel.model_name,
        model_deployment_id: executionModel.model_deployment_id,
        model_type: executionModel.model_type,
        interfaceProtocol: 'openai',
      },
      platformValidationFile:
        'stage-definition-validation-fail-closed-assembly.json',
      truthBoundary:
        'Definitions use serial team lanes and deepseek-v4.1-flash. The ten-node project assembly routes invalid department evidence to a blocked terminal and applies a deterministic final gate to the Commander output. The current definition completed a real AgentArts console run with four department review JSONs and returned __GATE_PASS__. The earlier archived project-assembly run predates this fail-closed definition and remains historical evidence only. Version v20261202-fail-closed-project-assembly was submitted without deployment. runtime_validation=not_run and final_artifact_hash=not_provided.',
    },
    null,
    2,
  )}\n`,
  'utf8',
);
console.log(`built ${files.length + 1} workflow files in ${outputDir}`);
