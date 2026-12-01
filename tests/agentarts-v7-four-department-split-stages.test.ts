import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const OUTPUT_DIR = 'docs/competition/evidence/bounded-stage-execution/four-department-stages';

interface StageWorkflow {
  name: string;
  description: string;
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
    inputs: Array<{ name: string; value: { content?: { ref_node_id?: string; ref_var_name?: string } } }>;
    configs?: {
      code?: string;
      model?: {
        model_name: string;
        model_type: string;
        model_deployment_id: string;
        model: string;
      };
    };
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
      expect(workflow.configs.default_model_switch).toBe(false);
      expect(workflow.configs.default_model.model_name).toBe('deepseek-v4.1-flash-1017');
      expect(
        workflow.nodes
          .filter((node) => node.type === 'LLM')
          .every((node) => node.configs?.model?.model_name === 'deepseek-v4.1-flash-1017'),
      ).toBe(true);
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

  it('preserves the two model-access failures as non-PASS evidence', async () => {
    const record = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          OUTPUT_DIR,
          'beautification-model-access-blocker.json',
        ),
        'utf8',
      ),
    ) as {
      status: string;
      attempts: Array<{
        model: string;
        failureNode: string;
        errorCode: string;
        executionApiStatus: string;
        uiStatus: string;
      }>;
      departmentReviewArchived: boolean;
      gateDecision: string | null;
      executionStatus: string;
      truthBoundary: string;
      candidateRemediation: {
        cloudDraftSynced: boolean;
        platformValidation: {
          status: number;
          success: boolean;
          errors: string[];
        };
      };
    };
    expect(record.status).toBe('blocked_before_business_result');
    expect(record.attempts).toHaveLength(2);
    expect(record.attempts.map((attempt) => attempt.model)).toEqual([
      'glm.5.2-arkts-spark',
      'glm-5.3',
    ]);
    expect(
      record.attempts.every(
        (attempt) =>
          attempt.failureNode === 'UI_Plan' &&
          attempt.errorCode === 'AgentArts.02501024' &&
          attempt.executionApiStatus === 'running' &&
          attempt.uiStatus === 'failed',
      ),
    ).toBe(true);
    expect(record.departmentReviewArchived).toBe(false);
    expect(record.gateDecision).toBeNull();
    expect(record.executionStatus).toBe('not_run');
    expect(record.candidateRemediation.cloudDraftSynced).toBe(true);
    expect(record.candidateRemediation.platformValidation).toEqual({
      status: 200,
      success: true,
      errors: [],
    });
    expect(record.truthBoundary).toContain('not business GATE_RETRY');
    expect(record.truthBoundary).toContain('No PASS');
  });

  it('archives platform validation for every split stage', async () => {
    const record = JSON.parse(
      await readFile(
        join(process.cwd(), OUTPUT_DIR, 'stage-definition-validation.json'),
        'utf8',
      ),
    ) as {
      workflowResourceId: string;
      workflowReusedSequentially: boolean;
      stages: Array<{
        file: string;
        saveStatus: number;
        nodeCount: number;
        validateStatus: number;
        success: boolean;
        errors: string[];
      }>;
      restoredDraft: { file: string; saveStatus: number; nodeCount: number };
      truthBoundary: string;
    };
    expect(record.workflowResourceId).toBe(
      '4d4f2317-5485-4d89-8216-4f5cd279ddad',
    );
    expect(record.workflowReusedSequentially).toBe(true);
    expect(record.stages.map((stage) => stage.file)).toEqual([
      'department-beautification.json',
      'department-development.json',
      'department-quality.json',
      'department-maintenance.json',
      'project-assembly.json',
    ]);
    expect(
      record.stages.every(
        (stage) =>
          stage.saveStatus === 200 &&
          stage.validateStatus === 200 &&
          stage.success &&
          stage.errors.length === 0,
      ),
    ).toBe(true);
    expect(record.stages.slice(0, 4).every((stage) => stage.nodeCount === 16)).toBe(
      true,
    );
    expect(record.stages[4]?.nodeCount).toBe(6);
    expect(record.restoredDraft).toEqual({
      file: 'department-beautification.json',
      saveStatus: 200,
      nodeCount: 16,
    });
    expect(record.truthBoundary).toContain('does not prove');
  });

  it('records the custom model availability failure as unavailable', async () => {
    const record = JSON.parse(
      await readFile(
        join(process.cwd(), OUTPUT_DIR, 'custom-model-availability-test.json'),
        'utf8',
      ),
    ) as {
      result: {
        status: string;
        upstreamHttpStatus: number;
        upstreamReason: string;
        finalContent: string;
      };
      request: { httpStatus: number; responseMode: string };
      model: { modelName: string; protocol: string };
      truthBoundary: string;
    };
    expect(record.request.httpStatus).toBe(200);
    expect(record.request.responseMode).toBe('SSE');
    expect(record.model).toMatchObject({
      modelName: 'deepseek-v4.1-flash-1017',
      protocol: 'standard OpenAI',
    });
    expect(record.result.status).toBe('unavailable');
    expect(record.result.upstreamHttpStatus).toBe(503);
    expect(record.result.upstreamReason).toContain('个人智能路由池没有活跃候选');
    expect(record.result.finalContent).toBe('');
    expect(record.truthBoundary).toContain('not a successful model availability test');
  });

  it('records the successful custom model retest separately', async () => {
    const record = JSON.parse(
      await readFile(
        join(process.cwd(), OUTPUT_DIR, 'custom-model-availability-retest.json'),
        'utf8',
      ),
    ) as {
      request: { httpStatus: number; responseMode: string; prompt: string };
      result: { status: string; finalContent: string; outputTokens: number };
      truthBoundary: string;
    };
    expect(record.request).toMatchObject({
      httpStatus: 200,
      responseMode: 'SSE',
      prompt: '请只输出OK',
    });
    expect(record.result).toMatchObject({
      status: 'available',
      finalContent: 'OK',
      outputTokens: 3,
    });
    expect(record.truthBoundary).toContain('does not prove');
    expect(record.truthBoundary).toContain('four-department workflow');
  });
});
