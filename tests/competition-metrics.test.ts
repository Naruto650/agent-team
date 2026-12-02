import { describe, expect, it } from 'vitest';
import {
  buildSingleAgentBaselineRequest,
  collectMetrics,
  renderMarkdown,
} from '../scripts/collect-competition-metrics.mjs';

describe('competition metrics collector', () => {
  it('collects the archived production metrics without inventing a baseline', async () => {
    const metrics = await collectMetrics();

    expect(metrics.businessResult.decision).toBe('__GATE_PASS__');
    expect(metrics.businessResult.topologyValidation).toBe('passed');
    expect(metrics.businessResult.runtimeValidation).toBe('not_run');
    expect(metrics.businessResult.artifactValidation).toBe('not_provided');
    expect(metrics.businessResult.finalArtifactHash).toBe('not_provided');

    expect(metrics.productionRun.traceId).toBe(
      'a490826363f061bcfff862ddad14dcf',
    );
    expect(metrics.productionRun.executionId).toBe(
      '244377f7-bf75-4ea4-9385-018f94ac2455',
    );
    expect(metrics.productionRun.spanCount).toBe(10);
    expect(metrics.productionRun.llmSpanCount).toBe(3);

    expect(metrics.timing.projectAssemblyDurationMs).toBe(34117);
    expect(metrics.timing.departmentStageDurationSumMs).toBe(555000);
    expect(metrics.timing.archivedRunDurationSumMs).toBe(589117);
    expect(metrics.timing.fullEndToEndDurationMs).toBeNull();

    expect(metrics.reviews.stampCounts).toMatchObject({
      planStamps: 12,
      artifactStamps: 12,
      departmentIntegrationStamps: 4,
      projectArtifactStamps: 1,
      projectIntegrationStamps: 1,
      total: 30,
    });
    expect(metrics.reviews.coverage.teamPlanReviews.percent).toBe(100);
    expect(metrics.reviews.coverage.teamArtifactReviews.percent).toBe(100);
    expect(metrics.reviews.coverage.departmentIntegrationReviews.percent).toBe(100);

    expect(metrics.backlog.departmentVerificationBacklogItems).toBe(20);
    expect(metrics.backlog.departmentUnresolvedRisks).toBe(12);
    expect(metrics.backlog.finalOutputRiskIds).toBe(13);

    expect(metrics.singleAgentBaseline.status).toBe('completed');
    expect(metrics.singleAgentBaseline.summary.gatePass).toBe(3);
    expect(metrics.singleAgentBaseline.summary.independentReview).toBe(0);
    expect(metrics.singleAgentBaseline.summary.statistics.latencyMs.median).toBe(9523);
    expect(metrics.singleAgentBaseline.summary.statistics.totalTokens.median).toBe(3794);
    expect(metrics.artifactAcceptance.status).toMatch(/not_available|available/);
  });

  it('renders a Chinese metrics document with explicit truth boundaries', async () => {
    const metrics = await collectMetrics();
    const markdown = renderMarkdown(metrics);

    expect(markdown).toContain('比赛量化指标');
    expect(markdown).toContain('single_agent_baseline=completed');
    expect(markdown).toContain('门禁 PASS：3/3');
    expect(markdown).toContain('独立审查：0/3');
    expect(markdown).toContain('9,523 ms');
    expect(markdown).toContain('runtime_validation=not_run');
    expect(markdown).toContain('artifact_validation=not_provided');
    expect(markdown).toContain('34.117s');
    expect(markdown).toContain('555s');
    expect(markdown).toContain('589.117s');
    expect(markdown).toContain('12 个 PlanStamp');
    expect(markdown).toContain('合计 30');
    expect(markdown).toContain('四部门阶段和项目装配是彼此独立的运行');
  });

  it('builds a secret-free single-agent request template', async () => {
    const request = await buildSingleAgentBaselineRequest();
    const serialized = JSON.stringify(request);

    expect(request.model).toBe('deepseek-v4.1-flash');
    expect(request.messages).toHaveLength(2);
    expect(serialized).not.toMatch(/sk-[A-Za-z0-9]{10,}/);
    expect(serialized).toContain('beautification');
    expect(serialized).toContain('missing_evidence');
    expect(serialized).toContain('Do not claim an independent review');
  });
});
