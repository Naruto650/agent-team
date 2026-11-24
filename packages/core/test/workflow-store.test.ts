import { mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { JsonProjectStore } from '../src/store/json-store.js';
import type { WorkflowRecord } from '../src/workflow/types.js';

function workflow(): WorkflowRecord {
  return {
    id: 'WF-1',
    goal: 'Build a personal site',
    status: 'draft',
    plan: { title: 'Personal Site', summary: 'Build it', contracts: [], departments: [] },
    tasks: [],
    contracts: [],
    reviews: [],
    reworkRequests: [],
    integrations: [],
    createdAt: 't1',
    updatedAt: 't1',
  };
}

describe('JsonProjectStore', () => {
  it('initializes and round-trips workflow state', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-store-'));
    const store = new JsonProjectStore(root);
    await store.init();
    await store.writeWorkflow(workflow());

    expect(await store.readWorkflow()).toMatchObject({ id: 'WF-1', status: 'draft' });
  });

  it('appends events and reads them back', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-store-'));
    const store = new JsonProjectStore(root);
    await store.init();
    await store.appendEvent({ eventId: 'EV-1', type: 'workflow.created', ts: 't1', workflowId: 'WF-1', payload: {} });

    const lines = (await readFile(join(root, '.team', 'events.jsonl'), 'utf8')).trim().split(/\r?\n/);
    expect(lines).toHaveLength(1);
    expect(await store.readEvents()).toHaveLength(1);
  });
});
