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
      expect(stage.status).toBe('contract_and_local_gate_verified_not_platform_run');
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
  it('keeps the platform pilot separate from production and remaining stage acceptance', async () => {
    const data = await manifest();
    expect(data.status).toBe('six_stage_bounded_pilot_success_platform_verified_no_trace');
    expect(data.truthBoundary).toContain('does not prove');
    expect(data.notProven).toContain('a complete four-department bounded-stage project has run on AgentArts');
    expect(data.notProven).toContain('per-team reviews have run through the twelve AgentStudio assets');
    expect(data.notProven).toContain('AgentOps trace exists');
    expect(data.notProven).toContain('the delivery workflow executed real tests');
    for (const stage of data.stages) {
      expect(stage.status).not.toBe('sealed');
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
    expect(design).toContain('six-node bounded pilot completed on AgentArts in 4.08 minutes');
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
