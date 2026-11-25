import { resolve } from 'node:path';
import { writeWorkflowArtifact } from './build-runtime.mjs';

const output = await writeWorkflowArtifact(
  'team',
  resolve('docs/competition/evidence/agentarts-v7-workflows/team.json'),
);
console.log(output);
