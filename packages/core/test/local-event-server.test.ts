import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { EventLog } from '../src/events/index.js';
import { startEventServer } from '../src/server/local-event-server.js';

describe('local event server', () => {
  it('requires a token and returns a snapshot', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-server-'));
    const log = new EventLog(join(dir, 'events.jsonl'));
    await log.append({
      eventId: 'EV-1',
      type: 'workflow.started',
      ts: 't1',
      workflowId: 'WF-1',
      payload: {},
    });
    const server = await startEventServer({ eventLog: log, token: 'secret' });

    try {
      const unauthorized = await fetch(`${server.url}/events?workflowId=WF-1`);
      expect(unauthorized.status).toBe(401);

      const response = await fetch(`${server.url}/events?workflowId=WF-1`, {
        headers: { authorization: 'Bearer secret' },
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ events: [{ eventId: 'EV-1' }] });
    } finally {
      await server.close();
    }
  });

  it('serves the optional dashboard shell', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-dashboard-'));
    await writeFile(join(dir, 'index.html'), '<h1>Agent Team 团队状态 施工事件</h1>', 'utf8');
    const log = new EventLog(join(dir, 'events.jsonl'));
    const server = await startEventServer({ eventLog: log, token: 'secret', dashboardDir: dir });

    try {
      const response = await fetch(`${server.url}/dashboard`);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('团队状态');
    } finally {
      await server.close();
    }
  });
});
