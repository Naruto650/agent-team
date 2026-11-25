import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-native-import');
const BOUNDED_MANIFEST = resolve(ROOT, 'bounded-department-natives-manifest.json');
const OUTPUT_MANIFEST = resolve(ROOT, 'fast-department-natives-manifest.json');
const SUFFIX = '-Fast';

function rebasePath(value, oldIds, resourceId) {
  return oldIds.reduce((current, oldId) => current.split(oldId).join(resourceId), value ?? '');
}

function compactPrompt(prompt) {
  return `${prompt}\n\n重要：这是比赛用拓扑验证。关闭推理过程，不复述输入，不展示思考，不使用 Markdown 代码块；只输出满足当前节点契约的最短完整结果。`;
}

async function buildOne(entry) {
  const lines = (await readFile(resolve(ROOT, entry.file), 'utf8')).trim().split(/\r?\n/);
  const [workflow, provider, model] = lines.map((line) => JSON.parse(line));
  const oldIds = [workflow.resource_id, workflow.metadata?.id, workflow.dsl?.id].filter(Boolean);
  const resourceId = randomUUID();
  const name = entry.name.replace(/-Bounded$/, SUFFIX);
  const description = `${name}: rate-safe department workflow. Four departments run in parallel; the three teams inside this department run in a bounded serial lane with reasoning disabled for competition-demo latency.`;

  workflow.resource_id = resourceId;
  workflow.resource_name = name;
  workflow.dsl.id = resourceId;
  workflow.dsl.name = name;
  workflow.dsl.description = description;
  workflow.metadata = {
    ...workflow.metadata,
    id: resourceId,
    name,
    code: name,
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

  for (const node of workflow.dsl.nodes) {
    if (node.type !== 'LLM' || !node.configs) continue;
    node.configs.enable_thinking = false;
    node.configs.max_tokens = /Review|Rework|Gate/.test(node.name) ? 500 : 900;
    node.configs.temperature = 0.1;
    node.configs.stream = true;
    node.configs.system_prompt = compactPrompt(node.configs.system_prompt ?? '');
  }

  const file = `${name}.jsonl`;
  await writeFile(resolve(ROOT, file), [workflow, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
  return {
    id: entry.id,
    name,
    resourceId,
    file,
    teams: entry.teams,
    executionMode: 'department-parallel-team-serial-fast',
  };
}

export async function buildFastDepartmentNatives() {
  await mkdir(ROOT, { recursive: true });
  const bounded = JSON.parse(await readFile(BOUNDED_MANIFEST, 'utf8'));
  const workflows = [];
  for (const entry of bounded.workflows) workflows.push(await buildOne(entry));
  const manifest = {
    generatedAt: new Date().toISOString(),
    quotaBoundary: 'Four departments execute in parallel; each department keeps one team LLM in flight at a time. Reasoning is disabled and output is capped for demo latency.',
    workflows,
  };
  await writeFile(OUTPUT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

if (process.argv[1]?.endsWith('build-fast-department-natives.mjs')) {
  const manifest = await buildFastDepartmentNatives();
  console.log(JSON.stringify(manifest, null, 2));
}