import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { StateMcpService } from '../src/service.js';

describe('StateMcpService', () => {
  it('checks write scope and returns empty gates', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-mcp-'));
    const service = new StateMcpService(root);
    expect(service.checkWriteScope(['src/pages/index.ts'], ['src/pages/**'])).toEqual({
      allowed: true,
      rejected: [],
    });
    expect(service.checkWriteScope(['src/admin/index.ts'], ['src/pages/**']).allowed).toBe(false);
    expect(await service.getGateStatus()).toMatchObject({
      teamReview: false,
      departmentReview: false,
      finalReview: false,
      departmentIntegration: false,
      projectIntegration: false,
      accepted: false,
    });
  });

  it('records evidence as an append-only JSON line', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-evidence-'));
    const service = new StateMcpService(root);
    const record = await service.recordEvidence({
      workflowId: 'WF-1',
      taskId: 'T-1',
      kind: 'test',
      reference: 'test-result:vitest',
      summary: 'vitest passed',
    });
    expect(record.evidenceId).toMatch(/^EV-/);
    expect(await service.readEvidence()).toContainEqual(record);
  });
});
