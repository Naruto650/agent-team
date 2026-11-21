import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('zcode plugin manifest', () => {
  it('contains required ZCode plugin fields', async () => {
    const path = fileURLToPath(new URL('../.zcode-plugin/plugin.json', import.meta.url));
    const manifest = JSON.parse(await readFile(path, 'utf8'));

    expect(manifest.name).toBe('agent-team');
    expect(manifest.skills).toBe('skills');
    expect(manifest.license).toBe('MIT');
  });

  it('documents zcode runner and explicit activation', async () => {
    const path = fileURLToPath(new URL('../skills/agent-team/SKILL.md', import.meta.url));
    const skill = await readFile(path, 'utf8');
    expect(skill).toContain('allow_implicit_invocation: false');
    expect(skill).toContain('--runner zcode');
    expect(skill).toContain('ProjectGuard');
  });
});

describe('zcode marketplace manifest', () => {
  it('lists the agent-team plugin from the local marketplace', async () => {
    const path = fileURLToPath(new URL('../../../zcode-marketplace/marketplace.json', import.meta.url));
    const manifest = JSON.parse(await readFile(path, 'utf8'));
    expect(manifest.name).toBe('agent-team-local');
    expect(manifest.plugins).toContainEqual(
      expect.objectContaining({ name: 'agent-team', source: './plugins/agent-team' }),
    );
  });
});

describe('bundled zcode cli', () => {
  it('contains a runnable bundled CLI', async () => {
    const path = fileURLToPath(new URL('../bin/agent-team.mjs', import.meta.url));
    expect((await stat(path)).size).toBeGreaterThan(10_000);
    expect(await readFile(path, 'utf8')).toContain('workflow done');
  });
});
