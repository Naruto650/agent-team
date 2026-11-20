import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('dashboard shell', () => {
  it('contains team status panels', async () => {
    const html = await readFile(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
    expect(html).toContain('Agent Team');
    expect(html).toContain('团队状态');
    expect(html).toContain('施工事件');
    expect(html).toContain('工作流状态');
    expect(html).toContain('任务列表');
  });
});

