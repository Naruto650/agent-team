import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { V2Store } from '@agent-team/core';
import {
  makeCompleteGateSnapshot,
  makeGovernancePlan,
  makeOrganization,
  TEST_STAMP_ISSUER_KEY_ID,
  TEST_STAMP_SECRET,
} from '../../core/test/support/v2-fixtures.js';
import { runCli } from '../src/commands.js';

const roots: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function setup(callerAgentId = 'development.frontend') {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-v2-cli-'));
  roots.push(root);
  const organization = makeOrganization();
  const organizationPath = join(root, 'organization.json');
  const governancePath = join(root, 'governance-plan.json');
  await writeFile(organizationPath, JSON.stringify(organization), 'utf8');
  await writeFile(governancePath, JSON.stringify(makeGovernancePlan(organization)), 'utf8');
  vi.stubEnv('AGENT_TEAM_AGENT_ID', callerAgentId);
  vi.stubEnv('AGENT_TEAM_V2_ORGANIZATION_PATH', organizationPath);
  vi.stubEnv('AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH', governancePath);
  vi.stubEnv('AGENT_TEAM_AUTHORITY_SECRET', TEST_STAMP_SECRET);
  vi.stubEnv('AGENT_TEAM_AUTHORITY_KEY_ID', TEST_STAMP_ISSUER_KEY_ID);
  return root;
}

describe('V2 CLI commands', () => {
  it('submits a construction plan with the environment-bound agent identity', async () => {
    const root = await setup();
    const plan = makeCompleteGateSnapshot().plans.find(
      (candidate) => candidate.agentId === 'development.frontend',
    )!;
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];

    const code = await runCli(['plan-v2', 'submit', '--file', planPath], {
      cwd: root,
      write: (value) => output.push(value),
    });

    expect(code).toBe(0);
    expect(output.join('\n')).toContain(plan.planId);
    const store = new V2Store(root);
    await expect(store.readPlan(plan.planId)).resolves.toEqual(plan);
  });

  it('rejects plan impersonation and reports a machine-readable missing stamp', async () => {
    const root = await setup('development.database');
    const plan = makeCompleteGateSnapshot().plans.find(
      (candidate) => candidate.agentId === 'development.frontend',
    )!;
    const planPath = join(root, 'foreign-plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['plan-v2', 'submit', '--file', planPath], io)).toBe(1);
    expect(output.join('\n')).toMatch(/impersonate/i);

    output.length = 0;
    expect(await runCli(['stamp', 'verify', '--id', 'missing-stamp'], io)).toBe(0);
    expect(JSON.parse(output[0]!)).toMatchObject({ valid: false, code: 'MISSING_STAMP' });
  });
});
