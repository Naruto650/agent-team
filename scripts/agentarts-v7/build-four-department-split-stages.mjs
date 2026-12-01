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
const edge = (sourceId, targetId) => ({
  source: sourceId,
  target: targetId,
  exception_branch: false,
});
const ref = (nodeId, variableName) => ({
  type: 'ref',
  content: { ref_node_id: nodeId, ref_var_name: variableName, source: 'user' },
});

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
  code: gate.configs.code
    .replace(
      'def main(args: dict) -> dict:\n    expected = {',
      "def main(args: dict) -> dict:\n    payload = parse_payload(args.get('query'))\n    expected = {",
    )
    .replace('        raw = args.get(department)', '        raw = payload.get(department)'),
};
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
  value: ref(commander.id, 'raw_output'),
}));

const projectWorkflow = applyExecutionModel({
  ...clone(base),
  name: 'AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native',
  description:
    'Project assembly run for four department review JSONs: deterministic Code validation, project integration, independent project integration review and Commander final validation. execution_status=not_run; not deployed.',
  nodes: [start, gate, projectIntegration, projectReview, commander, end],
  edges: [
    edge(start.id, gate.id),
    edge(gate.id, projectIntegration.id),
    edge(projectIntegration.id, projectReview.id),
    edge(projectReview.id, commander.id),
    edge(commander.id, end.id),
  ],
  layouts: {
    [start.id]: { x: -300, y: 200 },
    [gate.id]: { x: 200, y: 200 },
    [projectIntegration.id]: { x: 700, y: 200 },
    [projectReview.id]: { x: 1200, y: 200 },
    [commander.id]: { x: 1700, y: 200 },
    [end.id]: { x: 2200, y: 200 },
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
      executionModel: {
        providerId: 'c10f8362-93a7-4606-b95a-cbd3242ff423',
        modelId: executionModel.model_id,
        model_name: executionModel.model_name,
        model_deployment_id: executionModel.model_deployment_id,
        model_type: executionModel.model_type,
        interfaceProtocol: 'openai',
      },
      truthBoundary:
        'Definitions use serial team lanes and deepseek-v4.1-flash. Real run evidence is stored separately under runs/. execution_status=not_run and no deployment.',
    },
    null,
    2,
  )}\n`,
  'utf8',
);
console.log(`built ${files.length + 1} workflow files in ${outputDir}`);
