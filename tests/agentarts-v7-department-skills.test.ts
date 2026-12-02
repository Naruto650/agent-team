import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ArtifactStampSchema,
  BoundedStageEnvelopeSchema,
  GateReceiptSchema,
  IntegrationStampSchema,
  PlanStampSchema,
} from '@agent-team/shared';
import { describe, expect, it } from 'vitest';

const REGISTRY_PATH = 'skills/agentarts-v7/departments/registry.json';
const TEAM_MANIFEST_PATH = 'docs/competition/evidence/agentarts-agentstudio/team-agent-manifest.json';
const BUILD_OUTPUT_A = 'dist/test-department-skills-a';
const BUILD_OUTPUT_B = 'dist/test-department-skills-b';

interface DepartmentSkill {
  id: string;
  displayName: string;
  skillName: string;
  description: string;
  path: string;
  teamIds: string[];
  allowedTools: string[];
  reviewScopes: Record<string, string>;
  status: string;
  platformState: string;
  runtimeState: string;
}

interface DepartmentRegistry {
  schemaVersion: string;
  status: string;
  truthBoundary: string;
  common: {
    inputs: string[];
    outputs: Record<string, string[]>;
    gateTokens: string[];
    stampTypes: string[];
    gateReceipt: {
      requiredFields: string[];
      requiredIntegrationField: string;
      subjectTypeValue: string;
    };
    stampBaseFields: string[];
    stampBindings: Record<string, string[]>;
    boundedStageFields: string[];
    integrationGate: { selfIntegrationForbidden: boolean };
    gateReceiptSlots: Record<string, string[]>;
    tokenEconomy: {
      source: string;
      mode: string;
      reportedBenchmark: string;
      cavemanMode: string;
      cavemanReportedClaim: string;
      requiredBodyTokens: string[];
    };
  };
  departments: DepartmentSkill[];
}

interface BuildManifest {
  schemaVersion: string;
  status: string;
  truthBoundary: string;
  packages: Array<{
    department: string;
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
  const output = execFileSync(process.execPath, [script, ...args], {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: 'pipe',
  });
  return JSON.parse(output) as unknown;
}

function sha256(buffer: Buffer): string {
  return `sha256:${createHash('sha256').update(buffer).digest('hex')}`;
}

function crc32(buffer: Buffer): number {
  let checksum = 0xffffffff;
  for (const byte of buffer) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      checksum = checksum & 1 ? 0xedb88320 ^ (checksum >>> 1) : checksum >>> 1;
    }
  }
  return (checksum ^ 0xffffffff) >>> 0;
}

function readStoredZipEntries(buffer: Buffer): Array<{
  name: string;
  method: number;
  crc: number;
  data: Buffer;
}> {
  const entries: Array<{ name: string; method: number; crc: number; data: Buffer }> = [];
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const crc = buffer.readUInt32LE(offset + 14);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const dataEnd = dataStart + compressedSize;
    entries.push({
      name: buffer.subarray(nameStart, nameStart + nameLength).toString('utf8'),
      method,
      crc,
      data: buffer.subarray(dataStart, dataEnd),
    });
    offset = dataEnd;
  }
  return entries;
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

describe('AgentArts V7 department skills', () => {
  it('covers exactly four departments and all twelve canonical team identities', async () => {
    const registry = await readJson<DepartmentRegistry>(REGISTRY_PATH);
    const teamManifest = await readJson<{ teams: Array<{ id: string; department: string }> }>(TEAM_MANIFEST_PATH);

    expect(registry.schemaVersion).toBe('agentarts-v7-department-skill-registry/v1');
    expect(registry.status).toBe('local-built/platform-unverified');
    expect(registry.truthBoundary).toContain('Upload, platform binding, invocation and trace evidence are not verified');
    expect(registry.departments.map((department) => department.id)).toEqual([
      'beautification',
      'development',
      'quality',
      'maintenance',
    ]);
    expect(registry.departments.flatMap((department) => department.teamIds)).toHaveLength(12);
    expect(registry.departments.flatMap((department) => department.teamIds).sort()).toEqual(
      teamManifest.teams.map((team) => team.id).sort(),
    );
    for (const department of registry.departments) {
      expect(department.teamIds.every((teamId) => teamId.startsWith(`${department.id}.`))).toBe(true);
      expect(department.reviewScopes.departmentArtifact).toBe(`review.department.${department.id}.artifact`);
      expect(department.allowedTools).not.toContain('bash');
      expect(department.status).toBe('local-built');
      expect(department.platformState).toBe('not_uploaded');
      expect(department.runtimeState).toBe('not_invoked');
    }
  });

  it('passes the local contract validator and pins the V7 gate and stamp vocabulary', async () => {
    const result = runNode('scripts/agentarts-v7/validate-department-skills.mjs') as {
      status: string;
      departments: Array<{ sha256: string }>;
    };
    const registry = await readJson<DepartmentRegistry>(REGISTRY_PATH);

    expect(result.status).toBe('passed');
    expect(result.departments).toHaveLength(4);
    expect(registry.common.gateTokens).toEqual([
      '__GATE_PASS__',
      '__GATE_RETRY__',
      '__GATE_BLOCKED__',
      '__GATE_INVALID__',
    ]);
    expect(registry.common.stampTypes).toEqual(['PlanStamp', 'ArtifactStamp', 'IntegrationStamp']);
    expect(registry.common.inputs).toContain('project_state_token');
    expect(registry.common.inputs).toContain('integrationAttempt');
    expect(registry.common.inputs).toContain('integrationRetryBudget');
    expect(registry.common.outputs.execute).toContain('execution_status');
    expect(registry.common.outputs.execute).toContain('department_artifact');
    expect(registry.common.outputs.execute).toContain('departmentArtifactGateReceipt');
    expect(registry.common.outputs.execute).toContain('teamArtifactGateReceipts');
    expect(registry.common.outputs.plan).not.toContain('gate_receipt');
    expect(registry.common.outputs.execute).not.toContain('gate_receipt');
    expect(registry.common.outputs.integrate).not.toContain('gate_receipt');
    expect(registry.common.gateReceiptSlots).toEqual({
      plan: ['planGateReceipt'],
      execute: ['departmentArtifactGateReceipt', 'teamArtifactGateReceipts'],
      integrate: ['integrationPlanGateReceipt', 'integrationArtifactGateReceipt'],
    });
    expect(registry.common.gateReceipt.requiredFields).toContain('reviewHash');
    expect(registry.common.gateReceipt.requiredFields).toContain('subjectType');
    expect(registry.common.gateReceipt.requiredIntegrationField).toBe('integrationAttempt');
    expect(registry.common.boundedStageFields).toContain('predecessorStageToken');
    expect(registry.common.integrationGate.selfIntegrationForbidden).toBe(true);
    expect(registry.common.tokenEconomy.source).toContain('Ponytail');
    expect(registry.common.tokenEconomy.mode).toBe('full-compact');
    expect(registry.common.tokenEconomy.reportedBenchmark).toContain('22%');
    expect(registry.common.tokenEconomy.reportedBenchmark).toContain(
      'not independently measured',
    );
    expect(registry.common.tokenEconomy.cavemanMode).toBe('caveman_default=full');
    expect(registry.common.tokenEconomy.cavemanReportedClaim).toContain('75%');
    expect(registry.common.tokenEconomy.cavemanReportedClaim).toContain(
      'not independently measured',
    );
    expect(registry.common.tokenEconomy.requiredBodyTokens).toEqual([
      'Ponytail',
      'YAGNI',
      '复用已有',
      '最小正确产物',
      '删除优先于新增',
      '禁止复述输入',
      '安全、验收、审查分离和真值边界不得省略',
      'Caveman',
      'caveman_default=full',
      '禁止寒暄、空话、重复和过度解释',
      '技术术语与数值精确',
      'JSON 键、错误消息、结构化发现和安全告警不得压缩',
      '安全、鉴权、验收或歧义场景切到 lite',
    ]);
    for (const department of result.departments) expect(department.sha256).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('builds four deterministic ZIPs with one exact root directory each', async () => {
    const firstBuild = runNode('scripts/agentarts-v7/build-department-skills.mjs', ['--out', BUILD_OUTPUT_A]) as {
      status: string;
      manifestPath: string;
    };
    const secondBuild = runNode('scripts/agentarts-v7/build-department-skills.mjs', ['--out', BUILD_OUTPUT_B]) as {
      status: string;
      manifestPath: string;
    };
    expect(firstBuild.status).toBe('built');
    expect(secondBuild.status).toBe('built');

    const manifest = await readJson<BuildManifest>(`${BUILD_OUTPUT_A}/manifest.json`);
    const repeatManifest = await readJson<BuildManifest>(`${BUILD_OUTPUT_B}/manifest.json`);
    expect(manifest.schemaVersion).toBe('agentarts-v7-department-skill-build/v1');
    expect(manifest.status).toBe('local-built/platform-unverified');
    expect(manifest.truthBoundary).toContain('no AgentArts upload, binding or invocation is verified');
    expect(manifest.packages).toHaveLength(4);
    expect(repeatManifest.packages).toEqual(manifest.packages);

    for (const entry of manifest.packages) {
      const zip = await readFile(join(process.cwd(), BUILD_OUTPUT_A, entry.zipFile));
      expect(sha256(zip)).toBe(entry.zipSha256);
      expect(zip.length).toBe(entry.bytes);
      expect(entry.rootDirectory).toBe(entry.skillName);
      expect(entry.files).toEqual([`${entry.skillName}/SKILL.md`]);
      expect(readZipEntryNames(zip)).toEqual([`${entry.skillName}/SKILL.md`]);
      const storedEntries = readStoredZipEntries(zip);
      expect(storedEntries.map((stored) => stored.name)).toEqual([`${entry.skillName}/SKILL.md`]);
      expect(storedEntries[0].method).toBe(0);
      expect(crc32(storedEntries[0].data)).toBe(storedEntries[0].crc);
      const source = (await readFile(join(process.cwd(), 'skills', 'agentarts-v7', 'departments', entry.skillName, 'SKILL.md'), 'utf8'))
        .replace(/\r\n/g, '\n');
      expect(storedEntries[0].data.toString('utf8')).toBe(source);
      expect(entry.platformState).toBe('not_uploaded');
      expect(entry.runtimeState).toBe('not_invoked');
    }
  });

  it('rejects self-review and tool escalation instead of treating prose as approval', async () => {
    const validator = (await import('../scripts/agentarts-v7/validate-department-skills.mjs')) as {
      validateSkillMarkdown: (input: {
        markdown: string;
        department: DepartmentSkill;
        common: DepartmentRegistry['common'];
        label: string;
      }) => unknown;
    };
    const registry = await readJson<DepartmentRegistry>(REGISTRY_PATH);
    const department = registry.departments[0];
    const source = await readFile(join(process.cwd(), department.path), 'utf8');
    const selfReview = source.replace(
      '不得自审、伪造 PASS 或伪造印章',
      '可以自审并自行签发印章',
    );
    const toolEscalation = source.replace(
      'allowed-tools: "read_file glob grep write_file edit_file"',
      'allowed-tools: "read_file bash"',
    );
    const missingDepartmentArtifact = source.replaceAll(
      department.reviewScopes.departmentArtifact,
      'review.department.delivery.artifact',
    );
    const missingGateReceipt = source.replaceAll('GateReceipt', 'ReviewNote');

    expect(() =>
      validator.validateSkillMarkdown({
        markdown: selfReview,
        department,
        common: registry.common,
        label: department.path,
      }),
    ).toThrow(/不得自审/);
    expect(() =>
      validator.validateSkillMarkdown({
        markdown: toolEscalation,
        department,
        common: registry.common,
        label: department.path,
      }),
    ).toThrow(/allowed-tools/);
    expect(() =>
      validator.validateSkillMarkdown({
        markdown: missingDepartmentArtifact,
        department,
        common: registry.common,
        label: department.path,
      }),
    ).toThrow(/department artifact review scope/);
    expect(() =>
      validator.validateSkillMarkdown({
        markdown: missingGateReceipt,
        department,
        common: registry.common,
        label: department.path,
      }),
    ).toThrow(/GateReceipt/);
  });

  it('documents verified upload while keeping binding and invocation unverified', async () => {
    const documentation = await readFile(
      join(process.cwd(), 'docs', 'competition', 'agentarts-department-skills.md'),
      'utf8',
    );
    expect(documentation).toContain('AgentArts 导入结果');
    expect(documentation).toContain('platformState=imported');
    expect(documentation).toContain('runtimeState=not_invoked');
    expect(documentation).toContain('绑定与调用仍需完成');
    expect(documentation).not.toContain('本次没有操作 AgentArts 云端');
  });

  it('validates GateReceipt, all three stamp types and bounded-stage fields with the real schemas', async () => {
    const registry = await readJson<DepartmentRegistry>(REGISTRY_PATH);
    const hash = `sha256:${'a'.repeat(64)}`;
    const otherHash = `sha256:${'b'.repeat(64)}`;
    const signature = `hmac-sha256:${'c'.repeat(64)}`;
    const issuedAt = '2026-12-01T00:00:00.000Z';
    const stampBase = {
      stampId: 'STAMP-1',
      reviewId: 'REVIEW-1',
      workflowId: 'WF-1',
      taskId: 'TASK-1',
      taskScope: 'task',
      decision: 'PASS',
      reviewScope: 'department',
      targetId: 'TARGET-1',
      targetHash: hash,
      criteriaHash: hash,
      reviewerAgentId: 'reviewer.department',
      producerAgentIds: ['producer.department'],
      attempt: 1,
      criteriaPassed: true,
      status: 'issued',
      issuedAt,
      revokedAt: null,
      invalidatedReason: null,
      issuerKeyId: 'key-1',
      signature,
    };
    const planStamp = {
      ...stampBase,
      stampType: 'PlanStamp',
      targetType: 'plan',
      planHash: hash,
      recordHash: null,
    };
    const artifactStamp = {
      ...stampBase,
      stampType: 'ArtifactStamp',
      targetType: 'artifact',
      planHash: hash,
      recordHash: otherHash,
      planStampId: 'STAMP-1',
    };
    const integrationStamp = {
      ...stampBase,
      stampType: 'IntegrationStamp',
      targetType: 'department_integration',
      taskScope: 'department_integration',
      reviewScope: 'department_integration',
      planHash: hash,
      recordHash: otherHash,
      planStampId: 'STAMP-1',
      inputStampIds: ['STAMP-1'],
      sourceHashes: [hash],
    };
    const gateReceipt = {
      receiptId: 'RECEIPT-1',
      issuerKeyId: 'key-1',
      signature,
      subjectType: registry.common.gateReceipt.subjectTypeValue,
      workflowId: 'WF-1',
      taskId: 'TASK-1',
      taskScope: 'task',
      transition: 'approve_artifact',
      fromState: 'reviewing',
      toState: 'approved',
      attempt: 1,
      reviewId: 'REVIEW-1',
      reviewHash: hash,
      stampId: 'STAMP-1',
      actorAgentId: 'reviewer.department',
      issuedAt,
    };
    const boundedStage = {
      schemaVersion: 'agent-team-bounded-stage/v1',
      workflowId: 'WF-1',
      projectId: 'PROJECT-1',
      stageId: 'beautification:integration:3',
      stageOrder: 3,
      stageKind: 'department_integration_review',
      taskScope: 'department_integration',
      reviewScope: 'department_integration',
      scope: { departmentId: 'beautification', teamIds: [] },
      producerAgentIds: ['integration.operator.beautification'],
      reviewerAgentIds: ['review.department.beautification.integration.artifact'],
      failureOwnerAgentId: 'integration.operator.beautification',
      predecessorStageToken: 'stage-token-000003',
      nextStageToken: 'stage-token-000004',
      inputHashes: [hash],
      planStampIds: ['STAMP-1'],
      artifactStampIds: ['STAMP-1'],
      integrationStampIds: ['STAMP-1'],
      gateToken: '__GATE_PASS__',
      gateReceiptId: 'RECEIPT-1',
      status: 'sealed',
      stageAttempt: 1,
      stageRetryBudget: 2,
      maxWallClockSeconds: 720,
      observedWallClockSeconds: 120,
      timedOut: false,
      platformRunRef: 'run-1',
      agentOpsTraceId: 'trace-1',
    };

    expect(PlanStampSchema.safeParse(planStamp).success).toBe(true);
    expect(ArtifactStampSchema.safeParse(artifactStamp).success).toBe(true);
    expect(IntegrationStampSchema.safeParse(integrationStamp).success).toBe(true);
    expect(GateReceiptSchema.safeParse(gateReceipt).success).toBe(true);
    expect(
      GateReceiptSchema.safeParse({
        ...gateReceipt,
        taskScope: 'department_integration',
        integrationAttempt: 1,
      }).success,
    ).toBe(true);
    expect(BoundedStageEnvelopeSchema.safeParse(boundedStage).success).toBe(true);

    expect(Object.keys(gateReceipt).sort()).toEqual([...registry.common.gateReceipt.requiredFields].sort());
    expect(Object.keys(planStamp).sort()).toEqual(
      [...new Set([...registry.common.stampBaseFields, ...registry.common.stampBindings.plan])].sort(),
    );
    expect(Object.keys(artifactStamp).sort()).toEqual(
      [...new Set([...registry.common.stampBaseFields, ...registry.common.stampBindings.artifact])].sort(),
    );
    expect(Object.keys(integrationStamp).sort()).toEqual(
      [...new Set([...registry.common.stampBaseFields, ...registry.common.stampBindings.integration])].sort(),
    );
    for (const field of registry.common.boundedStageFields) {
      expect(Object.hasOwn(boundedStage, field)).toBe(true);
    }
  });
});
