import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface SpikeDsl {
  schemaVersion: string;
  kind: string;
  truthBoundary: {
    localBuild: string;
    invocationRequiredForCapabilityVerification: boolean;
  };
  nodes: Array<{ id: string; type: string; config?: Record<string, unknown> }>;
  edges: Array<{ from: string; to: string; when?: string }>;
}

async function text(path: string): Promise<string> {
  return (await readFile(join(process.cwd(), path), 'utf8')).replace(/\r\n/g, '\n');
}

async function buildSpike(): Promise<SpikeDsl> {
  execFileSync(process.execPath, ['scripts/agentarts-v7/build-spike.mjs'], {
    cwd: process.cwd(),
    stdio: 'pipe',
  });
  return JSON.parse(
    await text('docs/competition/evidence/agentarts-v7-spike-dsl.json'),
  ) as SpikeDsl;
}

describe('AgentArts V7 contract and capability spike', () => {
  it('pins all four machine gate tokens and their disposition', async () => {
    const contract = await text('docs/competition/agentarts-v7-contract.md');
    for (const token of ['__GATE_PASS__', '__GATE_RETRY__', '__GATE_BLOCKED__', '__GATE_INVALID__']) {
      expect(contract).toContain(token);
    }
    expect(contract).toContain('Return to the original responsible Agent');
    expect(contract).toContain('only the Commander may adjudicate');
    expect(contract).toContain('do not consume retry budget');
  });

  it('builds a structurally valid capability DSL with every required node type', async () => {
    const dsl = await buildSpike();
    expect(dsl.schemaVersion).toBe('agentarts-workflow-dsl/v1');
    expect(dsl.kind).toBe('capability-spike');
    expect(dsl.truthBoundary.localBuild).toBe('structural-validation-only');
    expect(dsl.truthBoundary.invocationRequiredForCapabilityVerification).toBe(true);

    const nodeTypes = new Set(dsl.nodes.map((node) => node.type));
    for (const type of ['start', 'variable', 'code', 'loop', 'subworkflow', 'mcp', 'branch', 'end']) {
      expect(nodeTypes.has(type)).toBe(true);
    }
    const nodeIds = new Set(dsl.nodes.map((node) => node.id));
    expect(nodeIds.size).toBe(dsl.nodes.length);
    for (const edge of dsl.edges) {
      expect(nodeIds.has(edge.from)).toBe(true);
      expect(nodeIds.has(edge.to)).toBe(true);
    }
    const branchEdges = dsl.edges.filter((edge) => edge.from === 'gate_branch');
    expect(branchEdges.map((edge) => edge.when)).toEqual([
      '__GATE_PASS__',
      '__GATE_RETRY__',
      '__GATE_BLOCKED__',
      '__GATE_INVALID__',
    ]);
  });

  it('does not claim platform verification before a real console run', async () => {
    const evidence = await text('docs/competition/evidence/2026-11-25-agentarts-v7-spike.md');
    expect(evidence).toContain('`local-built / platform-unverified`');
    expect(evidence).toContain('Draft creation is not capability verification');
    expect(evidence).toContain('the preset node palette exposed');
    expect(evidence).toContain('does not prove execution');
    expect(evidence).toContain('- [ ] Code node execution');
    expect(evidence).toContain('- [ ] MCP/HTTP invocation from the workflow');
  });
});
