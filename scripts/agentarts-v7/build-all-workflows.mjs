import { resolve } from 'node:path';
import { writeWorkflowArtifacts } from './build-runtime.mjs';

const result = await writeWorkflowArtifacts(
  resolve('docs/competition/evidence/agentarts-v7-workflows'),
);
console.log(JSON.stringify(result, null, 2));
