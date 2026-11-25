import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const GATE_TOKENS = ['__GATE_PASS__', '__GATE_RETRY__', '__GATE_BLOCKED__', '__GATE_INVALID__'];

function clone(value) {
  return structuredClone(value);
}

function llmNode(template, id, name, prompt, startId, layoutX, layoutY = 0) {
  const node = clone(template);
  node.id = id;
  node.name = name;
  node.inputs = [{
    name: 'query',
    type: 'string',
    description: '工作流输入和上游上下文',
    required: true,
    source: 'user',
    reflection: false,
    value: { type: 'ref', content: { ref_node_id: startId, ref_var_name: 'query', source: 'system' } },
  }];
  node.outputs = [{
    name: 'result',
    type: 'string',
    description: '节点结果',
    required: true,
    source: 'user',
    reflection: false,
    value: { type: 'literal', content: '', hint: '' },
  }];
  node.configs = {
    ...node.configs,
    system_prompt: prompt,
    template_content: '{{query}}',
    isDefaultName: false,
  };
  return node;
}

function branchNode(template, id, name, sourceNodeId) {
  const node = clone(template);
  node.id = id;
  node.name = name;
  node.configs = { isDefaultName: false };
  node.branches = node.branches.map((branch) => {
    if (branch.id !== 'if') return branch;
    const next = clone(branch);
    const condition = next.configs.conditions[0];
    condition.operator = 'contain';
    condition.left.value = {
      type: 'ref',
      content: { ref_node_id: sourceNodeId, ref_var_name: 'result', source: 'user' },
    };
    condition.right.value = { type: 'literal', content: '__GATE_PASS__', hint: '' };
    return next;
  });
  return node;
}

function edge(source, target, branch) {
  return { source, target, exception_branch: false, ...(branch ? { branch } : {}) };
}

function makeStart(template, id) {
  const node = clone(template);
  node.id = id;
  node.name = '开始';
  return node;
}

function makeEnd(template, id, name, inputRefNodeId, inputRefVar = 'result') {
  const node = clone(template);
  node.id = id;
  node.name = name;
  node.inputs = node.inputs.map((input) => ({
    ...input,
    value: {
      type: 'ref',
      content: { ref_node_id: inputRefNodeId, ref_var_name: inputRefVar, source: 'user' },
    },
  }));
  return node;
}

function finalizeWorkflow(templateLine, dsl, name, description) {
  const resourceId = randomUUID();
  const baseMetadata = templateLine.metadata ?? {};
  const oldIds = [baseMetadata.id, templateLine.dsl?.id].filter(Boolean);
  const rebasePath = (value) => {
    if (typeof value !== 'string') return value;
    return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value);
  };
  const now = Date.now();
  return {
    ...templateLine,
    resource_id: resourceId,
    resource_name: name,
    dsl: {
      ...templateLine.dsl,
      id: resourceId,
      name,
      description,
      nodes: dsl.nodes,
      edges: dsl.edges,
      layouts: Object.fromEntries(dsl.nodes.map((node, index) => [node.id, { x: index * 300, y: node.id.includes('rework') ? 220 : 0 }])),
      configs: templateLine.dsl.configs ?? {},
      comments: {},
    },
    metadata: {
      ...baseMetadata,
      id: resourceId,
      name,
      code: name,
      description,
      trace_id: resourceId,
      dsl_path: rebasePath(baseMetadata.dsl_path),
      ir_path: rebasePath(baseMetadata.ir_path),
      created_at: now,
      updated_at: now,
      published_at: 0,
      deploy_wf_version: 0,
      last_version_id: '',
      test_status: 0,
    },
  };
}

export async function buildNativeTeamImport(templatePath, outputDirectory) {
  const lines = (await readFile(templatePath, 'utf8')).trim().split(/\r?\n/);
  const workflowLine = JSON.parse(lines[0]);
  const providerLine = JSON.parse(lines[1]);
  const modelLine = JSON.parse(lines[2]);
  const startTemplate = workflowLine.dsl.nodes.find((node) => node.type === 'Start');
  const llmTemplate = workflowLine.dsl.nodes.find((node) => node.type === 'LLM');
  const branchTemplate = workflowLine.dsl.nodes.find((node) => node.type === 'Branch');
  const endTemplate = workflowLine.dsl.nodes.find((node) => node.type === 'End');
  const startId = 'node_start';
  const nodes = [
    makeStart(startTemplate, startId),
    llmNode(llmTemplate, 'team_plan', 'Team Agent - Plan', '你是专属 Team Agent。根据 query 输出施工方案，必须包含目标、输入、写入范围、步骤、验收标准和风险。最后一行输出 __GATE_PASS__ 或 __GATE_INVALID__。', startId, 0),
    llmNode(llmTemplate, 'plan_review', 'Review Agent - Plan Review', '你是独立审查 Agent，不得审查自己的产物。检查 Team 方案的范围、验收标准、证据计划。通过输出 __GATE_PASS__，失败输出 __GATE_RETRY__，超预算输出 __GATE_BLOCKED__，无效输入输出 __GATE_INVALID__。', startId, 300),
    branchNode(branchTemplate, 'plan_gate', 'Plan Gate', 'plan_review'),
    llmNode(llmTemplate, 'plan_rework', 'Team Agent - Plan Rework', '你是原 Team Agent。根据审查意见修订方案，只输出修订后的方案和最终门禁 token。', startId, 900, 220),
    llmNode(llmTemplate, 'execute', 'Team Agent - Execute', '你是原 Team Agent。按已通过方案执行任务，输出施工记录、变更文件、验收证据和最终门禁 token。', startId, 1200),
    llmNode(llmTemplate, 'artifact_review', 'Review Agent - Artifact Review', '你是独立审查 Agent。核对施工记录、产物哈希、验收证据和方案一致性。通过输出 __GATE_PASS__，失败输出 __GATE_RETRY__，超预算输出 __GATE_BLOCKED__，无效输出 __GATE_INVALID__。', startId, 1500),
    branchNode(branchTemplate, 'artifact_gate', 'Artifact Gate', 'artifact_review'),
    llmNode(llmTemplate, 'artifact_rework', 'Team Agent - Artifact Rework', '你是原 Team Agent。根据审查意见修复产物和施工记录，重新提交验收证据和门禁 token。', startId, 2100, 220),
    makeEnd(endTemplate, 'end', '结束', 'artifact_review'),
  ];
  const edges = [
    edge(startId, 'team_plan'),
    edge('team_plan', 'plan_review'),
    edge('plan_review', 'plan_gate'),
    edge('plan_gate', 'execute', 'if'),
    edge('plan_gate', 'plan_rework', 'default'),
    edge('plan_rework', 'plan_review'),
    edge('execute', 'artifact_review'),
    edge('artifact_review', 'artifact_gate'),
    edge('artifact_gate', 'end', 'if'),
    edge('artifact_gate', 'artifact_rework', 'default'),
    edge('artifact_rework', 'artifact_review'),
  ];
  const workflow = finalizeWorkflow(
    workflowLine,
    { nodes, edges },
    'AgentTeam-V7-Team-Native',
    'V7 Team workflow: plan review, bounded rework, execute, artifact review, fixed gate tokens.',
  );
  modelLine.parents = [workflow.resource_id];
  await mkdir(outputDirectory, { recursive: true });
  const output = resolve(outputDirectory, 'AgentTeam-V7-Team-Native.jsonl');
  await writeFile(output, [workflow, providerLine, modelLine].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
  return output;
}

const isEntrypoint = process.argv[1]?.endsWith('build-native-import.mjs');
if (isEntrypoint) {
  const template = process.argv[2];
  if (!template) throw new Error('usage: node build-native-import.mjs <exported-template.jsonl> [output-dir]');
  const output = await buildNativeTeamImport(
    resolve(template),
    resolve(process.argv[3] ?? 'docs/competition/evidence/agentarts-native-import'),
  );
  console.log(output);
}
