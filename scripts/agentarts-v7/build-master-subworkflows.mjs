import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_TEMPLATE = resolve('docs/competition/evidence/agentarts-native-import/AgentTeam-V7-Four-Departments-Native.jsonl');
const DEFAULT_SCHEMA = resolve('docs/competition/evidence/agentarts-native-import/child-workflow-node-schema.json');
const DEFAULT_OUTPUT_DIRECTORY = resolve('docs/competition/evidence/agentarts-native-import');
const OUTPUT_NAME = 'AgentTeam-V7-Master-Subworkflows-Native';
const OUTPUT_DESCRIPTION = 'V7 master topology: Commander plans the work, four submitted department workflows run in parallel as native child workflows, and the existing integration/review/rework gates consume their outputs.';

const departments = [
  {
    id: 'beautification',
    nodeId: 'node_role_design',
    integrationInput: 'beautification_result',
  },
  {
    id: 'development',
    nodeId: 'node_role_frontend',
    integrationInput: 'development_result',
  },
  {
    id: 'quality',
    nodeId: 'node_role_test',
    integrationInput: 'quality_result',
  },
  {
    id: 'maintenance',
    nodeId: 'node_role_backend',
    integrationInput: 'maintenance_result',
  },
];

const workflowInputNames = ['query', 'task_packet_json', 'session_id'];
const workflowInputRefs = {
  query: { ref_node_id: 'node_llm', ref_var_name: 'requirements_json', source: 'user' },
  task_packet_json: { ref_node_id: 'node_start', ref_var_name: 'task_packet_json', source: 'user' },
  session_id: { ref_node_id: 'node_start', ref_var_name: 'session_id', source: 'user' },
};
const workflowConfigKeys = ['original_info', 'version_name', 'plugins', 'name', 'id', 'version_id', 'type'];
const placeholderPattern = /^(?:<.*>|TODO|TBD|PLACEHOLDER|REPLACE(?:_ME)?|CHANGEME|UNKNOWN|N\/A)$/i;

function clone(value) {
  return structuredClone(value);
}

function requireNonEmptyString(value, field, departmentId) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Department version manifest entry "${departmentId}" is missing required string field "${field}"`);
  }
  if (placeholderPattern.test(value.trim())) {
    throw new Error(`Department version manifest entry "${departmentId}" uses a placeholder for "${field}"`);
  }
  return value.trim();
}

function validateManifest(rawManifest) {
  const entries = Array.isArray(rawManifest) ? rawManifest : (rawManifest?.departments ?? rawManifest?.workflows);
  if (!Array.isArray(entries)) {
    throw new Error('Department version manifest must be an array or contain a "departments" or "workflows" array');
  }

  const expectedIds = new Set(departments.map((department) => department.id));
  const byId = new Map();
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error('Department version manifest contains a non-object entry');
    }
    const id = requireNonEmptyString(entry.id, 'id', '<unknown>');
    if (!expectedIds.has(id)) {
      throw new Error(`Department version manifest contains unknown department "${id}"`);
    }
    if (byId.has(id)) {
      throw new Error(`Department version manifest contains duplicate department "${id}"`);
    }
    const resourceId = requireNonEmptyString(entry.resourceId, 'resourceId', id);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(resourceId)) {
      throw new Error(`Department version manifest entry "${id}" has an invalid resourceId "${resourceId}"`);
    }
    byId.set(id, {
      id,
      resourceId,
      name: requireNonEmptyString(entry.name, 'name', id),
      versionName: requireNonEmptyString(entry.versionName, 'versionName', id),
      versionId: requireNonEmptyString(entry.versionId, 'versionId', id),
      description: typeof entry.description === 'string' && entry.description.trim() !== ''
        ? entry.description.trim()
        : `${entry.name} is a submitted department workflow bound as a native child workflow.`,
    });
  }

  return departments.map((department) => {
    const entry = byId.get(department.id);
    if (!entry) {
      throw new Error(`Department version manifest is missing department "${department.id}"`);
    }
    return { ...department, ...entry };
  });
}

function validateWorkflowSchema(schema) {
  if (!schema || schema.type !== 'Workflow') {
    throw new Error('Child workflow schema must be an exported node with type "Workflow"');
  }
  const inputNames = schema.inputs?.map((input) => input.name);
  if (JSON.stringify(inputNames) !== JSON.stringify(workflowInputNames)) {
    throw new Error(`Child workflow schema inputs must be ${workflowInputNames.join(', ')}`);
  }
  const outputNames = schema.outputs?.map((output) => output.name);
  if (JSON.stringify(outputNames) !== JSON.stringify(['response_content'])) {
    throw new Error('Child workflow schema must expose exactly response_content as its output');
  }
  if (JSON.stringify(Object.keys(schema.configs ?? {})) !== JSON.stringify(workflowConfigKeys)) {
    throw new Error(`Child workflow schema configs must contain exactly ${workflowConfigKeys.join(', ')}`);
  }
}

function ref(nodeId, variableName, source) {
  return {
    type: 'ref',
    content: {
      ref_node_id: nodeId,
      ref_var_name: variableName,
      source,
    },
  };
}

function makeChildWorkflowNode(schema, department) {
  const inputTemplates = new Map(schema.inputs.map((input) => [input.name, input]));
  const inputs = workflowInputNames.map((inputName) => {
    const reference = workflowInputRefs[inputName];
    return {
      ...clone(inputTemplates.get(inputName)),
      value: ref(reference.ref_node_id, reference.ref_var_name, reference.source),
    };
  });
  const outputTemplate = schema.outputs.find((output) => output.name === 'response_content');

  return {
    id: department.nodeId,
    name: department.name,
    type: 'Workflow',
    inputs,
    outputs: [clone(outputTemplate)],
    configs: {
      original_info: {
        name: department.name,
        name_en: department.name,
        description: department.description,
      },
      version_name: department.versionName,
      plugins: [],
      name: department.name,
      id: department.resourceId,
      version_id: department.versionId,
      type: 'task',
    },
  };
}

function integrationInput(department) {
  return {
    name: department.integrationInput,
    type: 'string',
    description: `${department.name} native child workflow final output`,
    required: true,
    source: 'user',
    reflection: false,
    value: ref(department.nodeId, 'response_content', 'system'),
  };
}

function redirectReferences(value, departmentByNodeId) {
  if (Array.isArray(value)) {
    for (const item of value) redirectReferences(item, departmentByNodeId);
    return;
  }
  if (!value || typeof value !== 'object') return;

  if (value.type === 'ref' && value.content && departmentByNodeId.has(value.content.ref_node_id)) {
    value.content.ref_var_name = 'response_content';
    value.content.source = 'system';
  }
  for (const child of Object.values(value)) redirectReferences(child, departmentByNodeId);
}

function assertReferencesResolve(nodes, departmentByNodeId) {
  const findInvalidReference = (value) => {
    if (Array.isArray(value)) {
      for (const item of value) {
        const invalid = findInvalidReference(item);
        if (invalid) return invalid;
      }
      return undefined;
    }
    if (!value || typeof value !== 'object') return undefined;
    if (value.type === 'ref' && value.content && departmentByNodeId.has(value.content.ref_node_id)) {
      if (value.content.ref_var_name !== 'response_content' || value.content.source !== 'system') {
        return value.content;
      }
    }
    for (const child of Object.values(value)) {
      const invalid = findInvalidReference(child);
      if (invalid) return invalid;
    }
    return undefined;
  };

  for (const node of nodes) {
    const invalid = findInvalidReference(node);
    if (invalid) {
      throw new Error(`Workflow still contains an invalid department reference: ${JSON.stringify(invalid)}`);
    }
  }
}

function validateTopology(nodes, edges, departmentByNodeId) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (byId.size !== nodes.length) throw new Error('Workflow contains duplicate node ids');

  for (const id of [
    'node_start',
    'node_llm',
    'node_department_integration',
    'node_judge_1',
    'node_rework_1',
    'node_judge_2',
    'node_rework_2',
    'node_judge_3',
    'node_rework_3',
    'node_review_1',
    'node_review_2',
    'node_review_3',
    'node_project_integration',
    'node_end',
  ]) {
    if (!byId.has(id)) throw new Error(`Master template is missing required node "${id}"`);
  }

  for (const [nodeId, department] of departmentByNodeId) {
    const node = byId.get(nodeId);
    if (!node || node.type !== 'Workflow') {
      throw new Error(`Department node "${department.id}" must be a Workflow node`);
    }
    const expectedInputs = workflowInputNames.map((name) => node.inputs?.find((input) => input.name === name)?.value);
    const expectedRefs = workflowInputNames.map((name) => ({
      type: 'ref',
      content: workflowInputRefs[name],
    }));
    if (JSON.stringify(expectedInputs) !== JSON.stringify(expectedRefs)) {
      throw new Error(`Department node "${department.id}" must reference all Start inputs`);
    }
    if (!edges.some((edge) => edge.source === 'node_llm' && edge.target === nodeId)) {
      throw new Error(`Department node "${department.id}" is not connected in parallel from Commander_Plan`);
    }
    if (!edges.some((edge) => edge.source === nodeId && edge.target === 'node_department_integration')) {
      throw new Error(`Department node "${department.id}" is not connected to All_Departments_Integration`);
    }
  }

  const integration = byId.get('node_department_integration');
  const expectedIntegrationInputs = departments.map((department) => department.integrationInput);
  if (JSON.stringify(integration.inputs?.map((input) => input.name)) !== JSON.stringify(expectedIntegrationInputs)) {
    throw new Error(`All_Departments_Integration inputs must be exactly ${expectedIntegrationInputs.join(', ')}`);
  }
  if (!edges.some((edge) => edge.source === 'node_department_integration' && edge.target === 'node_review_1')) {
    throw new Error('All_Departments_Integration must feed Plan_Review');
  }
  assertReferencesResolve(nodes, departmentByNodeId);
}

function rebaseIdentity(workflow, modelLine, departmentsManifest, outputName) {
  const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
  const resourceId = randomUUID();
  const now = Date.now();
  const rebasePath = (value) => oldIds.reduce(
    (current, oldId) => current.split(oldId).join(resourceId),
    value ?? '',
  );

  workflow.resource_id = resourceId;
  workflow.resource_name = outputName;
  workflow.dsl.id = resourceId;
  workflow.dsl.name = outputName;
  workflow.dsl.description = OUTPUT_DESCRIPTION;
  workflow.metadata = {
    ...workflow.metadata,
    id: resourceId,
    name: outputName,
    code: outputName,
    description: OUTPUT_DESCRIPTION,
    trace_id: resourceId,
    dsl_path: rebasePath(workflow.metadata?.dsl_path),
    ir_path: rebasePath(workflow.metadata?.ir_path),
    created_at: now,
    updated_at: now,
    published_at: 0,
    deploy_wf_version: 0,
    last_version_id: '',
    test_status: 0,
  };
  workflow.level2_resources = [
    ...new Set([
      ...(workflow.level2_resources ?? []),
      ...departmentsManifest.map((department) => department.resourceId),
    ]),
  ];
  modelLine.parents = [resourceId];
  return resourceId;
}

export async function buildMasterSubworkflows(
  manifestPath,
  outputDirectory = DEFAULT_OUTPUT_DIRECTORY,
  templatePath = DEFAULT_TEMPLATE,
  schemaPath = DEFAULT_SCHEMA,
  outputName = OUTPUT_NAME,
) {
  const [templateContent, schemaContent, manifestContent] = await Promise.all([
    readFile(templatePath, 'utf8'),
    readFile(schemaPath, 'utf8'),
    readFile(manifestPath, 'utf8'),
  ]);
  const lines = templateContent.trim().split(/\r?\n/).map((line) => JSON.parse(line));
  if (lines.length < 3 || lines[0].resource_type !== 'workflow') {
    throw new Error('Master template must contain workflow, provider, and model JSONL records');
  }

  const schema = JSON.parse(schemaContent);
  validateWorkflowSchema(schema);
  const departmentsManifest = validateManifest(JSON.parse(manifestContent));
  const departmentByNodeId = new Map(departmentsManifest.map((department) => [department.nodeId, department]));
  const workflow = lines[0];
  const providerLine = lines[1];
  const modelLine = lines[2];

  workflow.dsl.nodes = workflow.dsl.nodes.map((node) => (
    departmentByNodeId.has(node.id)
      ? makeChildWorkflowNode(schema, departmentByNodeId.get(node.id))
      : node
  ));

  const integration = workflow.dsl.nodes.find((node) => node.id === 'node_department_integration');
  integration.inputs = departmentsManifest.map(integrationInput);
  integration.configs = {
    ...integration.configs,
    template_content: departmentsManifest
      .map((department) => `${department.integrationInput}：{{${department.integrationInput}}}`)
      .join('\n\n'),
  };

  for (const department of departmentsManifest) {
    const hasParallelEdge = workflow.dsl.edges.some((edge) => (
      edge.source === 'node_llm'
      && edge.target === department.nodeId
      && edge.exception_branch === false
    ));
    if (!hasParallelEdge) {
      workflow.dsl.edges.push({
        source: 'node_llm',
        target: department.nodeId,
        exception_branch: false,
      });
    }
  }

  redirectReferences(workflow.dsl.nodes, departmentByNodeId);
  validateTopology(workflow.dsl.nodes, workflow.dsl.edges, departmentByNodeId);
  rebaseIdentity(workflow, modelLine, departmentsManifest, outputName);

  await mkdir(outputDirectory, { recursive: true });
  const outputPath = resolve(outputDirectory, `${outputName}.jsonl`);
  await writeFile(
    outputPath,
    [workflow, providerLine, modelLine].map((line) => JSON.stringify(line)).join('\n') + '\n',
    'utf8',
  );
  return outputPath;
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  const manifestPath = process.argv[2];
  if (!manifestPath) {
    throw new Error('usage: node scripts/agentarts-v7/build-master-subworkflows.mjs <department-version-manifest.json> [output-dir]');
  }
  const output = await buildMasterSubworkflows(
    resolve(manifestPath),
    resolve(process.argv[3] ?? DEFAULT_OUTPUT_DIRECTORY),
    DEFAULT_TEMPLATE,
    DEFAULT_SCHEMA,
    process.argv[4] ?? OUTPUT_NAME,
  );
  console.log(output);
}
