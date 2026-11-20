import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { runFakeWorkflow } from '../src/simulation/fake-workflow.js';

describe('fake plugin-only workflow', () => {
  it('completes two integrations and three reviews', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agent-team-flow-'));
    const result = await runFakeWorkflow({ storeDir: dir });

    expect(result.status).toBe('done');
    expect(result.handoffs).toBe(3);
    expect(result.reviews).toBe(3);
    expect(result.integrations).toBe(2);
    expect(result.events.some((event) => event.type === 'workflow.completed')).toBe(true);
  });
});
