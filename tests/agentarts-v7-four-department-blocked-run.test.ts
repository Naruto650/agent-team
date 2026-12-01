import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RECORD =
  'docs/competition/evidence/bounded-stage-execution/four-department-stage-blocked-run.json';

interface BlockedRun {
  status: string;
  run: {
    durationSeconds: number;
    uiDuration: string;
    platformStatus: string;
    terminalDecision: string;
  };
  topology: {
    nodeCount: number;
    edgeCount: number;
    llmRoleNodeCount: number;
    deterministicGateNodeCount: number;
    departmentReviewCount: number;
    teamCount: number;
  };
  codeGate: { gateToken: string; diagnostics: string[] };
  departmentReviewOutcomes: Record<string, string>;
  finalOutput: {
    decision: string;
    validated_departments: string[];
    runtime_validation: string;
    execution_status: string;
  };
  evidence: Record<string, string>;
  truthBoundary: string;
}

async function sha256(relativePath: string): Promise<string> {
  const content = await readFile(join(process.cwd(), relativePath));
  return createHash('sha256').update(content).digest('hex').toUpperCase();
}

describe('four-department blocked pilot evidence', () => {
  it('preserves the real platform outcome without turning blocked into success', async () => {
    const record = JSON.parse(
      await readFile(join(process.cwd(), RECORD), 'utf8'),
    ) as BlockedRun;
    expect(record).toMatchObject({
      status: 'blocked',
      run: {
        durationSeconds: 1315,
        uiDuration: '21.91min',
        platformStatus: '成功',
        terminalDecision: '__GATE_BLOCKED__',
      },
      topology: {
        nodeCount: 62,
        edgeCount: 70,
        llmRoleNodeCount: 59,
        deterministicGateNodeCount: 1,
        departmentReviewCount: 4,
        teamCount: 12,
      },
      codeGate: { gateToken: '__GATE_INVALID__' },
      finalOutput: {
        decision: '__GATE_BLOCKED__',
        validated_departments: [],
        runtime_validation: 'not_run',
        execution_status: 'not_run',
      },
    });
    expect(record.codeGate.diagnostics).toEqual([
      'invalid_json:beautification',
      'invalid_json:development',
      'invalid_json:quality',
      'invalid_json:maintenance',
    ]);
    expect(record.departmentReviewOutcomes).toEqual({
      beautification: '__GATE_PASS__',
      development: '__GATE_RETRY__',
      quality: '__GATE_RETRY__',
      maintenance: '__GATE_RETRY__',
    });
    expect(record.truthBoundary).toContain('does not prove a successful four-department acceptance');
  });

  it('binds screenshots to the archived record with SHA-256 hashes', async () => {
    const record = JSON.parse(
      await readFile(join(process.cwd(), RECORD), 'utf8'),
    ) as BlockedRun;
    for (const [pathKey, hashKey] of [
      ['callChainScreenshot', 'callChainScreenshotSha256'],
      ['topologyScreenshot', 'topologyScreenshotSha256'],
      ['finalOutputScreenshot', 'finalOutputScreenshotSha256'],
    ] as const) {
      await expect(stat(join(process.cwd(), record.evidence[pathKey]))).resolves.toBeDefined();
      expect(`sha256:${await sha256(record.evidence[pathKey])}`).toBe(
        record.evidence[hashKey],
      );
    }
  });

  it('records the monolithic platform abort separately from business blocked', async () => {
    const record = JSON.parse(
      await readFile(
        join(
          process.cwd(),
          'docs/competition/evidence/bounded-stage-execution/four-department-platform-abort-run.json',
        ),
        'utf8',
      ),
    ) as {
      status: string;
      run: { durationSeconds: number; uiDuration: string; platformStatus: string };
      executionScope: Record<string, string>;
      evidence: Record<string, string>;
      truthBoundary: string;
    };
    expect(record).toMatchObject({
      status: 'platform_abort',
      run: {
        durationSeconds: 906,
        uiDuration: '15.10min',
        platformStatus: '运行失败',
      },
      executionScope: {
        beautification: 'completed_before_abort',
        development: 'partial_at_abort',
        quality: 'not_started',
        maintenance: 'not_started',
      },
    });
    const screenshot = record.evidence.runResultScreenshot;
    await expect(stat(join(process.cwd(), screenshot))).resolves.toBeDefined();
    expect(`sha256:${await sha256(screenshot)}`).toBe(
      record.evidence.runResultScreenshotSha256,
    );
    expect(record.truthBoundary).toContain('not a timeout-derived PASS or blocked review');
  });
});
