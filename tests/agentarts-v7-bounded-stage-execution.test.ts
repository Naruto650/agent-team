import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MANIFEST = 'docs/competition/evidence/bounded-stage-execution/manifest.json';
const DESIGN = 'docs/competition/bounded-stage-execution.md';

interface Stage {
  order: number;
  id: string;
  scope: string;
  producerLevel: string;
  producer: string;
  review: string;
  requiredOutputs: string[];
  requiredStampType: string;
  failureOwner: string;
  maxWallClockSeconds: number;
  retryBudget: number;
  status: string;
}

interface BoundedStageManifest {
  schemaVersion: string;
  status: string;
  problem: string;
  hierarchy: {
    levels: string[];
    businessDepartments: string[];
    sharedCapabilities: string[];
    commanderOnlyUserFacing: boolean;
    sameLevelCommunicationAllowed: boolean;
    sameLevelApprovalAllowed: boolean;
  };
  runtime: {
    platformStreamLimitSeconds: number;
    safeStageTargetSeconds: number;
    safetyMarginSeconds: number;
    advancement: string;
    platformRunPerStage: boolean;
    singleMonolithicDepartmentRunRequired: boolean;
  };
  gateTokens: string[];
  separationOfDuties: Record<string, boolean>;
  stages: Stage[];
  stageEnvelopeRequiredFields: string[];
  failureSemantics: Record<string, unknown>;
  evidence: {
    routeProbe: { status: string; durationSeconds: number; runRecord: string; doesNotProve: string };
    fullDepartmentTimeouts: {
      fast: { status: string; versionId: string };
      nativeParallel: { status: string; versionId: string; evidence: string };
    };
    importBoundary: { status: string; workflow: string; observed: string };
    pilotRun: string;
    projectStageRun: string;
    beautificationThreeTeamRun: string;
  };
  platformPilotRun: {
    workflow: { name: string; resourceId: string; versionName: string; type: string; deploymentState: string };
    run: { startedAt: string; endedAt: string; durationSeconds: number; uiDuration: string; platformStatus: string; runMode: string };
    nodes: Array<{ order: number; nodeId: string; role: string; latency: string; status: string }>;
    finalOutput: { stage: string; decision: string; reviewer_id: string; integration_stamp_id: string; criteria_all_passed: boolean; execution_status: string };
    evidence: Record<string, string>;
    demonstratedStageFamilies: string[];
    notDemonstratedStageFamilies: string[];
    truthBoundary: string;
  };
  platformProjectStageRun: {
    workflow: {
      name: string;
      resourceId: string;
      versionName: string;
      versionId: string;
      publishedAt: string;
      type: string;
      publishStatus: string;
      deploymentState: string;
    };
    run: {
      startedAt: string;
      endedAt: string;
      durationSeconds: number;
      uiDuration: string;
      platformStatus: string;
      runMode: string;
    };
    topology: {
      nodeCount: number;
      edgeCount: number;
      llmRoleNodeCount: number;
      sequence: string[];
    };
    nodes: Array<{
      order: number;
      nodeId: string;
      displayName: string;
      role: string;
      latency: string;
      status: string;
    }>;
    finalOutput: {
      stage: string;
      commander_id: string;
      decision: string;
      reviewed_project_integration_stamp_id: string;
      final_artifact_hash_demo: string;
      unresolved_risks: string[];
      execution_status: string;
    };
    pilotScope: {
      departmentCount: number;
      teamCount: number;
      teamScope: string;
      isCompleteFourDepartmentProject: boolean;
      usesDirectAgentStudioAssetCalls: boolean;
    };
    evidence: {
      runRecord: string;
      successScreenshot: string;
      successScreenshotSha256: string;
      callChainScreenshot: string;
      callChainScreenshotSha256: string;
      versionSubmittedScreenshot: string;
      versionSubmittedScreenshotSha256: string;
    };
    demonstratedStageFamilies: string[];
    notDemonstratedStageFamilies: string[];
    truthBoundary: string;
  };
  platformBeautificationThreeTeamRun: {
    workflow: {
      name: string;
      resourceId: string;
      versionName: string;
      versionId: string;
      publishedAt: string;
      publishStatus: string;
      deploymentState: string;
    };
    run: {
      startedAt: string;
      endedAt: string;
      durationSeconds: number;
      uiDuration: string;
      platformStatus: string;
      runMode: string;
    };
    topology: {
      nodeCount: number;
      edgeCount: number;
      llmRoleNodeCount: number;
      teamCount: number;
      integrationInputs: string[];
    };
    finalOutput: {
      stage: string;
      decision: string;
      reviewed_project_integration_stamp_id: string;
      topology_validation: string;
      runtime_validation: string;
      final_artifact_hash: string;
      execution_status: string;
    };
    pilotScope: {
      departmentCount: number;
      teamCount: number;
      teamScope: string[];
      isCompleteFourDepartmentProject: boolean;
      usesDirectAgentStudioAssetCalls: boolean;
    };
    evidence: Record<string, string>;
    truthBoundary: string;
  };
  verifiedFacts: string[];
  notProven: string[];
  implementation: {
    envelopeSchema: string;
    localGate: string;
    coreTests: string;
    manifestTests: string;
    verificationScope: string;
  };
  truthBoundary: string;
}

async function manifest(): Promise<BoundedStageManifest> {
  return JSON.parse(await readFile(join(process.cwd(), MANIFEST), 'utf8'));
}

async function sha256(relativePath: string): Promise<string> {
  const content = await readFile(join(process.cwd(), relativePath));
  return createHash('sha256').update(content).digest('hex').toUpperCase();
}

describe('AgentArts bounded stage execution contract', () => {
  it('preserves the three-level organization and shared review/integration capabilities', async () => {
    const data = await manifest();
    expect(data.hierarchy.levels).toEqual(['commander', 'department', 'team']);
    expect(data.hierarchy.businessDepartments).toEqual([
      'beautification',
      'development',
      'quality',
      'maintenance',
    ]);
    expect(data.hierarchy.sharedCapabilities).toEqual(['review', 'integration']);
    expect(data.hierarchy.commanderOnlyUserFacing).toBe(true);
    expect(data.hierarchy.sameLevelCommunicationAllowed).toBe(true);
    expect(data.hierarchy.sameLevelApprovalAllowed).toBe(false);
  });

  it('keeps every stage below the AgentArts streaming limit with a safety margin', async () => {
    const data = await manifest();
    expect(data.runtime.platformStreamLimitSeconds).toBe(900);
    expect(data.runtime.safeStageTargetSeconds).toBe(720);
    expect(data.runtime.safetyMarginSeconds).toBe(180);
    expect(data.runtime.safeStageTargetSeconds + data.runtime.safetyMarginSeconds).toBe(
      data.runtime.platformStreamLimitSeconds,
    );
    expect(data.runtime.advancement).toBe('persisted_stage_token_chain');
    expect(data.runtime.platformRunPerStage).toBe(true);
    expect(data.runtime.singleMonolithicDepartmentRunRequired).toBe(false);
    for (const stage of data.stages) {
      expect(stage.maxWallClockSeconds).toBe(data.runtime.safeStageTargetSeconds);
      expect(stage.maxWallClockSeconds).toBeLessThan(data.runtime.platformStreamLimitSeconds);
    }
  });

  it('defines the fixed staged sequence and separates production from review', async () => {
    const data = await manifest();
    expect(data.stages.map((stage) => stage.order)).toEqual([1, 2, 3, 4]);
    expect(data.stages.map((stage) => stage.id)).toEqual([
      'team_plan_review',
      'team_execute_artifact_review',
      'department_integration_review',
      'project_assembly_final_validation',
    ]);
    expect(data.stages[0]?.requiredStampType).toBe('PlanStamp');
    expect(data.stages[1]?.requiredStampType).toBe('ArtifactStamp');
    expect(data.stages[2]?.requiredStampType).toBe('IntegrationStamp');
    expect(data.stages[3]?.requiredStampType).toBe('IntegrationStamp');
    for (const stage of data.stages) {
      expect(stage.review.toLowerCase()).toContain('independent');
      expect(/agent|operator/.test(stage.failureOwner)).toBe(true);
      expect(stage.retryBudget).toBe(1);
      expect(stage.status).toBe('representative_single_department_three_team_pilot_verified_not_full_scope');
    }
    expect(data.stages[2]?.failureOwner).toBe('department_integration_operator');
    expect(data.stages[3]?.failureOwner).toBe('project_integration_operator');
  });

  it('locks machine gate tokens, stamp separation and bounded failure semantics', async () => {
    const data = await manifest();
    expect(data.gateTokens).toEqual([
      '__GATE_PASS__',
      '__GATE_RETRY__',
      '__GATE_BLOCKED__',
      '__GATE_INVALID__',
    ]);
    expect(data.separationOfDuties).toMatchObject({
      reviewerCannotEqualProducer: true,
      integrationCannotApproveOwnOutput: true,
      commanderCannotSubstituteReviewStamp: true,
      reviewStampRequiresMachineToken: true,
    });
    expect(data.failureSemantics.reviewFailure).toBe('return_to_original_responsible_agent');
    expect(data.failureSemantics.budgetExhausted).toBe('blocked_then_commander_review');
    expect(data.failureSemantics.platformTimeout).toContain('not_pass');
    expect(data.failureSemantics.platformTimeout).toContain('not_blocked');
    expect(data.failureSemantics.invalidEvidence).toContain('fail_closed');
  });

  it('requires a durable stage envelope and all evidence fields', async () => {
    const data = await manifest();
    for (const field of [
      'predecessorStageToken',
      'inputHashes',
      'gateReceiptId',
      'observedWallClockSeconds',
      'platformRunRef',
      'agentOpsTraceId',
      'nextStageToken',
    ]) {
      expect(data.stageEnvelopeRequiredFields).toContain(field);
    }
    expect(data.stageEnvelopeRequiredFields.indexOf('predecessorStageToken')).toBeLessThan(
      data.stageEnvelopeRequiredFields.indexOf('nextStageToken'),
    );
  });

  it('records the real route-success and full-department timeout boundaries', async () => {
    const data = await manifest();
    expect(data.evidence.routeProbe.status).toBe('success');
    expect(data.evidence.routeProbe.durationSeconds).toBe(46.59);
    expect(data.evidence.routeProbe.doesNotProve).toContain('per-team review');
    expect(data.evidence.fullDepartmentTimeouts.fast.status).toBe(
      'timed_out_at_15_minute_stream_limit',
    );
    expect(data.evidence.fullDepartmentTimeouts.fast.versionId).toBe('1795640870767');
    expect(data.evidence.fullDepartmentTimeouts.nativeParallel.status).toBe(
      'timed_out_at_15_minute_stream_limit',
    );
    expect(data.evidence.fullDepartmentTimeouts.nativeParallel.versionId).toBe('1795622342950');
    expect(data.evidence.importBoundary.status).toBe('blocked_by_platform_internal_error');
    expect(data.evidence.importBoundary.workflow).toBe('AgentTeam-V7-Team-Native');
    expect(data.evidence.importBoundary.observed).toContain('服务内部错误');
    await expect(stat(join(process.cwd(), data.evidence.routeProbe.runRecord))).resolves.toBeDefined();
    expect(await sha256(data.evidence.routeProbe.runRecord)).toMatch(/^[0-9A-F]{64}$/);
    await expect(
      stat(join(process.cwd(), data.evidence.fullDepartmentTimeouts.nativeParallel.evidence)),
    ).resolves.toBeDefined();
  });

  it('records the successful six-node bounded pilot without overstating it', async () => {
    const data = await manifest();
    const pilot = data.platformPilotRun;
    expect(pilot.workflow.name).toBe('AgentTeam-V7-Bounded-Stage-Pilot-Native');
    expect(pilot.workflow.resourceId).toBe('4d4f2317-5485-4d89-8216-4f5cd279ddad');
    expect(pilot.workflow.versionName).toBe('v20261128232207');
    expect(pilot.workflow.deploymentState).toBe('not_deployed');
    expect(pilot.run.platformStatus).toBe('成功');
    expect(pilot.run.runMode).toBe('console_test_run');
    expect(pilot.run.startedAt).toBe('2026-11-28T23:16:18+08:00');
    expect(pilot.run.endedAt).toBe('2026-11-28T23:20:23+08:00');
    expect(pilot.run.durationSeconds).toBe(245);
    expect(pilot.run.uiDuration).toBe('4.08min');
    expect(pilot.nodes).toHaveLength(7);
    expect(pilot.nodes.every((node) => node.status === 'success')).toBe(true);
    expect(pilot.nodes.map((node) => node.role)).toEqual([
      'team_plan',
      'independent_plan_review',
      'team_execute',
      'independent_artifact_review',
      'department_integration',
      'independent_integration_review',
      'end',
    ]);
    expect(pilot.nodes[0]?.latency).toBe('26.88s');
    expect(pilot.nodes[5]?.latency).toBe('23.80s');
    expect(pilot.finalOutput.decision).toBe('__GATE_PASS__');
    expect(pilot.finalOutput.integration_stamp_id).toBe('IS-DEMO-1');
    expect(pilot.finalOutput.criteria_all_passed).toBe(true);
    expect(pilot.finalOutput.execution_status).toBe('not_run');
    expect(pilot.demonstratedStageFamilies).toEqual([
      'team_plan_review',
      'team_execute_artifact_review',
      'department_integration_review',
    ]);
    expect(pilot.notDemonstratedStageFamilies).toEqual(['project_assembly_final_validation']);
    expect(pilot.truthBoundary).toContain('real AgentArts console test run');
    expect(pilot.truthBoundary).toContain('does not prove production deployment');
    expect(pilot.truthBoundary).toContain('direct invocation of the twelve AgentStudio assets');
    const runRecord = JSON.parse(
      await readFile(join(process.cwd(), data.evidence.pilotRun), 'utf8'),
    );
    expect(runRecord.workflow.versionName).toBe(pilot.workflow.versionName);
    expect(runRecord.run.durationSeconds).toBe(pilot.run.durationSeconds);
    expect(runRecord.finalOutput).toEqual(pilot.finalOutput);
    const evidencePairs = [
      ['resultScreenshot', 'resultScreenshotSha256'],
      ['successScreenshot', 'successScreenshotSha256'],
      ['callChainScreenshot', 'callChainScreenshotSha256'],
      ['versionSubmittedScreenshot', 'versionSubmittedScreenshotSha256'],
    ] as const;
    for (const [pathKey, hashKey] of evidencePairs) {
      const evidencePath = pilot.evidence[pathKey]!;
      await expect(stat(join(process.cwd(), evidencePath))).resolves.toBeDefined();
      expect(`sha256:${await sha256(evidencePath)}`).toBe(pilot.evidence[hashKey]);
    }
  });
  it('records the successful eleven-node single-team project-stage pilot without overstating scope', async () => {
    const data = await manifest();
    const projectStageRun = data.platformProjectStageRun;
    expect(projectStageRun.workflow.name).toBe('AgentTeam-V7-Bounded-Stage-Pilot-Native');
    expect(projectStageRun.workflow.resourceId).toBe(
      '4d4f2317-5485-4d89-8216-4f5cd279ddad',
    );
    expect(projectStageRun.workflow.versionName).toBe(
      'v20261201-bounded-stage4-project-stage',
    );
    expect(projectStageRun.workflow.versionId).toBe('1796056477000');
    expect(projectStageRun.workflow.publishedAt).toBe('2026-12-01T00:34:37+08:00');
    expect(projectStageRun.workflow.publishStatus).toBe('published');
    expect(projectStageRun.workflow.deploymentState).toBe('not_deployed');
    expect(projectStageRun.run.platformStatus).toBe('成功');
    expect(projectStageRun.run.runMode).toBe('console_test_run');
    expect(projectStageRun.run.startedAt).toBe('2026-12-01T00:23:59+08:00');
    expect(projectStageRun.run.endedAt).toBe('2026-12-01T00:31:17+08:00');
    expect(projectStageRun.run.durationSeconds).toBe(438);
    expect(projectStageRun.run.uiDuration).toBe('7.31min');
    expect(projectStageRun.run.durationSeconds).toBeLessThan(
      data.runtime.platformStreamLimitSeconds,
    );
    expect(projectStageRun.topology).toMatchObject({
      nodeCount: 11,
      edgeCount: 10,
      llmRoleNodeCount: 9,
    });
    expect(projectStageRun.nodes).toHaveLength(11);
    expect(projectStageRun.nodes.every((node) => node.status === 'success')).toBe(true);
    expect(projectStageRun.nodes.map((node) => node.role)).toEqual([
      'start',
      'team_plan',
      'independent_plan_review',
      'team_execute',
      'independent_artifact_review',
      'department_integration',
      'independent_department_integration_review',
      'project_integration',
      'independent_project_integration_review',
      'commander_final_validation',
      'end',
    ]);
    expect(projectStageRun.finalOutput).toEqual({
      stage: 'commander_final_validation',
      commander_id: 'commander',
      decision: '__GATE_PASS__',
      reviewed_project_integration_stamp_id: 'PIS-DEMO-1',
      final_artifact_hash_demo: '0x9f3a7c2e1b8d4f6a',
      unresolved_risks: ['declared_with_mitigation_plan'],
      execution_status: 'not_run',
    });
    expect(projectStageRun.demonstratedStageFamilies).toEqual([
      'team_plan_review',
      'team_execute_artifact_review',
      'department_integration_review',
      'project_assembly_final_validation',
    ]);
    expect(projectStageRun.notDemonstratedStageFamilies).toEqual([]);
    expect(projectStageRun.pilotScope).toEqual({
      departmentCount: 1,
      teamCount: 1,
      teamScope: 'beautification.ui',
      isCompleteFourDepartmentProject: false,
      usesDirectAgentStudioAssetCalls: false,
    });
    expect(projectStageRun.truthBoundary).toContain('real AgentArts console test run');
    expect(projectStageRun.truthBoundary).toContain('does not prove a complete four-department delivery');
    expect(projectStageRun.truthBoundary).toContain('execution_status=not_run');

    const runRecord = JSON.parse(
      await readFile(join(process.cwd(), data.evidence.projectStageRun), 'utf8'),
    );
    expect(runRecord.workflow.versionName).toBe(projectStageRun.workflow.versionName);
    expect(runRecord.run.durationSeconds).toBe(projectStageRun.run.durationSeconds);
    expect(runRecord.finalOutput).toEqual(projectStageRun.finalOutput);
    expect(runRecord.nodes).toEqual(projectStageRun.nodes);

    const evidencePairs = [
      ['successScreenshot', 'successScreenshotSha256'],
      ['callChainScreenshot', 'callChainScreenshotSha256'],
      ['versionSubmittedScreenshot', 'versionSubmittedScreenshotSha256'],
    ] as const;
    for (const [pathKey, hashKey] of evidencePairs) {
      const evidencePath = projectStageRun.evidence[pathKey];
      await expect(stat(join(process.cwd(), evidencePath))).resolves.toBeDefined();
      expect(`sha256:${await sha256(evidencePath)}`).toBe(
        projectStageRun.evidence[hashKey],
      );
    }
  });
  it('keeps the platform pilot separate from production and remaining stage acceptance', async () => {
    const data = await manifest();
    expect(data.status).toBe(
      'four_stage_single_department_three_team_pilot_success_platform_verified_no_trace',
    );
    expect(data.truthBoundary).toContain('do not prove');
    expect(data.notProven).toContain('a complete four-department bounded-stage project has run on AgentArts');
    expect(data.notProven).toContain('per-team reviews have run through the twelve AgentStudio assets');
    expect(data.notProven).toContain('AgentOps trace exists');
    expect(data.notProven).toContain('the delivery workflow executed real tests');
    expect(data.notProven).not.toContain(
      'the fourth project-assembly/final-validation stage has run on AgentArts',
    );
    for (const stage of data.stages) {
      expect(stage.status).toBe('representative_single_department_three_team_pilot_verified_not_full_scope');
    }
  });

  it('verifies the three-team AgentArts pilot and preserves its evidence boundary', async () => {
    const data = await manifest();
    const pilot = data.platformBeautificationThreeTeamRun;
    expect(pilot.workflow.versionName).toBe('v20261201-beautification-three-team-stage');
    expect(pilot.workflow.versionId).toBe('1796096405589');
    expect(pilot.workflow.deploymentState).toBe('not_deployed');
    expect(pilot.run).toMatchObject({
      startedAt: '2026-12-01T11:33:23+08:00',
      endedAt: '2026-12-01T11:37:39+08:00',
      durationSeconds: 256,
      uiDuration: '4.26min',
      platformStatus: '成功',
      runMode: 'console_test_run',
    });
    expect(pilot.topology).toEqual({
      nodeCount: 19,
      edgeCount: 20,
      llmRoleNodeCount: 17,
      teamCount: 3,
      integrationInputs: [
        'UI_ArtifactReview',
        'UX_ArtifactReview',
        'Visual_ArtifactReview',
      ],
    });
    expect(pilot.finalOutput).toMatchObject({
      stage: 'commander_final_validation',
      decision: '__GATE_PASS__',
      reviewed_project_integration_stamp_id: 'PIS-DEMO-1',
      topology_validation: 'passed',
      runtime_validation: 'not_run',
      final_artifact_hash: 'not_provided',
      execution_status: 'not_run',
    });
    expect(pilot.pilotScope).toEqual({
      departmentCount: 1,
      teamCount: 3,
      teamScope: ['beautification.ui', 'beautification.ux', 'beautification.visual'],
      isCompleteFourDepartmentProject: false,
      usesDirectAgentStudioAssetCalls: false,
    });
    expect(pilot.truthBoundary).toContain('does not prove a complete four-department delivery');
    expect(pilot.truthBoundary).toContain('runtime_validation=not_run');

    const workflow = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          'docs/competition/evidence/bounded-stage-execution/beautification-three-team-workflow-details.json',
        ),
        'utf8',
      ),
    ) as {
      nodes: Array<{ id: string; name: string; type: string }>;
      edges: Array<{ source: string; target: string }>;
    };
    const nodeByName = new Map(workflow.nodes.map((node) => [node.name, node]));
    expect(workflow.nodes).toHaveLength(19);
    expect(workflow.edges).toHaveLength(20);
    expect(workflow.nodes.filter((node) => node.type === 'LLM')).toHaveLength(17);
    for (const team of ['UI', 'UX', 'Visual']) {
      const lane = ['Plan', 'PlanReview', 'Execute', 'ArtifactReview'].map(
        (suffix) => nodeByName.get(`${team}_${suffix}`)?.id,
      );
      expect(lane.every(Boolean)).toBe(true);
      for (let index = 0; index < lane.length - 1; index += 1) {
        expect(workflow.edges).toContainEqual({
          source: lane[index],
          target: lane[index + 1],
          exception_branch: false,
        });
      }
      expect(workflow.edges).toContainEqual({
        source: lane[3],
        target: nodeByName.get('Beautification_Integration')?.id,
        exception_branch: false,
      });
    }

    const runRecord = JSON.parse(
      await readFile(join(process.cwd(), data.evidence.beautificationThreeTeamRun), 'utf8'),
    );
    expect(runRecord.workflow).toEqual(pilot.workflow);
    expect(runRecord.run).toEqual(pilot.run);
    expect(runRecord.topology).toMatchObject(pilot.topology);
    expect(runRecord.topology.lanes).toHaveLength(3);
    expect(runRecord.topology.downstreamNodes).toEqual([
      'Beautification_Integration',
      'Beautification_IntegrationReview',
      'Project_Integration',
      'Project_IntegrationReview',
      'Commander_FinalValidation',
    ]);
    expect(runRecord.finalOutput).toEqual(pilot.finalOutput);
    expect(runRecord.allLlmNodesSucceeded).toBe(true);
    expect(runRecord.evidenceScope.teamPlanReview).toContain('not_archived');
    expect(runRecord.evidenceScope.individualPlanStamps).toContain('not_separately_exported');
    for (const [pathKey, hashKey] of [
      ['successScreenshot', 'successScreenshotSha256'],
      ['callChainScreenshot', 'callChainScreenshotSha256'],
      ['versionSubmittedScreenshot', 'versionSubmittedScreenshotSha256'],
    ] as const) {
      await expect(stat(join(process.cwd(), pilot.evidence[pathKey]))).resolves.toBeDefined();
      expect(`sha256:${await sha256(pilot.evidence[pathKey])}`).toBe(pilot.evidence[hashKey]);
    }
  });

  it('points the manifest at the executable schema and local gate', async () => {
    const data = await manifest();
    expect(data.implementation.envelopeSchema).toBe('packages/shared/src/v2/bounded-stage.ts');
    expect(data.implementation.localGate).toBe('packages/core/src/workflow/v2/bounded-stage.ts');
    expect(data.implementation.verificationScope).toBe('structural_local_gate_only');
    for (const file of [
      data.implementation.envelopeSchema,
      data.implementation.localGate,
      data.implementation.coreTests,
      data.implementation.manifestTests,
    ]) {
      await expect(stat(join(process.cwd(), file))).resolves.toBeDefined();
    }
  });
  it('keeps the operator document aligned with the machine manifest', async () => {
    const [data, design] = await Promise.all([
      manifest(),
      readFile(join(process.cwd(), DESIGN), 'utf8'),
    ]);
    expect(design).toContain('six-node pilot finished the first three stage families in 4.08 minutes');
    expect(design).toContain('eleven-node single-team pilot completed all four stage families');
    expect(design).toContain('Review and Integration remain shared capabilities');
    expect(design).toContain('720 seconds');
    expect(design).toContain('__GATE_PASS__');
    expect(design).toContain('__GATE_RETRY__');
    expect(design).toContain('__GATE_BLOCKED__');
    expect(design).toContain('__GATE_INVALID__');
    expect(design).toContain('failed_transport');
    expect(design).toContain('服务内部错误');
    expect(data.stages).toHaveLength(4);
  });
});
