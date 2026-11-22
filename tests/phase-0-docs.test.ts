import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('phase 0 docs', () => {
  it('documents workflow, events, security and the phase report', async () => {
    const files = [
      'docs/protocol/workflow.md',
      'docs/protocol/events.md',
      'docs/protocol/security.md',
      'docs/legacy/phase-0-report.md',
    ];

    for (const file of files) {
      const content = await readFile(join(process.cwd(), file), 'utf8');
      expect(content.length).toBeGreaterThan(200);
    }
  });
});
