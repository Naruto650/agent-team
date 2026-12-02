import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('dashboard shell', () => {
  it('contains team status panels', async () => {
    const html = await readFile(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
    expect(html).toContain('Agent Team');
    expect(html).toContain('指挥结构');
    expect(html).toContain('任务板');
    expect(html).toContain('实时事件');
    expect(html).toContain('质量关卡');
    expect(html).toContain('生产 Trace');
  });
});
