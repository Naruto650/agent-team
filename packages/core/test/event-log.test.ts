import { mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { EventLog } from '../src/events/index.js';

async function makeLog() {
  const dir = await mkdtemp(join(tmpdir(), 'agent-team-events-'));
  return { dir, file: join(dir, 'events.jsonl'), log: new EventLog(join(dir, 'events.jsonl')) };
}

describe('EventLog', () => {
  it('appends JSONL events and reads them back', async () => {
    const { file, log } = await makeLog();
    await log.append({
      eventId: 'EV-1',
      type: 'workflow.started',
      ts: '2026-11-20T00:00:00Z',
      workflowId: 'WF-1',
      payload: {},
    });

    expect(await log.readAll()).toHaveLength(1);
    expect((await readFile(file, 'utf8')).trim().split('\n')).toHaveLength(1);
  });

  it('reads events after a given event id', async () => {
    const { log } = await makeLog();
    await log.append({ eventId: 'EV-1', type: 'a', ts: 't1', workflowId: 'WF-1', payload: {} });
    await log.append({ eventId: 'EV-2', type: 'b', ts: 't2', workflowId: 'WF-1', payload: {} });

    expect((await log.readAfter('EV-1')).map((event) => event.eventId)).toEqual(['EV-2']);
  });
});
