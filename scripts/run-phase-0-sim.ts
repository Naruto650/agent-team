import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { runFakeWorkflow } from '../packages/core/src/index.js';

const storeDir = await mkdtemp(join(tmpdir(), 'agent-team-phase-0-'));
const result = await runFakeWorkflow({ storeDir });

process.stdout.write(`${JSON.stringify({
  status: result.status,
  handoffs: result.handoffs,
  reviews: result.reviews,
  integrations: result.integrations,
  events: result.events.length,
  storeDir,
}, null, 2)}\n`);
