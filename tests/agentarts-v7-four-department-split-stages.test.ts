import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const OUTPUT_DIR = 'docs/competition/evidence/bounded-stage-execution/four-department-stages';

interface StageWorkflow {
  name: string;
  description: string;
  nodes: Array<{
    id: string;
    name: string;
    type: string;
    inputs: Array<{ name: string; value: { content?: { ref_node_id?: string; ref_var_name?: string } } }>;
    configs?: { code?: string };
  }>;
  edges: Array<{ source: string; target: string; exception_branch: boolean }>;
}

async function readWorkflow(name: string): Promise<StageWorkflow> {
  return JSON.parse(
    await readFile(join(process.cwd(), OUTPUT_DIR, name), 'utf8'),
  ) as StageWorkflow;
}

describe('split bounded four-department workflows', () => {
  it('builds four department stages below the platform limit', async () => {
    execFileSync(
      process.execPath,
      ['scripts/agentarts-v7/build-four-department-split-stages.mjs'],
      { cwd: process.cwd(), stdio: 'pipe' },
    );
    for (const department of ['beautification', 'development', 'quality', 'maintenance']) {
      const workflow = await readWorkflow(`department-${department}.json`);
      expect(workflow.name.toLowerCase()).toContain(department);
      expect(workflow.nodes).toHaveLength(16);
      expect(workflow.edges).toHaveLength(17);
      const nodeIds = new Set(workflow.nodes.map((node) => node.id));
      for (const edge of workflow.edges) {
        expect(nodeIds.has(edge.source)).toBe(true);
        expect(nodeIds.has(edge.target)).toBe(true);
      }
      const end = workflow.nodes.find((node) => node.type === 'End');
      const review = workflow.nodes.find((node) => node.name.endsWith('_IntegrationReview'));
      expect(end?.inputs[0]?.value.content?.ref_node_id).toBe(review?.id);
      expect(workflow.description).toContain('execution_status=not_run');
    }
  });

  it('builds a six-node project assembly run that consumes four department JSONs', async () => {
    const workflow = await readWorkflow('project-assembly.json');
    expect(workflow.nodes).toHaveLength(6);
    expect(workflow.edges).toHaveLength(5);
    const gate = workflow.nodes.find((node) => node.name === 'Project_Department_Evidence_Gate');
    expect(gate?.inputs.map((input) => input.name)).toEqual(['query']);
    expect(gate?.configs?.code).toContain("parse_payload(args.get('query'))");
    expect(gate?.configs?.code).toContain("payload.get(department)");
    expect(workflow.description).toContain('four department review JSONs');
  });
});
