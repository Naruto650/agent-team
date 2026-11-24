import { describe, expect, it } from 'vitest';
import { calculateCompetitionMetrics } from '../src/evaluation/metrics.js';
import type { WorkflowRecord } from '../src/workflow/types.js';

describe('calculateCompetitionMetrics', () => {
  it('counts completed tasks, failed reviews, rework, traces and gate completion', () => {
    const workflow = {
      id: 'WF-1',
      goal: 'demo',
      status: 'done',
      plan: { title: 'Demo', summary: 'demo', departments: [] },
      tasks: [{
        id: 'T-1', department: 'engineering', team: 'frontend', type: 'frontend', ownerAgentId: 'a',
        goal: 'page', prompt: 'build', inputs: [], readScope: [], writeScope: ['src/**'],
        dependencies: [], contracts: [], deliverable: 'page', acceptance: ['build'],
        evidenceRequired: ['test-result'], retryBudget: 2, status: 'completed',
        handoff: {
          taskId: 'T-1', status: 'completed', summary: 'done', changedFiles: ['src/a.ts'],
          evidence: ['test-result:pass'], decisions: [], risks: [],
          agentArts: { agentId: 'a', traceId: 'trace-1' },
        },
      }],
      reviews: [
        { id: 'R1', scope: 'team', targetId: 'T-1', result: 'passed', notes: '', createdAt: '2026-11-24T00:00:01Z' },
        { id: 'R2', scope: 'department', targetId: 'T-1', result: 'failed', notes: '', createdAt: '2026-11-24T00:00:02Z' },
        { id: 'R3', scope: 'final', targetId: 'project', result: 'passed', notes: '', createdAt: '2026-11-24T00:00:03Z' },
      ],
      integrations: [
        { id: 'I1', scope: 'department', targetId: 'engineering', result: 'completed', notes: '', createdAt: '2026-11-24T00:00:04Z' },
        { id: 'I2', scope: 'project', targetId: 'all', result: 'completed', notes: '', createdAt: '2026-11-24T00:00:05Z' },
      ],
      contracts: [],
      reworkRequests: [],
      createdAt: '2026-11-24T00:00:00Z',
      updatedAt: '2026-11-24T00:00:10Z',
    } as unknown as WorkflowRecord;

    expect(calculateCompetitionMetrics(workflow)).toMatchObject({
      tasks: 1,
      completedTasks: 1,
      reviews: 3,
      failedReviews: 1,
      integrations: 2,
      traceEvidence: 1,
      gateCompletion: 1,
      durationMs: 10000,
    });
  });
});
