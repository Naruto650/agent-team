import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const REGISTRY_PATH = 'skills/agentarts-v7/roles/registry.json';
const BUILD_OUTPUT_A = 'dist/test-role-skills-a';
const BUILD_OUTPUT_B = 'dist/test-role-skills-b';

interface RoleSkill {
  id: string;
  displayName: string;
  skillName: string;
  description: string;
  path: string;
  responsibilities: string[];
  allowedTools: string[];
  requiredTokens: string[];
  status: string;
  platformState: string;
  runtimeState: string;
}

interface RoleRegistry {
  schemaVersion: string;
  status: string;
  truthBoundary: string;
  common: {
    gateTokens: string[];
    stampTypes: string[];
    reviewerSeparation: string;
    integrationSeparation: string;
    commanderChannel: string;
    requiredBodyTokens: string[];
    tokenEconomy: {
      source: string;
      mode: string;
      reportedBenchmark: string;
      cavemanMode: string;
      cavemanReportedClaim: string;
      requiredBodyTokens: string[];
    };
  };
  roles: RoleSkill[];
}

interface RoleBuildManifest {
  schemaVersion: string;
  status: string;
  truthBoundary: string;
  packages: Array<{
    role: string;
    skillName: string;
    zipFile: string;
    zipSha256: string;
    skillSha256: string;
    bytes: number;
    rootDirectory: string;
    files: string[];
    platformState: string;
    runtimeState: string;
  }>;
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as T;
}

function runNode(script: string, args: string[] = []): unknown {
  return JSON.parse(
    execFileSync(process.execPath, [script, ...args], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: 'pipe',
    }),
  ) as unknown;
}

function sha256(buffer: Buffer): string {
  return `sha256:${createHash('sha256').update(buffer).digest('hex')}`;
}

function readZipEntryNames(buffer: Buffer): string[] {
  const endSignature = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const endOffset = buffer.lastIndexOf(endSignature);
  if (endOffset < 0) throw new Error('ZIP end-of-central-directory record is missing');
  const totalEntries = buffer.readUInt16LE(endOffset + 10);
  let offset = buffer.readUInt32LE(endOffset + 16);
  const names: string[] = [];
  for (let index = 0; index < totalEntries; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error(`invalid central directory header at entry ${index}`);
    }
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    names.push(buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8'));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

function readStoredZipEntry(buffer: Buffer): { name: string; data: Buffer } {
  if (buffer.readUInt32LE(0) !== 0x04034b50) throw new Error('invalid local header');
  const compressedSize = buffer.readUInt32LE(18);
  const nameLength = buffer.readUInt16LE(26);
  const extraLength = buffer.readUInt16LE(28);
  const nameStart = 30;
  const dataStart = nameStart + nameLength + extraLength;
  return {
    name: buffer.subarray(nameStart, nameStart + nameLength).toString('utf8'),
    data: buffer.subarray(dataStart, dataStart + compressedSize),
  };
}

describe('AgentArts V7 governance role skills', () => {
  it('defines exactly Commander, Review and Integration as separated roles', async () => {
    const registry = await readJson<RoleRegistry>(REGISTRY_PATH);
    expect(registry.schemaVersion).toBe('agentarts-v7-role-skill-registry/v1');
    expect(registry.status).toBe('local-built/platform-unverified');
    expect(registry.truthBoundary).toContain('Upload, platform binding, invocation and trace evidence are not verified');
    expect(registry.roles.map((role) => role.id)).toEqual([
      'commander',
      'review',
      'integration',
    ]);
    expect(registry.common.commanderChannel).toBe('commander_only');
    expect(registry.common.reviewerSeparation).toBe('producer_and_reviewer_must_differ');
    expect(registry.common.integrationSeparation).toBe(
      'integration_operator_cannot_review_or_approve_own_merge',
    );
    expect(registry.common.tokenEconomy.source).toContain('Ponytail');
    expect(registry.common.tokenEconomy.mode).toBe('full-compact');
    expect(registry.common.tokenEconomy.reportedBenchmark).toContain('22%');
    expect(registry.common.tokenEconomy.reportedBenchmark).toContain(
      'not independently measured',
    );
    expect(registry.common.tokenEconomy.cavemanMode).toBe('caveman_default=full');
    expect(registry.common.tokenEconomy.cavemanReportedClaim).toContain('75%');
    expect(registry.common.tokenEconomy.requiredBodyTokens).toHaveLength(13);
    for (const role of registry.roles) {
      expect(role.allowedTools).not.toContain('bash');
      expect(role.allowedTools).toContain('read_file');
      expect(role.responsibilities.length).toBeGreaterThanOrEqual(3);
      expect(role.status).toBe('local-built');
      expect(role.platformState).toBe('not_uploaded');
      expect(role.runtimeState).toBe('not_invoked');
    }
  });

  it('passes the local validator and carries all role-specific controls', async () => {
    const result = runNode('scripts/agentarts-v7/validate-role-skills.mjs') as {
      status: string;
      roles: Array<{ role: string; sha256: string }>;
    };
    expect(result.status).toBe('passed');
    expect(result.roles.map((role) => role.role)).toEqual([
      'commander',
      'review',
      'integration',
    ]);
    for (const role of result.roles) {
      expect(role.sha256).toMatch(/^sha256:[0-9a-f]{64}$/);
    }
  });

  it('builds three deterministic role ZIPs with one exact root file each', async () => {
    const firstBuild = runNode('scripts/agentarts-v7/build-role-skills.mjs', [
      '--out',
      BUILD_OUTPUT_A,
    ]) as { status: string };
    const secondBuild = runNode('scripts/agentarts-v7/build-role-skills.mjs', [
      '--out',
      BUILD_OUTPUT_B,
    ]) as { status: string };
    expect(firstBuild.status).toBe('built');
    expect(secondBuild.status).toBe('built');

    const manifest = await readJson<RoleBuildManifest>(`${BUILD_OUTPUT_A}/manifest.json`);
    const repeatManifest = await readJson<RoleBuildManifest>(`${BUILD_OUTPUT_B}/manifest.json`);
    expect(manifest.schemaVersion).toBe('agentarts-v7-role-skill-build/v1');
    expect(manifest.status).toBe('local-built/platform-unverified');
    expect(manifest.truthBoundary).toContain('no AgentArts upload, binding or invocation is verified');
    expect(manifest.packages).toHaveLength(3);
    expect(repeatManifest.packages).toEqual(manifest.packages);

    for (const entry of manifest.packages) {
      const zip = await readFile(join(process.cwd(), BUILD_OUTPUT_A, entry.zipFile));
      expect(sha256(zip)).toBe(entry.zipSha256);
      expect(zip.length).toBe(entry.bytes);
      expect(entry.rootDirectory).toBe(entry.skillName);
      expect(entry.files).toEqual([`${entry.skillName}/SKILL.md`]);
      expect(readZipEntryNames(zip)).toEqual([`${entry.skillName}/SKILL.md`]);
      const stored = readStoredZipEntry(zip);
      expect(stored.name).toBe(`${entry.skillName}/SKILL.md`);
      const source = (
        await readFile(
          join(process.cwd(), 'skills', 'agentarts-v7', 'roles', entry.skillName, 'SKILL.md'),
          'utf8',
        )
      ).replace(/\r\n/g, '\n');
      expect(stored.data.toString('utf8')).toBe(source);
      expect(entry.platformState).toBe('not_uploaded');
      expect(entry.runtimeState).toBe('not_invoked');
    }
  });

  it('rejects self-review and tool escalation', async () => {
    const validator = (await import('../scripts/agentarts-v7/validate-role-skills.mjs')) as {
      validateRoleSkillMarkdown: (input: {
        markdown: string;
        role: RoleSkill;
        common: RoleRegistry['common'];
        label: string;
      }) => unknown;
    };
    const registry = await readJson<RoleRegistry>(REGISTRY_PATH);
    const reviewRole = registry.roles.find((role) => role.id === 'review');
    expect(reviewRole).toBeDefined();
    const source = await readFile(join(process.cwd(), reviewRole!.path), 'utf8');
    const selfReview = source.replaceAll('不得自审', '可以自审');
    const toolEscalation = source.replace(
      'allowed-tools: "read_file glob grep write_file edit_file"',
      'allowed-tools: "read_file bash"',
    );

    expect(() =>
      validator.validateRoleSkillMarkdown({
        markdown: selfReview,
        role: reviewRole!,
        common: registry.common,
        label: reviewRole!.path,
      }),
    ).toThrow(/不得自审/);
    expect(() =>
      validator.validateRoleSkillMarkdown({
        markdown: toolEscalation,
        role: reviewRole!,
        common: registry.common,
        label: reviewRole!.path,
      }),
    ).toThrow(/unsupported tool bash|allowed-tools/);
  });

  it('documents all seven local Skills and the cloud boundary', async () => {
    const documentation = await readFile(
      join(process.cwd(), 'docs', 'competition', 'agentarts-department-skills.md'),
      'utf8',
    );
    expect(documentation).toContain('agentteam-v7-commander');
    expect(documentation).toContain('agentteam-v7-review');
    expect(documentation).toContain('agentteam-v7-integration');
    expect(documentation).toContain('AgentArts 导入结果');
    expect(documentation).toContain('runtimeState=not_invoked');
    expect(documentation).toContain('四个部门 + 三个治理角色');
  });

  it('records seven platform imports with verified remote ZIP hashes', async () => {
    const evidence = await readJson<{
      skillCount: number;
      imports: Array<{
        kind: string;
        id: string;
        skillName: string;
        platformSkillId: string;
        status: string;
        source: string;
        localZipSha256: string;
        remoteStoredZipSha256: string;
        hashMatch: boolean;
        platformState: string;
        runtimeState: string;
      }>;
      invocation: { attempted: boolean; reason: string; runtimeState: string };
      truthBoundary: string;
    }>('docs/competition/evidence/agentarts-skill-platform-imports.json');

    expect(evidence.skillCount).toBe(7);
    expect(evidence.imports).toHaveLength(7);
    expect(evidence.imports.map((entry) => entry.skillName).sort()).toEqual(
      [
        'agentteam-v7-beautification-department',
        'agentteam-v7-commander',
        'agentteam-v7-development-department',
        'agentteam-v7-integration',
        'agentteam-v7-maintenance-department',
        'agentteam-v7-quality-department',
        'agentteam-v7-review',
      ].sort(),
    );
    for (const entry of evidence.imports) {
      expect(entry.platformSkillId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
      expect(entry.status).toBe('developed');
      expect(entry.source).toBe('import');
      expect(entry.hashMatch).toBe(true);
      expect(entry.remoteStoredZipSha256).toBe(entry.localZipSha256);
      expect(entry.platformState).toBe('imported');
      expect(entry.runtimeState).toBe('not_invoked');
    }
    expect(evidence.invocation.attempted).toBe(false);
    expect(evidence.invocation.runtimeState).toBe('not_invoked');
    expect(evidence.invocation.reason).toContain('no Agent or workflow binding control');
    expect(evidence.truthBoundary).toContain('not verified');
  });
});
