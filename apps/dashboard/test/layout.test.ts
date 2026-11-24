import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('dashboard mission control layout', () => {
  it('contains the organization, task, event, gate and detail surfaces', async () => {
    const html = await readFile(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
    expect(html).toContain('data-view="mission-control"');
    expect(html).toContain('id="org-chart"');
    expect(html).toContain('id="task-board"');
    expect(html).toContain('id="event-timeline"');
    expect(html).toContain('id="gate-strip"');
    expect(html).toContain('id="task-detail"');
    expect(html).toContain('id="evidence-list"');
    expect(html).toContain('id="trace-summary"');
    expect(html).toContain('AgentArts 证据');
    expect(html).toContain('Agent Team');
  });
});
