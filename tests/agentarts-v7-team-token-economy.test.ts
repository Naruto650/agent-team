import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const EVIDENCE = 'docs/competition/evidence/agentarts-team-token-economy.json';
const MANIFEST = 'docs/competition/evidence/agentarts-agentstudio/team-agent-manifest.json';

interface Evidence {
  platform: {
    model: string;
    skillId: string;
    skillName: string;
  };
  experiment: {
    agentId: string;
    prompt: string;
    baseline: {
      agentVersion: string;
      traceId: string;
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      latencySeconds: number;
      skillContentPresentInModelInput: boolean;
      modelFunctionDefinitions: number;
    };
    treatment: {
      agentVersion: string;
      traceId: string;
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      latencySeconds: number;
      skillContentPresentInModelInput: boolean;
      modelFunctionDefinitions: number;
    };
    delta: {
      totalTokenReductionPercent: number;
      outputTokenReductionPercent: number;
      inputTokenIncreasePercent: number;
      latencyReductionPercent: number;
    };
    boundary: string;
  };
  skillBindingObservation: {
    result: string;
    consequence: string;
  };
  rollout: {
    status: string;
    deployed: boolean;
    promptRulePresentInAllAgents: boolean;
    tokenEconomyRule: string[];
    agents: Array<{
      id: string;
      agentId: string;
      name: string;
      latestVersion: string;
    }>;
  };
  truthBoundary: string;
}

interface Manifest {
  teams: Array<{
    id: string;
    platformAgentId: string;
    assetName: string;
    versionName: string;
  }>;
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as T;
}

describe('AgentArts V7 team token economy evidence', () => {
  it('preserves the measured single-run A/B and honest Skill boundary', async () => {
    const evidence = await readJson<Evidence>(EVIDENCE);
    const { baseline, treatment, delta } = evidence.experiment;

    expect(evidence.platform.model).toBe('deepseek-v4.1-flash');
    expect(evidence.platform.skillName).toBe('agentteam-v7-maintenance-department');
    expect(evidence.experiment.agentId).toBe('36ca2d5f-3dce-4416-a0a7-49eb2a404c85');
    expect(baseline.agentVersion).toBe('v20261202112322');
    expect(treatment.agentVersion).toBe('v20261202113209');
    expect(baseline.traceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(treatment.traceId).toMatch(/^[0-9a-f-]{36}$/);

    expect(baseline.inputTokens + baseline.outputTokens).toBe(baseline.totalTokens);
    expect(treatment.inputTokens + treatment.outputTokens).toBe(treatment.totalTokens);
    expect(delta.totalTokenReductionPercent).toBeCloseTo(46.33, 2);
    expect(delta.outputTokenReductionPercent).toBeCloseTo(68.89, 2);
    expect(delta.inputTokenIncreasePercent).toBeCloseTo(25.18, 2);
    expect(delta.latencyReductionPercent).toBeCloseTo(55.61, 2);

    expect(baseline.skillContentPresentInModelInput).toBe(false);
    expect(treatment.skillContentPresentInModelInput).toBe(false);
    expect(baseline.modelFunctionDefinitions).toBe(0);
    expect(treatment.modelFunctionDefinitions).toBe(0);
    expect(evidence.skillBindingObservation.result).toBe('not_injected_into_model_input');
    expect(evidence.skillBindingObservation.consequence).toContain('inline prompt rule');
    expect(evidence.experiment.boundary).toContain('Single-run');
  });

  it('records all twelve submitted team versions with the inline rule and no deployment', async () => {
    const evidence = await readJson<Evidence>(EVIDENCE);
    const manifest = await readJson<Manifest>(MANIFEST);

    expect(evidence.rollout.status).toBe('platform_versions_submitted');
    expect(evidence.rollout.deployed).toBe(false);
    expect(evidence.rollout.promptRulePresentInAllAgents).toBe(true);
    expect(evidence.rollout.tokenEconomyRule).toHaveLength(4);
    expect(evidence.rollout.agents).toHaveLength(12);
    expect(new Set(evidence.rollout.agents.map((agent) => agent.agentId)).size).toBe(12);
    expect(new Set(evidence.rollout.agents.map((agent) => agent.latestVersion)).size).toBe(12);

    for (const agent of evidence.rollout.agents) {
      const registered = manifest.teams.find((team) => team.id === agent.id);
      expect(registered).toBeDefined();
      expect(agent.agentId).toBe(registered?.platformAgentId);
      expect(agent.name).toBe(registered?.assetName);
      expect(agent.latestVersion).toBe(registered?.versionName);
      expect(agent.latestVersion).toMatch(/^v\d{14}$/);
    }

    expect(evidence.truthBoundary).toContain('not deployed');
    expect(evidence.truthBoundary).toContain('single A/B run');
  });
});
