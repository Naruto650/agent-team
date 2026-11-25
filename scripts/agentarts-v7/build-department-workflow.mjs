import { resolve } from 'node:path';
import { writeWorkflowArtifact } from './build-runtime.mjs';

const output = await writeWorkflowArtifact(
  'department',
  resolve('docs/competition/evidence/agentarts-v7-workflows/department.json'),
);
console.log(output);
