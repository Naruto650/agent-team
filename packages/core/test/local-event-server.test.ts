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

describe('SSE stream', () => {
  it('streams new events using a query token', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-sse-'));
    const log = new EventLog(join(dir, 'events.jsonl'));
    const server = await startEventServer({ eventLog: log, token: 'secret' });
    const controller = new AbortController();

    try {
      const response = await fetch(
        `${server.url}/events/stream?workflowId=WF-1&token=secret`,
        { signal: controller.signal },
      );
      expect(response.status).toBe(200);
      const reader = response.body?.getReader();
      expect(reader).toBeTruthy();

      await log.append({
        eventId: 'EV-2',
        type: 'workflow.started',
        ts: 't2',
        workflowId: 'WF-1',
        payload: {},
      });

      let received = '';
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const chunk = await Promise.race([
          reader!.read(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('stream timeout')), 3_000),
          ),
        ]);
        received += new TextDecoder().decode(chunk.value);
        if (received.includes('workflow.started')) {
          break;
        }
      }
      expect(received).toContain('workflow.started');
    } finally {
      controller.abort();
      await server.close();
    }
  });
});


describe('snapshot API', () => {
  it('returns a workflow snapshot when authorized', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-snapshot-'));
    const log = new EventLog(join(dir, 'events.jsonl'));
    const server = await startEventServer({
      eventLog: log,
      token: 'secret',
      snapshotProvider: () => ({ workflow: { id: 'WF-1', status: 'running' }, tasks: [] }),
    });

    try {
      const response = await fetch(`${server.url}/snapshot?workflowId=WF-1`, {
        headers: { authorization: 'Bearer secret' },
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ snapshot: { workflow: { id: 'WF-1' } } });
    } finally {
      await server.close();
    }
  });
});
