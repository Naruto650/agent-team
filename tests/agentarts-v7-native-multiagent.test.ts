import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MANIFEST = 'docs/competition/evidence/agentarts-native-multiagent/manifest.json';

interface Child {
  id: string;
  type?: string;
  name: string;
  resourceId?: string;
  versionId: string;
  versionName?: string | null;
  isDefault?: boolean;
  completionAction?: string;
}

interface App {
  id: string;
  role: 'commander' | 'probe-commander' | 'department';
  name: string;
  resourceId: string;
  versionName: string | null;
  versionId: string | null;
  versionNameAvailability?: string;
  versionIdAvailability?: string;
  deploymentState: string;
  userFacing: boolean;
  isPrimary?: boolean;
  productionScope?: string;
  teamIdentities?: string[];
  children: Child[];
}

interface NativeMultiAgentManifest {
  status: string;
  truthBoundary: string;
  listCapturedAt: string;
  manifestUpdatedAt: string;
  platform: { listCount: number; listScreenshot: string; listScreenshotSha256: string };
  hierarchy: { levels: string[]; nativeNestedMultiAgentDepth: number; businessDepartments: string[] };
  apps: App[];
  platformConstraints: string[];
  observedRouting: { result: string; completionStatus: string; draftState: string };
  routingEvidence: {
    level: string;
    commanderCallDetailScreenshot: string;
    commanderCallDetailScreenshotSha256: string;
    beautificationTimeoutScreenshot: string;
    beautificationTimeoutScreenshotSha256: string;
    boundary: string;
  };
  routeProbeWorkflow: {
    name: string;
    resourceId: string;
    versionId: string;
    versionName: string | null;
    deploymentState: string;
    nodes: number;
    graph: string;
    finalOutputContract: string;
  };
  parallelNativeDepartmentAttempt: { workflow: string; versionId: string; status: string; screenshot: string; screenshotSha256: string; providedInputs: { task_packet_json_present: boolean; session_id_present: boolean } };
  routeProbeRun: {
    status: string;
    startedAt: string;
    endedAt: string;
    durationSeconds: number;
    callChain: Array<{ component: string; latencySeconds?: number; observed: string }>;
    finalOutputMetricSource: string;
    app: { resourceId: string; deploymentState: string };
    finalOutput: { route_chain: string; route_depth: number; route_status: string; execution_status: string };
    evidence: {
      resultScreenshot: string;
      resultScreenshotSha256: string;
      successScreenshot: string;
      successScreenshotSha256: string;
      callChainScreenshot: string;
      callChainScreenshotSha256: string;
    };
    departmentStageEvidence: {
      status: string;
      durationSeconds: number;
      intentResult: number;
      successScreenshot: string;
      successScreenshotSha256: string;
      callChainScreenshot: string;
      callChainScreenshotSha256: string;
    };
    truthBoundary: string;
  };
  pending: string[];
}

async function manifest(): Promise<NativeMultiAgentManifest> {
  return JSON.parse(await readFile(join(process.cwd(), MANIFEST), 'utf8'));
}

async function fileSha256(relativePath: string): Promise<string> {
  const bytes = await readFile(join(process.cwd(), relativePath));
  return `sha256:${createHash('sha256').update(bytes).digest('hex').toUpperCase()}`;
}

describe('AgentArts V7 native multi-agent evidence', () => {
  it('records six submitted native apps without deployment', async () => {
    const data = await manifest();
    expect(data.status).toBe('six_native_multiagent_apps_versioned_three_level_probe_success_full_department_fast_and_native_timed_out');
    expect(data.platform.listCount).toBe(6);
    expect(data.apps).toHaveLength(6);
    expect(data.apps.filter((app) => app.role === 'commander')).toHaveLength(1);
    expect(data.apps.filter((app) => app.role === 'probe-commander')).toHaveLength(1);
    expect(data.apps.filter((app) => app.role === 'department')).toHaveLength(4);
    expect(new Set(data.apps.map((app) => app.resourceId)).size).toBe(6);
    expect(data.apps.every((app) => app.deploymentState === 'not_deployed')).toBe(true);
    expect(Number.isNaN(Date.parse(data.listCapturedAt))).toBe(false);
    expect(Number.isNaN(Date.parse(data.manifestUpdatedAt))).toBe(false);
  });

  it('keeps the primary commander and the route-probe commander bound to departments', async () => {
    const data = await manifest();
    const commander = data.apps.find((app) => app.role === 'commander');
    const probeCommander = data.apps.find((app) => app.role === 'probe-commander');
    const departments = data.apps.filter((app) => app.role === 'department');
    expect(commander?.isPrimary).toBe(true);
    expect(commander?.productionScope).toBe('formal_product');
    expect(probeCommander?.isPrimary).toBe(false);
    expect(probeCommander?.productionScope).toBe('evidence_only');
    expect(commander?.userFacing).toBe(true);
    expect(probeCommander?.userFacing).toBe(true);
    expect(departments.every((app) => !app.userFacing)).toBe(true);
    for (const parent of [commander, probeCommander]) {
      expect(parent?.children.map((child) => child.id).sort()).toEqual([
        'beautification', 'development', 'maintenance', 'quality',
      ]);
      for (const child of parent?.children ?? []) {
        const department = departments.find((app) => app.id === child.id);
        expect(child.resourceId).toBe(department?.resourceId);
        if (child.id === 'beautification') {
          const expected = parent === commander ? '1795670459361' : '1795703799307';
          expect(child.versionId).toBe(expected);
        } else {
          expect(child.versionId).toBe(department?.versionId);
        }
      }
    }
  });

  it('records the updated Beautification app and the terminal route probe child', async () => {
    const data = await manifest();
    const beautification = data.apps.find((app) => app.id === 'beautification');
    expect(beautification?.versionId).toBeNull();
    expect(beautification?.versionIdPrevious).toBe('1795703799307');
    expect(beautification?.children).toHaveLength(3);
    expect(beautification?.children.some((child) => child.name === 'AgentTeam-V7-Beautification-Department-Native')).toBe(true);
    const probe = beautification?.children.find((child) => child.name === 'AgentTeam-V7-Native-Route-Probe');
    expect(probe).toBeDefined();
    expect(probe?.resourceId).toBe(data.routeProbeWorkflow.resourceId);
    expect(probe?.versionId).toBe(data.routeProbeWorkflow.versionId);
    expect(probe?.completionAction).toBe('terminate');
  });

  it('records the parallel native department timeout after supplied governance inputs', async () => {
    const data = await manifest();
    expect(data.parallelNativeDepartmentAttempt.status).toBe('timed_out_at_15_minute_stream_limit');
    expect(data.parallelNativeDepartmentAttempt.versionId).toBe('1795622342950');
    expect(data.parallelNativeDepartmentAttempt.providedInputs.task_packet_json_present).toBe(true);
    expect(data.parallelNativeDepartmentAttempt.providedInputs.session_id_present).toBe(true);
  });

  it('records the successful three-level route probe and its final trace-shaped output', async () => {
    const data = await manifest();
    expect(data.routeProbeWorkflow.nodes).toBe(3);
    expect(data.routeProbeWorkflow.graph).toBe('Start -> LLM -> End');
    expect(data.routeProbeWorkflow.deploymentState).toBe('not_deployed');
    expect(data.routeProbeRun.status).toBe('success');
    expect(data.routeProbeRun.startedAt).toBe('2026-11-26T22:48:11+08:00');
    expect(data.routeProbeRun.endedAt).toBe('2026-11-26T22:48:58+08:00');
    expect(data.routeProbeRun.durationSeconds).toBe(46.59);
    const probeStep = data.routeProbeRun.callChain.find((step) => step.component === 'AgentTeam-V7-Native-Route-Probe');
    expect(probeStep?.latencySeconds).toBe(24.76);
    expect(data.routeProbeRun.app.resourceId).toBe('9b5878b2-0669-4ea3-960c-b08e7f3578bb');
    expect(data.routeProbeRun.app.deploymentState).toBe('not_deployed');
    expect(data.routeProbeRun.finalOutput.route_depth).toBe(3);
    expect(data.routeProbeRun.finalOutput.route_status).toBe('traced');
    expect(data.routeProbeRun.finalOutput.execution_status).toBe('not_run');
    expect(data.routeProbeRun.finalOutput.route_chain).toContain('AgentTeam-V7-Native-Route-Probe');
    expect(data.routeProbeRun.finalOutputMetricSource).toBe('probe_contract_not_agentops_trace');
    expect(data.routeProbeRun.departmentStageEvidence.status).toBe('success');
    expect(data.routeProbeRun.departmentStageEvidence.intentResult).toBe(3);
    expect(data.routeProbeRun.departmentStageEvidence.durationSeconds).toBe(26.91);
  });

  it('verifies all archived screenshot hashes', async () => {
    const data = await manifest();
    const pairs = [
      [data.platform.listScreenshot, data.platform.listScreenshotSha256],
      [data.routingEvidence.commanderCallDetailScreenshot, data.routingEvidence.commanderCallDetailScreenshotSha256],
      [data.routingEvidence.beautificationTimeoutScreenshot, data.routingEvidence.beautificationTimeoutScreenshotSha256],
      [data.parallelNativeDepartmentAttempt.screenshot, data.parallelNativeDepartmentAttempt.screenshotSha256],
      [data.routeProbeRun.evidence.resultScreenshot, data.routeProbeRun.evidence.resultScreenshotSha256],
      [data.routeProbeRun.evidence.successScreenshot, data.routeProbeRun.evidence.successScreenshotSha256],
      [data.routeProbeRun.evidence.callChainScreenshot, data.routeProbeRun.evidence.callChainScreenshotSha256],
      [data.routeProbeRun.departmentStageEvidence.successScreenshot, data.routeProbeRun.departmentStageEvidence.successScreenshotSha256],
      [data.routeProbeRun.departmentStageEvidence.callChainScreenshot, data.routeProbeRun.departmentStageEvidence.callChainScreenshotSha256]
    ] as const;
    for (const [path, expected] of pairs) {
      await expect(stat(join(process.cwd(), path))).resolves.toBeDefined();
      expect(await fileSha256(path)).toBe(expected);
    }
  });

  it('keeps the standalone run record aligned with the manifest', async () => {
    const data = await manifest();
    const run = JSON.parse(await readFile(join(process.cwd(), 'docs/competition/evidence/agentarts-native-multiagent/route-probe-run.json'), 'utf8'));
    expect(run.status).toBe(data.routeProbeRun.status);
    expect(run.durationSeconds).toBe(data.routeProbeRun.durationSeconds);
    expect(run.app.resourceId).toBe(data.routeProbeRun.app.resourceId);
    expect(run.finalOutput).toEqual(data.routeProbeRun.finalOutput);
    expect(run.finalOutputMetricSource).toBe(data.routeProbeRun.finalOutputMetricSource);
  });

  it('keeps the remaining platform and truth boundaries explicit', async () => {
    const data = await manifest();
    expect(data.hierarchy.levels).toEqual(['commander', 'department', 'team']);
    expect(data.hierarchy.nativeNestedMultiAgentDepth).toBe(2);
    expect(data.platformConstraints.join(' ')).toContain('no native single-agent node');
    expect(data.platformConstraints.join(' ')).toContain('not the submitted single-agent cards directly');
    expect(data.observedRouting.result).toBe('classification_option_observed_then_separate_child_timeout');
    expect(data.observedRouting.completionStatus).toBe('timed_out_at_15_minute_stream_limit');
    expect(data.pending.join(' ')).toContain('within 15 minutes');
    expect(data.pending.join(' ')).toContain('AgentOps trace');
    expect(data.truthBoundary).toContain('does not prove');
    expect(data.routeProbeRun.truthBoundary).toContain('does not prove');
  });
});
