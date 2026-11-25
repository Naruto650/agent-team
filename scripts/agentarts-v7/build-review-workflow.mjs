import { resolve } from 'node:path';
import { writeWorkflowArtifact } from './build-runtime.mjs';

const output = await writeWorkflowArtifact(
  'review',
  resolve('docs/competition/evidence/agentarts-v7-workflows/review.json'),
);
console.log(output);
