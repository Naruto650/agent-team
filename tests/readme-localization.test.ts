import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const localizedReadmes = [
  'README.zh-CN.md',
  'README.zh-TW.md',
  'README.ja.md',
  'README.ko.md',
  'README.es.md',
  'README.fr.md',
  'README.de.md',
  'README.pt-BR.md',
  'README.ru.md',
  'README.ar.md',
];

describe('README localization', () => {
  it('links every supported language from the root README', async () => {
    const root = await readFile(join(process.cwd(), 'README.md'), 'utf8');
    for (const file of localizedReadmes) {
      expect(root).toContain(`docs/readme/${file}`);
    }
  });

  it('provides a navigable quick-start in every localized README', async () => {
    for (const file of localizedReadmes) {
      const content = await readFile(join(process.cwd(), 'docs/readme', file), 'utf8');
      expect(content).toContain('../../README.md');
      expect(content).toContain('pnpm agent-team');
      expect(content).toContain('../competition/COMPETITION_RULES.md');
      expect(content.length).toBeGreaterThan(1000);
    }
  });
});