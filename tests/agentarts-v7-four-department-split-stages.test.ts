import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const OUTPUT_DIR = 'docs/competition/evidence/bounded-stage-execution/four-department-stages';

interface StageWorkflow {
  name: string;
  description: string;
  legacy?: unknown;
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
      required?: boolean;
      value: { content?: { ref_node_id?: string; ref_var_name?: string } };
    }>;
    configs?: {
      code?: string;
      model?: {
        model_id: string;
        model_name: string;
        model_type: string;
        model_deployment_id: string;
        auth_id: string;
      };
    };
    branches?: Array<{
      id: string;
      configs?: {
        conditions?: Array<{
          left: { value: { content?: { ref_node_id?: string; ref_var_name?: string } } };
          right: { value: { content?: string } };
        }>;
      };
    }>;
  }>;
  edges: Array<{
    source: string;
    target: string;
    exception_branch: boolean;
    branch?: string;
  }>;
}

async function readWorkflow(name: string): Promise<StageWorkflow> {
  return JSON.parse(
    await readFile(join(process.cwd(), OUTPUT_DIR, name), 'utf8'),
  ) as StageWorkflow;
}

function runPythonCode(code: string, args: unknown): Record<string, unknown> {
  const program = `${code}
import sys
result = main(json.loads(sys.stdin.buffer.read().decode('utf-8')))
sys.stdout.buffer.write(json.dumps(result, ensure_ascii=False).encode('utf-8'))
`;
  const output = execFileSync('python', ['-c', program], {
    input: JSON.stringify(args),
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  });
  return JSON.parse(output) as Record<string, unknown>;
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
      expect(workflow.legacy).toBeUndefined();
      expect(workflow.name.toLowerCase()).toContain(department);
      expect(workflow.nodes).toHaveLength(16);
      expect(workflow.edges).toHaveLength(15);
      const nodeIds = new Set(workflow.nodes.map((node) => node.id));
      for (const edge of workflow.edges) {
        expect(nodeIds.has(edge.source)).toBe(true);
        expect(nodeIds.has(edge.target)).toBe(true);
      }
      expect(workflow.edges.filter((edge) => edge.source === 'node_start')).toHaveLength(1);
      const planNodeIds = new Set(
        workflow.nodes.filter((node) => node.name.endsWith('_Plan')).map((node) => node.id),
      );
      const artifactReviewNodeIds = new Set(
        workflow.nodes
          .filter((node) => node.name.endsWith('_ArtifactReview'))
          .map((node) => node.id),
      );
      expect(
        workflow.edges.filter(
          (edge) =>
            artifactReviewNodeIds.has(edge.source) &&
            planNodeIds.has(edge.target),
        ),
      ).toHaveLength(2);
      const end = workflow.nodes.find((node) => node.type === 'End');
      const review = workflow.nodes.find((node) => node.name.endsWith('_IntegrationReview'));
      expect(end?.inputs[0]?.value.content?.ref_node_id).toBe(review?.id);
      expect(workflow.description).toContain('execution_status=not_run');
      expect(workflow.configs.default_model_switch).toBe(false);
      expect(workflow.configs.default_model).toEqual({
        model: '82b924a6-0236-4053-8a5a-3a15d365af6d',
        model_deployment_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
        model_name: 'deepseek-v4.1-flash',
        model_type: 'LLM',
        openai: 'openai',
      });
      expect(
        workflow.nodes
          .filter((node) => node.type === 'LLM')
          .every(
            (node) =>
              node.configs?.model?.model_name === 'deepseek-v4.1-flash' &&
              node.configs.model.model_id === '82b924a6-0236-4053-8a5a-3a15d365af6d' &&
              node.configs.model.auth_id === 'cbef440a-4aa2-46e2-85bb-87b1cc0c3762',
          ),
      ).toBe(true);
    }
  });

  it('builds a ten-node fail-closed project assembly run', async () => {
    const workflow = await readWorkflow('project-assembly.json');
    expect(workflow.legacy).toBeUndefined();
    expect(workflow.nodes).toHaveLength(10);
    expect(workflow.edges).toHaveLength(10);

    const gate = workflow.nodes.find(
      (node) => node.name === 'Project_Department_Evidence_Gate',
    );
    const branch = workflow.nodes.find(
      (node) => node.name === 'Project Department Evidence - PASS',
    );
    const blocked = workflow.nodes.find(
      (node) => node.name === 'Project Department Evidence - Blocked Result',
    );
    const finalGate = workflow.nodes.find(
      (node) => node.name === 'Project Final Deterministic Gate',
    );
    const join = workflow.nodes.find(
      (node) => node.name === 'Project Assembly Result Join',
    );
    const integration = workflow.nodes.find(
      (node) => node.name === 'Four_Department_Project_Integration',
    );
    const end = workflow.nodes.find((node) => node.type === 'End');

    expect(gate?.inputs.map((input) => input.name)).toEqual(['query']);
    expect(gate?.configs?.code).toContain("parse_payload(args.get('query'))");
    expect(gate?.configs?.code).toContain('def same_stamp_set');
    expect(gate?.configs?.code).toContain('wrong_plan_stamps');
    expect(gate?.configs?.code).toContain('wrong_artifact_stamps');
    expect(gate?.configs?.code).toContain('invalid_query');

    const condition = branch?.branches?.find((item) => item.id === 'if')
      ?.configs?.conditions?.[0];
    expect(condition?.left.value.content?.ref_node_id).toBe(gate?.id);
    expect(condition?.left.value.content?.ref_var_name).toBe('gate_token');
    expect(condition?.right.value.content).toBe('__GATE_PASS__');

    expect(workflow.edges).toContainEqual({
      source: branch?.id,
      target: integration?.id,
      exception_branch: false,
      branch: 'if',
    });
    expect(workflow.edges).toContainEqual({
      source: branch?.id,
      target: blocked?.id,
      exception_branch: false,
      branch: 'default',
    });

    expect(finalGate?.configs?.code).toContain(
      'EXPECTED_PROJECT_ARTIFACT_STAMP',
    );
    expect(finalGate?.configs?.code).toContain('missing_final_artifact_hash');
    expect(finalGate?.configs?.code).toContain('ALLOWED_RUNTIME');
    expect(finalGate?.configs?.code).toContain(
      'runtime_passed_without_execution',
    );
    expect(finalGate?.inputs.map((input) => input.name)).toEqual([
      'commander_output',
      'project_review_output',
      'department_gate_token',
      'artifact_acceptance',
    ]);
    expect(join?.inputs.find((input) => input.name === 'blocked_output')?.required).toBe(
      false,
    );
    expect(join?.inputs.find((input) => input.name === 'final_output')?.required).toBe(
      false,
    );
    expect(end?.inputs[0]?.value.content?.ref_node_id).toBe(join?.id);
    expect(end?.inputs[0]?.value.content?.ref_var_name).toBe('final_output');

    expect(workflow.description).toContain('fail-closed branch');
    expect(workflow.description).toContain('second deterministic final gate');
  });

  it('marks the archived six-node assembly run as historical evidence', async () => {
    const manifest = JSON.parse(
      await readFile(join(process.cwd(), OUTPUT_DIR, 'manifest.json'), 'utf8'),
    ) as {
      projectAssemblyMode: string;
      truthBoundary: string;
    };
    expect(manifest.projectAssemblyMode).toBe(
      'fail-closed-branch-and-deterministic-final-gate',
    );
    expect(manifest.truthBoundary).toContain('blocked terminal');
    expect(manifest.truthBoundary).toContain('deterministic final gate');
    expect(manifest.truthBoundary).toContain(
      'archived project-assembly run predates this fail-closed definition',
    );
  });

  it('archives the ten-node definition platform validation and draft restoration', async () => {
    const record = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          OUTPUT_DIR,
          'stage-definition-validation-fail-closed-assembly.json',
        ),
        'utf8',
      ),
    ) as {
      workflowResourceId: string;
      definitionFile: string;
      definitionSha256: string;
      temporaryDraftSave: {
        status: number;
        nodeCount: number;
        edgeCount: number;
      };
      platformValidation: {
        status: number;
        success: boolean;
        errors: string[];
      };
      followedByRun: {
        conversationId: string;
        executionId: string;
        decision: string;
        evidenceFile: string;
      };
      publishedVersion: {
        versionName: string;
        versionId: string;
        deployed: boolean;
      };
      restoredDraft: {
        status: number;
        nodeCount: number;
        edgeCount: number;
      };
      truthBoundary: string;
    };
    expect(record.workflowResourceId).toBe(
      '4d4f2317-5485-4d89-8216-4f5cd279ddad',
    );
    expect(record.definitionFile).toBe('project-assembly-v1-fail-closed.json');
    const definition = await readFile(
      join(process.cwd(), OUTPUT_DIR, record.definitionFile),
    );
    expect(record.definitionSha256).toBe(
      createHash('sha256').update(definition).digest('hex'),
    );
    expect(record.temporaryDraftSave).toMatchObject({
      status: 200,
      nodeCount: 10,
      edgeCount: 10,
    });
    expect(record.platformValidation).toMatchObject({
      status: 200,
      success: true,
      errors: [],
    });
    expect(record.restoredDraft).toMatchObject({
      status: 200,
      nodeCount: 16,
      edgeCount: 15,
    });
    expect(record.followedByRun).toMatchObject({
      conversationId: '4c2dc5aa-2d83-41a3-b1bd-e318b839f3ca',
      executionId: 'b05c8544-0157-4410-956b-58bb4eb65511',
      decision: '__GATE_PASS__',
      evidenceFile: 'runs/project-assembly-fail-closed-run.json',
    });
    expect(record.publishedVersion).toMatchObject({
      versionName: 'v20261202-fail-closed-project-assembly',
      versionId: '1796185301756',
      deployed: false,
    });
    expect(record.truthBoundary).toContain('not a workflow run');
    expect(record.truthBoundary).toContain('submitted without deployment');
    expect(record.truthBoundary).toContain('16-node/15-edge');
  });

  it('archives the successful ten-node run without hiding the platform failure', async () => {
    const success = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          OUTPUT_DIR,
          'runs',
          'project-assembly-fail-closed-run.json',
        ),
        'utf8',
      ),
    ) as {
      schemaVersion: string;
      status: string;
      conversationId: string;
      executionId: string;
      executionApiStatus: string;
      definition: {
        file: string;
        sha256: string;
        nodeCount: number;
        edgeCount: number;
      };
      branch: {
        selectedPath: string;
        blockedBranchExecuted: boolean;
      };
      nodes: Array<{ durationMs: number }>;
      executedNodeCount: number;
      notExecutedNodes: string[];
      finalOutput: {
        stage: string;
        decision: string;
        commanderId: string;
        reviewedProjectIntegrationStampId: string;
        validatedDepartments: string[];
        topologyValidation: string;
        runtimeValidation: string;
        artifactValidation: string;
        finalArtifactHash: string;
        verificationBacklogCount: number;
        unresolvedRisksCount: number;
        executionStatus: string;
      };
      version: {
        versionName: string;
        versionId: string;
        deployed: boolean;
      };
      postRunDraftRestore: {
        nodeCount: number;
        edgeCount: number;
      };
      screenshots: Array<{ file: string; sha256: string }>;
      truthBoundary: string;
    };
    expect(success).toMatchObject({
      schemaVersion:
        'agentarts-four-department-project-assembly-fail-closed-run/v1',
      status: 'succeeded',
      conversationId: '4c2dc5aa-2d83-41a3-b1bd-e318b839f3ca',
      executionId: 'b05c8544-0157-4410-956b-58bb4eb65511',
      executionApiStatus: 'succeeded',
      executedNodeCount: 9,
      branch: {
        selectedPath: 'if',
        blockedBranchExecuted: false,
      },
    });
    expect(success.definition).toMatchObject({
      file: 'project-assembly-v1-fail-closed.json',
      nodeCount: 10,
      edgeCount: 10,
    });
    const definition = await readFile(
      join(process.cwd(), OUTPUT_DIR, success.definition.file),
    );
    expect(success.definition.sha256).toBe(
      createHash('sha256').update(definition).digest('hex'),
    );
    expect(success.nodes.map((node) => node.durationMs)).toEqual([
      2, 47, 1, 9160, 6930, 6150, 43, 39, 2,
    ]);
    expect(success.notExecutedNodes).toEqual([
      'Project Department Evidence - Blocked Result',
    ]);
    expect(success.finalOutput).toMatchObject({
      stage: 'project_assembly_final_validation',
      decision: '__GATE_PASS__',
      commanderId: 'commander',
      reviewedProjectIntegrationStampId: 'PIS-FOUR-DEPT-DEMO-1',
      validatedDepartments: [
        'beautification',
        'development',
        'quality',
        'maintenance',
      ],
      topologyValidation: 'passed',
      runtimeValidation: 'not_run',
      artifactValidation: 'not_provided',
      finalArtifactHash: 'not_provided',
      verificationBacklogCount: 20,
      unresolvedRisksCount: 12,
      executionStatus: 'not_run',
    });
    expect(success.version).toMatchObject({
      versionName: 'v20261202-fail-closed-project-assembly',
      versionId: '1796185301756',
      deployed: false,
    });
    expect(success.postRunDraftRestore).toMatchObject({
      nodeCount: 16,
      edgeCount: 15,
    });
    expect(success.truthBoundary).toContain(
      'does not prove real implementation, tests, build, migration, deployment, runtime accessibility, AgentOps trace or a final artifact hash',
    );
    for (const screenshot of success.screenshots) {
      const bytes = await readFile(
        join(process.cwd(), OUTPUT_DIR, screenshot.file),
      );
      expect(bytes.length).toBeGreaterThan(10_000);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(
        screenshot.sha256,
      );
    }

    const failure = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          OUTPUT_DIR,
          'runs',
          'project-assembly-fail-closed-platform-error-run.json',
        ),
        'utf8',
      ),
    ) as {
      status: string;
      conversationId: string;
      executionId: string;
      executionApiStatus: string;
      failureCountReportedByConversationApi: number;
      failedNode: string;
      errorMessage: string;
      businessGateDecision: unknown;
      truthBoundary: string;
    };
    expect(failure).toMatchObject({
      status: 'failed_platform_sandbox',
      conversationId: '70295ef1-79d6-483b-bb89-dd340eb81833',
      executionId: '1e018a44-37ef-42c9-886b-a772d8f658bd',
      executionApiStatus: 'running',
      failureCountReportedByConversationApi: 1,
      failedNode: 'Project_Department_Evidence_Gate',
      errorMessage: 'Access to forbidden attribute is blocked: __name__',
      businessGateDecision: null,
    });
    expect(failure.truthBoundary).toContain('not a business');
  });

  it('executes the department evidence gate deterministically', async () => {
    const workflow = await readWorkflow('project-assembly.json');
    const gate = workflow.nodes.find(
      (node) => node.name === 'Project_Department_Evidence_Gate',
    );
    const code = gate?.configs?.code ?? '';
    const departmentNames = [
      'beautification',
      'development',
      'quality',
      'maintenance',
    ];
    const departments = Object.fromEntries(
      await Promise.all(
        departmentNames.map(async (department) => [
          department,
          JSON.parse(
            await readFile(
              join(
                process.cwd(),
                OUTPUT_DIR,
                'runs',
                `${department}.json`,
              ),
              'utf8',
            ),
          ),
        ]),
      ),
    );

    const valid = runPythonCode(code, {
      query: JSON.stringify(departments),
    });
    expect(valid.gate_token).toBe('__GATE_PASS__');
    expect(valid.diagnostics).toBe('[]');
    expect(
      Object.keys(JSON.parse(valid.validated_inputs as string)),
    ).toEqual(departmentNames);

    const missing = structuredClone(departments);
    delete missing.maintenance;
    const missingResult = runPythonCode(code, {
      query: JSON.stringify(missing),
    });
    expect(missingResult.gate_token).toBe('__GATE_INVALID__');
    expect(missingResult.diagnostics).toContain('missing:maintenance');

    const duplicateStamps = structuredClone(departments);
    duplicateStamps.beautification.input_plan_stamp_ids = [
      'PS-UI-DEMO-1',
      'PS-UI-DEMO-1',
      'PS-VISUAL-DEMO-1',
    ];
    const duplicateResult = runPythonCode(code, {
      query: JSON.stringify(duplicateStamps),
    });
    expect(duplicateResult.gate_token).toBe('__GATE_INVALID__');
    expect(duplicateResult.diagnostics).toContain(
      'beautification:wrong_plan_stamps',
    );

    const wrongReviewer = structuredClone(departments);
    wrongReviewer.quality.reviewer_id = 'quality.test';
    const reviewerResult = runPythonCode(code, {
      query: JSON.stringify(wrongReviewer),
    });
    expect(reviewerResult.gate_token).toBe('__GATE_INVALID__');
    expect(reviewerResult.diagnostics).toContain(
      'quality:wrong_reviewer',
    );

    const arrayInput = runPythonCode(code, { query: [] });
    expect(arrayInput.gate_token).toBe('__GATE_INVALID__');
    expect(arrayInput.diagnostics).toContain('invalid_query');
  });

  it('rejects a false Commander PASS at the final deterministic gate', async () => {
    const workflow = await readWorkflow('project-assembly.json');
    const finalGate = workflow.nodes.find(
      (node) => node.name === 'Project Final Deterministic Gate',
    );
    const code = finalGate?.configs?.code ?? '';
    const commander = JSON.parse(
      await readFile(
        join(process.cwd(), OUTPUT_DIR, 'runs', 'project-assembly.json'),
        'utf8',
      ),
    );
    const projectReview = {
      stage: 'project_assembly_final_validation',
      decision: '__GATE_PASS__',
      reviewer_id: 'review.project.integration',
      project_integration_stamp_id: 'PIS-FOUR-DEPT-DEMO-1',
      input_project_artifact_stamp_id: 'PI-FOUR-DEPT-DEMO-1',
      department_inputs: {},
      criteria_all_passed: true,
      reasons: [],
      verification_backlog: [],
      unresolved_risks: [],
      execution_status: 'not_run',
    };

    const valid = runPythonCode(code, {
      commander_output: JSON.stringify(commander),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(valid.decision).toBe('__GATE_PASS__');
    const validOutput = JSON.parse(valid.final_output as string);
    expect(validOutput.artifact_validation).toBe('not_provided');
    expect(validOutput.runtime_validation).toBe('not_run');

    const realValidation = structuredClone(commander);
    realValidation.runtime_validation = 'passed';
    realValidation.artifact_validation = 'passed';
    realValidation.final_artifact_hash = `sha256:${'a'.repeat(64)}`;
    realValidation.execution_status = 'executed';
    const realValidationResult = runPythonCode(code, {
      commander_output: JSON.stringify(realValidation),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(realValidationResult.decision).toBe('__GATE_PASS__');
    expect(JSON.parse(realValidationResult.final_output as string)).toMatchObject({
      runtime_validation: 'passed',
      artifact_validation: 'passed',
      final_artifact_hash: `sha256:${'a'.repeat(64)}`,
      execution_status: 'executed',
    });

    const acceptance = {
      runtime_validation: 'passed',
      artifact_validation: 'passed',
      final_artifact_hash: `sha256:${'c'.repeat(64)}`,
      execution_status: 'executed',
    };
    const acceptanceResult = runPythonCode(code, {
      commander_output: JSON.stringify(commander),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
      artifact_acceptance: JSON.stringify({
        beautification: {},
        development: {},
        quality: {},
        maintenance: {},
        artifact_acceptance: acceptance,
      }),
    });
    expect(acceptanceResult.decision).toBe('__GATE_PASS__');
    expect(JSON.parse(acceptanceResult.final_output as string)).toMatchObject({
      ...acceptance,
      validation_source: 'artifact_acceptance',
    });

    const objectBacklogCommander = structuredClone(commander);
    objectBacklogCommander.verification_backlog = { total_items: 20 };
    objectBacklogCommander.unresolved_risks = { total_risks: 12 };
    const objectBacklogResult = runPythonCode(code, {
      commander_output: JSON.stringify(objectBacklogCommander),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
      artifact_acceptance: JSON.stringify(acceptance),
    });
    expect(objectBacklogResult.decision).toBe('__GATE_PASS__');
    expect(JSON.parse(objectBacklogResult.final_output as string)).toMatchObject({
      runtime_validation: 'passed',
      artifact_validation: 'passed',
      final_artifact_hash: acceptance.final_artifact_hash,
      execution_status: 'executed',
      validation_source: 'artifact_acceptance',
    });

    const invalidAcceptanceResult = runPythonCode(code, {
      commander_output: JSON.stringify(commander),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
      artifact_acceptance: JSON.stringify({
        runtime_validation: 'bogus',
        artifact_validation: 'passed',
        final_artifact_hash: `sha256:${'d'.repeat(64)}`,
        execution_status: 'executed',
      }),
    });
    expect(invalidAcceptanceResult.decision).toBe('__GATE_BLOCKED__');
    expect(invalidAcceptanceResult.diagnostics).toContain(
      'invalid_acceptance_runtime_validation',
    );

    const falseCommander = structuredClone(commander);
    falseCommander.decision = '__GATE_BLOCKED__';
    const falseResult = runPythonCode(code, {
      commander_output: JSON.stringify(falseCommander),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(falseResult.decision).toBe('__GATE_BLOCKED__');
    expect(falseResult.diagnostics).toContain('commander_not_pass');

    const wrongReview = structuredClone(projectReview);
    wrongReview.input_project_artifact_stamp_id = 'PI-FORGED';
    const wrongReviewResult = runPythonCode(code, {
      commander_output: JSON.stringify(commander),
      project_review_output: JSON.stringify(wrongReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(wrongReviewResult.decision).toBe('__GATE_BLOCKED__');
    expect(wrongReviewResult.diagnostics).toContain(
      'wrong_project_artifact_stamp',
    );

    const falseRuntime = structuredClone(commander);
    falseRuntime.runtime_validation = 'passed';
    const falseRuntimeResult = runPythonCode(code, {
      commander_output: JSON.stringify(falseRuntime),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(falseRuntimeResult.decision).toBe('__GATE_BLOCKED__');
    expect(falseRuntimeResult.diagnostics).toContain(
      'runtime_passed_without_execution',
    );

    const artifactWithoutHash = structuredClone(commander);
    artifactWithoutHash.artifact_validation = 'passed';
    const artifactWithoutHashResult = runPythonCode(code, {
      commander_output: JSON.stringify(artifactWithoutHash),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(artifactWithoutHashResult.decision).toBe('__GATE_BLOCKED__');
    expect(artifactWithoutHashResult.diagnostics).toContain(
      'artifact_validation_without_hash',
    );

    const hashWithoutValidation = structuredClone(commander);
    hashWithoutValidation.final_artifact_hash = `sha256:${'b'.repeat(64)}`;
    const hashWithoutValidationResult = runPythonCode(code, {
      commander_output: JSON.stringify(hashWithoutValidation),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(hashWithoutValidationResult.decision).toBe('__GATE_BLOCKED__');
    expect(hashWithoutValidationResult.diagnostics).toContain(
      'artifact_hash_without_validation',
    );

    const malformedHash = structuredClone(realValidation);
    malformedHash.final_artifact_hash = 'sha256:not-a-hash';
    const malformedHashResult = runPythonCode(code, {
      commander_output: JSON.stringify(malformedHash),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(malformedHashResult.decision).toBe('__GATE_BLOCKED__');
    expect(malformedHashResult.diagnostics).toContain(
      'invalid_final_artifact_hash',
    );

    const executedWithoutRuntime = structuredClone(commander);
    executedWithoutRuntime.execution_status = 'executed';
    const executedWithoutRuntimeResult = runPythonCode(code, {
      commander_output: JSON.stringify(executedWithoutRuntime),
      project_review_output: JSON.stringify(projectReview),
      department_gate_token: '__GATE_PASS__',
    });
    expect(executedWithoutRuntimeResult.decision).toBe('__GATE_BLOCKED__');
    expect(executedWithoutRuntimeResult.diagnostics).toContain(
      'execution_without_runtime_validation',
    );

    const blockedNode = workflow.nodes.find(
      (node) => node.name === 'Project Department Evidence - Blocked Result',
    );
    const joinNode = workflow.nodes.find(
      (node) => node.name === 'Project Assembly Result Join',
    );
    const blockedResult = runPythonCode(blockedNode?.configs?.code ?? '', {
      gate_token: '__GATE_INVALID__',
      diagnostics: '["missing:maintenance"]',
    });
    expect(blockedResult.gate_token).toBe('__GATE_INVALID__');
    expect(JSON.parse(blockedResult.final_output as string).decision).toBe(
      '__GATE_BLOCKED__',
    );

    const blockedJoin = runPythonCode(joinNode?.configs?.code ?? '', {
      blocked_output: blockedResult.final_output,
    });
    expect(blockedJoin.decision).toBe('__GATE_BLOCKED__');

    const passJoin = runPythonCode(joinNode?.configs?.code ?? '', {
      final_output: valid.final_output,
    });
    expect(passJoin.decision).toBe('__GATE_PASS__');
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
      restoredDraft: {
        file: string;
        saveStatus: number;
        nodeCount: number;
      };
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

  it('archives the published custom model and refreshed platform validation', async () => {
    const modelRecord = JSON.parse(
      await readFile(
        join(process.cwd(), OUTPUT_DIR, 'custom-model-development-config-validation.json'),
        'utf8',
      ),
    ) as {
      provider: { providerId: string; authConfigStatus: string };
      model: {
        modelServiceId: string;
        modelName: string;
        modelType: string;
        publishStatus: string;
      };
      candidateModels: Array<{
        modelName: string;
        status: string;
        selectedForWorkflow: boolean;
      }>;
      directUpstreamTest: {
        request: { httpStatus: number };
        response: { finalContent: string; usage: { totalTokens: number } };
      };
      agentArtsModelDebugTest: { observedFinalContent: string };
      truthBoundary: string;
    };
    expect(modelRecord.provider).toMatchObject({
      providerId: 'c10f8362-93a7-4606-b95a-cbd3242ff423',
      authConfigStatus: 'available',
    });
    expect(modelRecord.model).toMatchObject({
      modelServiceId: 'bce90276-6fb5-43f7-ab7c-4571c654d093',
      modelName: 'glm-5.3-flash',
      modelType: 'LLM',
      publishStatus: 'online',
    });
    expect(modelRecord.candidateModels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          modelName: 'glm-5.3-flash',
          status: 'available',
          selectedForWorkflow: true,
        }),
        expect.objectContaining({
          modelName: 'claude-haiku-5-5',
          status: 'incompatible',
          selectedForWorkflow: false,
        }),
      ]),
    );
    expect(modelRecord.directUpstreamTest.request.httpStatus).toBe(200);
    expect(modelRecord.directUpstreamTest.response.finalContent).toBe('OK');
    expect(modelRecord.directUpstreamTest.response.usage.totalTokens).toBeGreaterThan(0);
    expect(modelRecord.agentArtsModelDebugTest.observedFinalContent).toBe('OK');
    expect(modelRecord.truthBoundary).toContain('does not prove');

    const validation = JSON.parse(
      await readFile(
        join(process.cwd(), OUTPUT_DIR, 'stage-definition-validation-custom-model.json'),
        'utf8',
      ),
    ) as {
      model: { modelServiceId: string; model_name: string; publishStatus: string };
      stages: Array<{
        file: string;
        saveStatus: number;
        nodeCount: number;
        validateStatus: number;
        success: boolean;
        errors: string[];
      }>;
      restoredDraft: {
        file: string;
        saveStatus: number;
        nodeCount: number;
        edgeCount: number;
      };
      truthBoundary: string;
    };
    expect(validation.model).toMatchObject({
      modelServiceId: 'bce90276-6fb5-43f7-ab7c-4571c654d093',
      model_name: 'glm-5.3-flash',
      publishStatus: 'online',
    });
    expect(validation.stages.map((stage) => stage.file)).toEqual([
      'department-beautification.json',
      'department-development.json',
      'department-quality.json',
      'department-maintenance.json',
      'project-assembly.json',
    ]);
    expect(
      validation.stages.every(
        (stage) =>
          stage.saveStatus === 200 &&
          stage.validateStatus === 200 &&
          stage.success &&
          stage.errors.length === 0,
      ),
    ).toBe(true);
    expect(validation.restoredDraft).toEqual({
      file: 'department-beautification.json',
      saveStatus: 200,
      nodeCount: 16,
      edgeCount: 17,
    });
    expect(validation.truthBoundary).toContain('does not prove');
  });

  it('archives four passing department reviews and the project assembly result', async () => {
    const expected = [
      ['beautification', 'IS-BEAUTIFICATION-DEMO-1'],
      ['development', 'IS-DEVELOPMENT-DEMO-1'],
      ['quality', 'IS-QUALITY-DEMO-1'],
      ['maintenance', 'IS-MAINTENANCE-DEMO-1'],
    ] as const;

    for (const [department, stamp] of expected) {
      const review = JSON.parse(
        await readFile(
          join(process.cwd(), OUTPUT_DIR, 'runs', `${department}.json`),
          'utf8',
        ),
      ) as {
        stage: string;
        department_id: string;
        decision: string;
        reviewer_id: string;
        integration_stamp_id: string;
        input_plan_stamp_ids: string[];
        input_artifact_stamp_ids: string[];
        criteria_all_passed: boolean;
        execution_status: string;
      };
      expect(review).toMatchObject({
        stage: 'department_integration_review',
        department_id: department,
        decision: '__GATE_PASS__',
        reviewer_id: `review.${department}.integration`,
        integration_stamp_id: stamp,
        criteria_all_passed: true,
        execution_status: 'not_run',
      });
      expect(review.input_plan_stamp_ids).toHaveLength(3);
      expect(review.input_artifact_stamp_ids).toHaveLength(3);
    }

    const assembly = JSON.parse(
      await readFile(join(process.cwd(), OUTPUT_DIR, 'runs', 'project-assembly.json'), 'utf8'),
    ) as {
      stage: string;
      decision: string;
      validated_departments: string[];
      runtime_validation: string;
      final_artifact_hash: string;
      execution_status: string;
    };
    expect(assembly).toMatchObject({
      stage: 'commander_final_validation',
      decision: '__GATE_PASS__',
      validated_departments: [
        'beautification',
        'development',
        'quality',
        'maintenance',
      ],
      runtime_validation: 'not_run',
      final_artifact_hash: 'not_provided',
      execution_status: 'not_run',
    });
  });

  it('validates serial DeepSeek definitions for all five stages', async () => {
    const validation = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          OUTPUT_DIR,
          'stage-definition-validation-deepseek-serial.json',
        ),
        'utf8',
      ),
    ) as {
      executionMode: string;
      model: {
        modelServiceId: string;
        model_name: string;
        model_type: string;
        model_deployment_id: string;
        interfaceProtocol: string;
      };
      stages: Array<{
        saveStatus: number;
        edgeCount: number;
        validateStatus: number;
        success: boolean;
        errors: string[];
      }>;
    };
    expect(validation.executionMode).toBe('department-team-serial');
    expect(validation.model).toEqual({
      modelServiceId: '82b924a6-0236-4053-8a5a-3a15d365af6d',
      model_name: 'deepseek-v4.1-flash',
      model_type: 'LLM',
      model_deployment_id: '82b924a6-0236-4053-8a5a-3a15d365af6d',
      interfaceProtocol: 'openai',
    });
    expect(
      validation.stages.every(
        (stage) =>
          stage.saveStatus === 200 &&
          stage.validateStatus === 200 &&
          stage.success &&
          stage.errors.length === 0,
      ),
    ).toBe(true);
    expect(validation.stages.slice(0, 4).every((stage) => stage.edgeCount === 15)).toBe(
      true,
    );
  });
});
