import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const workflowPath = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/four-department-stages/project-assembly-glm.json',
);
const code = await readFile(
  join(root, 'scripts/final-gate-runtime-validation.py'),
  'utf8',
);
const workflow = JSON.parse(await readFile(workflowPath, 'utf8'));
const finalGate = workflow.nodes.find(
  (node) => node.name === 'Project Final Deterministic Gate',
);
if (!finalGate) throw new Error('final gate node not found');

finalGate.configs = { ...finalGate.configs, code };
if (!finalGate.inputs.some((input) => input.name === 'artifact_acceptance')) {
  finalGate.inputs.push({
    name: 'artifact_acceptance',
    type: 'string',
    description: '生产输入中的 artifact_acceptance 真实验收证据',
    required: false,
    source: 'user',
    reflection: false,
    value: {
      type: 'ref',
      content: {
        ref_node_id: 'node_start',
        ref_var_name: 'query',
        source: 'user',
      },
    },
  });
}

await writeFile(workflowPath, JSON.stringify(workflow));
console.log(
  `patched project-assembly-glm.json; final gate inputs=${finalGate.inputs
    .map((input) => input.name)
    .join(',')}`,
);
