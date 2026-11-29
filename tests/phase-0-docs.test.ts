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

  it('keeps the construction record complete and linked from the canonical indexes', async () => {
    const record = await readFile(
      join(process.cwd(), 'docs/competition/construction-record.md'),
      'utf8',
    );
    expect(record.length).toBeGreaterThan(5000);
    for (const heading of [
      '# Agent Team 施工记录',
      '## 2. 施工时间线',
      '## 3. 当前验证基线',
      '## 4. 当前真实边界',
      '## 5. 关键决策记录',
      '## 6. 下一步施工计划',
      'Step 1：补齐第四阶段项目整合/最终验证',
      'Step 8：最终彩排与提交',
    ]) {
      expect(record).toContain(heading);
    }
    expect(record.includes('\u001b')).toBe(false);
    expect(record).not.toContain('`r`n');
    expect(record).toContain('不能声称');
    expect(record).toContain('AgentOps trace');
    const [rootReadme, docsIndex, competitionIndex] = await Promise.all([
      readFile(join(process.cwd(), 'README.md'), 'utf8'),
      readFile(join(process.cwd(), 'docs/README.md'), 'utf8'),
      readFile(join(process.cwd(), 'docs/competition/README.md'), 'utf8'),
    ]);
    expect(rootReadme).toContain('docs/competition/construction-record.md');
    expect(docsIndex).toContain('competition/construction-record.md');
    expect(competitionIndex).toContain('construction-record.md');
  });
});
