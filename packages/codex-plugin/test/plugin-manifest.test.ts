import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('plugin manifest', () => {
  it('contains required fields and skill directory', async () => {
    const manifestPath = fileURLToPath(new URL('../.codex-plugin/plugin.json', import.meta.url));
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

    expect(manifest.name).toBe('agent-team');
    expect(manifest.skills).toBe('./skills/');
    expect(manifest.interface.displayName).toBe('Agent Team');
    expect(manifest.license).toBeTruthy();
  });

  it('documents explicit activation and ProjectGuard requirements', async () => {
    const skillPath = fileURLToPath(new URL('../skills/agent-team/SKILL.md', import.meta.url));
    const skill = await readFile(skillPath, 'utf8');

    expect(skill).toContain('allow_implicit_invocation: false');
    expect(skill).toContain('explicit');
    expect(skill).toContain('ProjectGuard');
    expect(skill).toContain('agent-team init');
    expect(skill).toContain('agent-team run');
    expect(skill).toContain('--runner zcode');
  });
});


