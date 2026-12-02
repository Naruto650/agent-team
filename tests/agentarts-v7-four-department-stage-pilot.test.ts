import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE = 'docs/competition/evidence/bounded-stage-execution/beautification-three-team-workflow-details.json';
const OUTPUT = 'docs/competition/evidence/bounded-stage-execution/four-department-stage-pilot-draft.json';

interface Draft {
  configs: {
    default_model: {
      model_name: string;
      model_type: string;
      model_deployment_id: string;
      model: string;
    };
    default_model_switch: boolean;
  };
  nodes: Array<{
    id: string;
    name: string;
    type: string;
    inputs: Array<{
      name: string;
      value: { type: string; content?: { ref_node_id?: string; ref_var_name?: string } };
    }>;
    configs: {
      code?: string;
      system_prompt?: string;
      isDefaultName?: boolean;
      max_tokens?: number;
      model?: {
        model_id: string;
        model_name: string;
        model_type: string;
        model_deployment_id: string;
        auth_id: string;
      };
    };
  }>;
  edges: Array<{ source: string; target: string; exception_branch: boolean }>;
  description: string;
  legacy: {
    status: string;
    reason: string;
    replacement: string;
  };
}

describe('four-department bounded-stage platform draft', () => {
  it('builds twelve reviewed team lanes and four independently reviewed departments', async () => {
    execFileSync(process.execPath, ['scripts/agentarts-v7/build-four-department-stage-pilot.mjs'], {
      cwd: process.cwd(),
      stdio: 'pipe',
    });
    const draft = JSON.parse(await readFile(join(process.cwd(), OUTPUT), 'utf8')) as Draft;
    expect(draft.nodes).toHaveLength(62);
    expect(draft.edges).toHaveLength(70);
    expect(draft.nodes.filter((node) => node.type === 'LLM')).toHaveLength(59);
    expect(draft.nodes.filter((node) => node.type === 'Code')).toHaveLength(1);
    expect(draft.description).toContain('LEGACY TEMPLATE ONLY');
    expect(draft.description).toContain('do not execute');
    expect(draft.description).toContain('not deployed');
    expect(draft.description).toContain('runtime validation not_run');
    expect(draft.legacy.status).toBe('retired');
    expect(draft.legacy.reason).toContain('fail-closed blocked branch');
    expect(draft.legacy.replacement).toContain('project-assembly.json');
    expect(draft.configs.default_model_switch).toBe(false);
    expect(draft.configs.default_model).toEqual({
      model_name: 'deepseek-v4.1-flash',
      model_type: 'LLM',
      model_deployment_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
      model: '82b924a6-0236-4053-8a5a-3a15d365af6d',
      openai: 'openai',
    });
    const nodeIds = new Set(draft.nodes.map((node) => node.id));
    const planSources = new Map(
      draft.edges
        .filter((edge) => /_plan$/.test(edge.target))
        .map((edge) => [edge.target, edge.source]),
    );
    for (const index of [0, 1, 2]) {
      expect(planSources.get(`node_stage4_team_${index}_plan`)).toBe('node_1795717656550');
    }
    for (const index of [3, 4, 5]) {
      expect(planSources.get(`node_stage4_team_${index}_plan`)).toBe(
        'node_stage4_development_review',
      );
    }
    for (const index of [6, 7, 8]) {
      expect(planSources.get(`node_stage4_team_${index}_plan`)).toBe(
        'node_stage4_quality_review',
      );
    }
    expect(
      draft.edges.filter((edge) => edge.source === 'node_start' && /_plan$/.test(edge.target)),
    ).toHaveLength(0);
    for (const edge of draft.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
    }

    for (const [departmentId, label, teamNames] of [
      ['development', 'Development', ['Frontend', 'Backend', 'Database']],
      ['quality', 'Quality', ['Test', 'Optimization', 'Security']],
      ['maintenance', 'Maintenance', ['Deployment', 'Operations', 'Iteration']],
    ] as const) {
      for (const teamName of teamNames) {
        for (const part of ['Plan', 'PlanReview', 'Execute', 'ArtifactReview']) {
          const node = draft.nodes.find((candidate) => candidate.name === `${teamName}_${part}`);
          expect(node?.type).toBe('LLM');
          expect(node?.configs.isDefaultName).toBe(false);
          expect(node?.configs.system_prompt).toContain('not_run');
          expect(node?.configs.model).toEqual({
            model_id: draft.configs.default_model.model,
            model_name: draft.configs.default_model.model_name,
            model_type: draft.configs.default_model.model_type,
            model_deployment_id: draft.configs.default_model.model_deployment_id,
            auth_id: 'cbef440a-4aa2-46e2-85bb-87b1cc0c3762',
          });
        }
      }
      const review = draft.nodes.find((node) => node.name === `${label}_IntegrationReview`);
      expect(review?.configs.system_prompt).toContain(`review.${departmentId}.integration`);
      const integrationId =
        departmentId === 'development'
          ? 'node_1796099174302'
          : `node_stage4_${departmentId}_integration`;
      expect(review?.inputs[0]?.value.content?.ref_node_id).toBe(integrationId);
      for (const edge of draft.edges.filter((edge) => edge.target === 'node_stage4_project_gate')) {
        expect(draft.nodes.some((node) => node.id === edge.source)).toBe(true);
      }
    }
  });

  it('validates every department before the project integration input', async () => {
    const draft = JSON.parse(await readFile(join(process.cwd(), OUTPUT), 'utf8')) as Draft;
    const gate = draft.nodes.find((node) => node.name === 'Project_Department_Evidence_Gate');
    expect(gate?.type).toBe('Code');
    expect(gate?.inputs.map((input) => input.name)).toEqual([
      'beautification',
      'development',
      'quality',
      'maintenance',
    ]);
    for (const input of gate?.inputs ?? []) {
      expect(input.value.type).toBe('ref');
      expect(input.value.content?.ref_var_name).toBe('raw_output');
      expect(draft.nodes.some((node) => node.id === input.value.content?.ref_node_id)).toBe(true);
    }
    expect(gate?.configs.code).toContain("item.get('decision') != '__GATE_PASS__'");
    expect(gate?.configs.code).toContain("item.get('integration_stamp_id') != stamp");
    expect(gate?.configs.code).toContain("'__GATE_INVALID__'");
    const integration = draft.nodes.find((node) => node.name === 'Four_Department_Project_Integration');
    expect(integration?.inputs.map((input) => input.name)).toEqual(['validated_inputs']);
    expect(integration?.inputs[0]?.value.content?.ref_node_id).toBe(gate?.id);
    expect(integration?.inputs[0]?.value.content?.ref_var_name).toBe('validated_inputs');
    expect(draft.edges).toContainEqual({
      source: gate?.id,
      target: integration?.id,
      exception_branch: false,
    });
    expect(draft.edges.some((edge) => edge.source === 'node_1795717656550' && edge.target === 'node_1796054535035')).toBe(false);
  });

  it('strictly parses fenced presentation while checking department evidence', async () => {
    const draft = JSON.parse(await readFile(join(process.cwd(), OUTPUT), 'utf8')) as Draft;
    const gate = draft.nodes.find((node) => node.name === 'Project_Department_Evidence_Gate');
    const code = gate?.configs.code ?? '';
    expect(code).toContain('def parse_payload(value)');
    expect(code).toContain("text.startswith('```')");
    expect(code).toContain('json.JSONDecoder().raw_decode');
    expect(code).toContain("item.get('reviewer_id') != 'review.' + department + '.integration'");
    expect(code).toContain("item.get('input_plan_stamp_ids')");
    expect(code).toContain("item.get('input_artifact_stamp_ids')");
    expect(code).not.toContain('repair');

    const executes = draft.nodes.filter((node) => node.name.endsWith('_Execute'));
    expect(executes).toHaveLength(12);
    expect(executes.every((node) => node.configs.max_tokens === 8000)).toBe(true);
    const reviews = draft.nodes.filter((node) => node.name.endsWith('_ArtifactReview'));
    expect(reviews).toHaveLength(12);
    expect(reviews.every((node) => node.configs.max_tokens === 3200)).toBe(true);
    expect(
      draft.nodes
        .filter((node) => node.type === 'LLM' && node.configs.system_prompt?.includes('JSON'))
        .every((node) => node.configs.system_prompt?.includes('输出约束（最高优先级）')),
    ).toBe(true);
    expect(
      draft.nodes
        .filter((node) => node.type === 'LLM')
        .every((node) => node.configs.model?.model_name === 'deepseek-v4.1-flash'),
    ).toBe(true);
  });
});
