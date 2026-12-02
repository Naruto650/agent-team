import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = 'docs/competition/evidence/agentarts-agentstudio';
const MANIFEST = `${ROOT}/team-agent-manifest.json`;
const EXPECTED_TEAM_IDS = [
  'beautification.ui', 'beautification.ux', 'beautification.visual',
  'development.frontend', 'development.backend', 'development.database',
  'quality.test', 'quality.optimization', 'quality.security',
  'maintenance.deployment', 'maintenance.operations', 'maintenance.iteration',
];

interface TeamAsset {
  id: string;
  displayName: string;
  department: string;
  departmentName: string;
  assetName: string;
  responsibilities: string[];
  existingPlatformAgentId: string | null;
  platformAgentId: string | null;
  versionName: string | null;
  deploymentState: string | null;
  resourceId: string;
  file: string;
  importState: string;
  promptHash: string;
  draftCreatedAt: number;
  draftUpdatedAt: number;
}

function stableDraftId(teamId: string): string {
  const hex = createHash('sha256').update(`agentarts-v7-team-draft:${teamId}`).digest('hex').slice(0, 32).split('');
  hex[12] = '5';
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8).join('')}-${hex.slice(8, 12).join('')}-${hex.slice(12, 16).join('')}-${hex.slice(16, 20).join('')}-${hex.slice(20).join('')}`;
}

async function manifest(): Promise<{ teams: TeamAsset[]; truthBoundary: string; builderRevision: string; generatedAt: string }> {
  return JSON.parse(await readFile(join(process.cwd(), MANIFEST), 'utf8'));
}

describe('AgentArts V7 AgentStudio team assets', () => {
  it('defines exactly twelve canonical team identities across four departments', async () => {
    const data = await manifest();
    expect(data.teams.map((team) => team.id)).toEqual(EXPECTED_TEAM_IDS);
    expect(new Set(data.teams.map((team) => team.resourceId)).size).toBe(12);
    for (const team of data.teams) expect(team.resourceId).toBe(stableDraftId(team.id));
    expect(new Set(data.teams.map((team) => team.assetName)).size).toBe(12);
    for (const department of ['beautification', 'development', 'quality', 'maintenance']) {
      expect(data.teams.filter((team) => team.department === department)).toHaveLength(3);
    }
    expect(data.truthBoundary).toContain('platform-verified only after');
    expect(data.builderRevision).toBe('v3-team-token-economy');
    expect(Number.isNaN(Date.parse(data.generatedAt))).toBe(false);
  });

  it('ships importable agent/provider/model JSONL with unique draft identities', async () => {
    const data = await manifest();
    const platformAgentIds = data.teams.map((team) => team.platformAgentId).filter((id): id is string => Boolean(id));
    for (const team of data.teams) {
      const source = await readFile(join(process.cwd(), ROOT, 'teams', team.file), 'utf8');
      const lines = source.trim().split(/\r?\n/).map(JSON.parse);
      for (const platformAgentId of platformAgentIds) expect(source).not.toContain(platformAgentId);
      expect(lines).toHaveLength(3);
      const [agent, provider, model] = lines;
      expect(agent.resource_type).toBe('agent');
      expect(agent.resource_id).toBe(team.resourceId);
      expect(agent.resource_name).toBe(team.assetName);
      expect(agent.dsl.agent_id).toBe(team.resourceId);
      expect(agent.dsl.name).toBe(team.assetName);
      expect(agent.metadata.id).toBe(team.resourceId);
      expect(agent.metadata.agent_id).toBe(team.resourceId);
      expect(agent.metadata.trace_id).toBe(team.resourceId);
      expect(agent.metadata.instructions).toBe(agent.dsl.instructions);
      expect(agent.metadata.dsl_path).toContain(`/agent/dsl/${team.resourceId}/`);
      expect(agent.metadata.ir_path).toContain(`/agent/ir/${team.resourceId}/`);
      expect(provider.resource_type).toBe('provider');
      expect(model.resource_type).toBe('model');
      expect(model.parents).toEqual([team.resourceId]);
      expect(agent.level2_resources).toContain(provider.resource_id);
      expect(agent.level2_resources).toContain(model.resource_id);
    }
  });

  it('enforces plan review, artifact review, peer rules and truthful execution disclosure', async () => {
    const data = await manifest();
    for (const team of data.teams) {
      const agent = JSON.parse((await readFile(join(process.cwd(), ROOT, 'teams', team.file), 'utf8')).split(/\r?\n/)[0]);
      const prompt = agent.dsl.instructions as string;
      expect(prompt).toContain(team.id);
      expect(prompt).toContain(`review.team.${team.id}.plan`);
      expect(prompt).toContain(`review.team.${team.id}.artifact`);
      expect(prompt).toContain('ConstructionPlan');
      expect(prompt).toContain('ConstructionRecord');
      expect(prompt).toContain('PlanStamp');
      expect(prompt).toContain('Peer Hub');
      expect(prompt).toContain('不直接面向最终用户');
      expect(prompt).toContain('execution_status=not_run');
      expect(prompt).toContain('不得自审、伪造 PASS 或伪造印章');
      expect(prompt).toContain('Token 经济（Ponytail+Caveman）');
      expect(prompt).toContain('只给结论与必要证据');
      expect(prompt).toContain('YAGNI');
      expect(prompt).toContain('代码、JSON 键、错误消息、结构化发现和安全告警不压缩');
      expect(prompt).toContain('简单任务默认最多 3 个 inputs、3 个 steps、4 个 acceptance、3 个 risks');
      expect(team.promptHash).toBe(`sha256:${createHash('sha256').update(prompt).digest('hex')}`);
    }
  });

  it('records twelve real platform assets and submitted versions without deployment', async () => {
    const data = await manifest();
    expect(data.teams).toHaveLength(12);
    expect(data.teams.every((team) => team.importState === 'platform-verified')).toBe(true);
    expect(new Set(data.teams.map((team) => team.platformAgentId)).size).toBe(12);
    expect(data.teams.some((team) => data.teams.some((other) => other.resourceId === team.platformAgentId))).toBe(false);
    expect(new Set(data.teams.map((team) => team.versionName)).size).toBe(12);
    for (const team of data.teams) {
      expect(team.platformAgentId).toMatch(/^[0-9a-f-]{36}$/);
      expect(team.existingPlatformAgentId).toBe(team.platformAgentId);
      expect(team.versionName).toMatch(/^v\d{14}$/);
      expect(team.deploymentState).toBe('not_deployed');
      expect(team.draftCreatedAt).toBeTypeOf('number');
      expect(team.draftUpdatedAt).toBeGreaterThanOrEqual(team.draftCreatedAt);
    }
  });
});
