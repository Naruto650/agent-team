import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MANIFEST = 'docs/competition/evidence/agentarts-native-multiagent/manifest.json';

interface Child {
  id: string;
  type?: string;
  name: string;
  resourceId?: string;
  versionId: string;
  versionName?: string;
  isDefault?: boolean;
}

interface App {
  id: string;
  role: 'commander' | 'department';
  name: string;
  resourceId: string;
  versionName: string;
  versionId: string | null;
  versionIdAvailability?: string;
  deploymentState: string;
  userFacing: boolean;
  teamIdentities?: string[];
  children: Child[];
}

interface NativeMultiAgentManifest {
  status: string;
  truthBoundary: string;
  listCapturedAt: string;
  manifestUpdatedAt: string;
  platform: { listCount: number; listScreenshot: string; listScreenshotSha256: string };
  hierarchy: { levels: string[]; nativeNestedMultiAgentDepth: number; businessDepartments: string[] };
  apps: App[];
  platformConstraints: string[];
  observedRouting: { result: string; completionStatus: string; draftState: string };
  routingEvidence: {
    level: string;
    commanderCallDetailScreenshot: string;
    commanderCallDetailScreenshotSha256: string;
    beautificationTimeoutScreenshot: string;
    beautificationTimeoutScreenshotSha256: string;
    boundary: string;
  };
  pending: string[];
}

async function manifest(): Promise<NativeMultiAgentManifest> {
  return JSON.parse(await readFile(join(process.cwd(), MANIFEST), 'utf8'));
}

async function fileSha256(relativePath: string): Promise<string> {
  const bytes = await readFile(join(process.cwd(), relativePath));
  return `sha256:${createHash('sha256').update(bytes).digest('hex').toUpperCase()}`;
}

describe('AgentArts V7 native multi-agent evidence', () => {
  it('records one commander and four department multi-agents without deployment', async () => {
    const data = await manifest();
    expect(data.status).toBe('created_versioned_not_deployed');
    expect(data.platform.listCount).toBe(5);
    expect(data.apps).toHaveLength(5);
    expect(data.apps.filter((app) => app.role === 'commander')).toHaveLength(1);
    expect(data.apps.filter((app) => app.role === 'department')).toHaveLength(4);
    expect(new Set(data.apps.map((app) => app.resourceId)).size).toBe(5);
    expect(new Set(data.apps.map((app) => app.versionName)).size).toBe(5);
    expect(data.apps.every((app) => app.deploymentState === 'not_deployed')).toBe(true);
    expect(Number.isNaN(Date.parse(data.listCapturedAt))).toBe(false);
    expect(Number.isNaN(Date.parse(data.manifestUpdatedAt))).toBe(false);
  });

  it('matches commander children to the four department applications', async () => {
    const data = await manifest();
    const commander = data.apps.find((app) => app.role === 'commander');
    const departments = data.apps.filter((app) => app.role === 'department');
    expect(commander).toBeDefined();
    expect(commander?.userFacing).toBe(true);
    expect(departments.every((app) => !app.userFacing)).toBe(true);
    expect(commander?.children.map((child) => child.id).sort()).toEqual([
      'beautification', 'development', 'maintenance', 'quality',
    ]);
    for (const child of commander?.children ?? []) {
      const department = departments.find((app) => app.id === child.id);
      expect(department).toBeDefined();
      expect(child.resourceId).toBe(department?.resourceId);
      expect(child.versionId).toBe(department?.versionId);
      expect(child.versionName).toBe(department?.versionName);
    }
  });

  it('maps each department to three canonical teams and a complete workflow reference', async () => {
    const data = await manifest();
    const departments = data.apps.filter((app) => app.role === 'department');
    expect(departments.map((app) => app.id).sort()).toEqual([
      'beautification', 'development', 'maintenance', 'quality',
    ]);
    for (const department of departments) {
      expect(department.teamIdentities).toHaveLength(3);
      expect(department.teamIdentities?.every((id) => id.startsWith(`${department.id}.`))).toBe(true);
      expect(department.children).toHaveLength(1);
      const child = department.children[0];
      expect(child.type).toBe('workflow');
      expect(child.resourceId).toMatch(/^[0-9a-f-]{36}$/);
      expect(child.versionId).toMatch(/^\d+$/);
      expect(child.versionName).toMatch(/^v\d{14}$/);
    }
  });

  it('verifies screenshot hashes and leaves routing at UI-observed evidence level', async () => {
    const data = await manifest();
    await expect(stat(join(process.cwd(), data.platform.listScreenshot))).resolves.toBeDefined();
    await expect(stat(join(process.cwd(), data.routingEvidence.commanderCallDetailScreenshot))).resolves.toBeDefined();
    await expect(stat(join(process.cwd(), data.routingEvidence.beautificationTimeoutScreenshot))).resolves.toBeDefined();
    expect(await fileSha256(data.platform.listScreenshot)).toBe(data.platform.listScreenshotSha256);
    expect(await fileSha256(data.routingEvidence.commanderCallDetailScreenshot)).toBe(data.routingEvidence.commanderCallDetailScreenshotSha256);
    expect(await fileSha256(data.routingEvidence.beautificationTimeoutScreenshot)).toBe(data.routingEvidence.beautificationTimeoutScreenshotSha256);
    expect(data.routingEvidence.level).toBe('ui_observed_not_trace_exported');
    expect(data.routingEvidence.boundary).toContain('not as an AgentOps trace');
  });

  it('discloses platform limits and the incomplete routing result', async () => {
    const data = await manifest();
    expect(data.hierarchy.levels).toEqual(['commander', 'department', 'team']);
    expect(data.hierarchy.nativeNestedMultiAgentDepth).toBe(2);
    expect(data.platformConstraints.join(' ')).toContain('no native single-agent node');
    expect(data.platformConstraints.join(' ')).toContain('not the submitted single-agent cards directly');
    expect(data.observedRouting.result).toBe('classification_option_observed_then_separate_child_timeout');
    expect(data.observedRouting.completionStatus).toBe('timed_out_at_15_minute_stream_limit');
    expect(data.observedRouting.draftState).toContain('restored after the timeout observation');
    expect(data.pending.join(' ')).toContain('15-minute stream limit');
    expect(data.pending.join(' ')).toContain('AgentOps trace');
    expect(data.truthBoundary).toContain('does not prove');
  });
});
