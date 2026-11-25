import { resolve } from 'node:path';
import { writeWorkflowArtifact } from './build-runtime.mjs';

const output = await writeWorkflowArtifact(
  'integration',
  resolve('docs/competition/evidence/agentarts-v7-workflows/integration.json'),
);
console.log(output);
