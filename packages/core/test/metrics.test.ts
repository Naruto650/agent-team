import { describe, expect, it } from 'vitest';
import { calculateCompetitionMetrics } from '../src/evaluation/metrics.js';
import type { IntegrationRecord, WorkflowRecord, WorkflowTask } from '../src/workflow/types.js';

const completedTaskFixture: WorkflowTask = {
  id: 'T-1',
  department: 'engineering',
  team: 'frontend',
  type: 'frontend',
  ownerAgentId: 'frontend-agent',
  goal: 'page',
  prompt: 'build',
  inputs: [],
  readScope: [],
  writeScope: ['src/**'],
  dependencies: [],
  contracts: [],
  deliverable: 'page',
  acceptance: ['build'],
  evidenceRequired: ['test-result'],
  retryBudget: 2,
  status: 'completed',
  handoff: {
    taskId: 'T-1',
    status: 'completed',
    summary: 'done',
    changedFiles: ['src/a.ts'],
    evidence: ['test-result:pass'],
    decisions: [],
    risks: [],
    agentArts: { agentId: 'frontend-agent', traceId: 'trace-1' },
  },
};

const reworkTaskFixture: WorkflowTask = {
  id: 'T-1-R1',
  department: 'engineering',
  team: 'frontend',
  type: 'frontend',
  ownerAgentId: 'frontend-agent',
  goal: 'fix page',
  prompt: 'fix the page',
  inputs: ['test-result:failed'],
  readScope: ['src/**'],
  writeScope: ['src/**'],
  dependencies: ['T-1'],
  contracts: [],
  deliverable: 'corrected page',
  acceptance: ['build'],
  evidenceRequired: ['test-result'],
  retryBudget: 1,
  reworkOf: 'T-1',
  status: 'completed',
  handoff: {
    taskId: 'T-1-R1',
    status: 'completed',
    summary: 'fixed',
    changedFiles: ['src/a.ts'],
    evidence: ['test-result:pass'],
    decisions: [],
    risks: [],
  },
};

function workflowFixture(integrationResult: IntegrationRecord['result']): WorkflowRecord {
  return {
    id: 'WF-1',
    goal: 'demo',
    status: integrationResult === 'completed' ? 'done' : 'blocked',
    plan: {
      title: 'Demo',
      summary: 'demo',
      contracts: [],
      departments: [{ id: 'engineering', name: 'Engineering', tasks: ['T-1', 'T-1-R1'] }],
    },
    tasks: [completedTaskFixture, reworkTaskFixture],
    reviews: [
      {
        id: 'R1',
        scope: 'team',
        targetId: 'T-1',
        result: 'passed',
        notes: '',
        criteria: [{ id: 'build', passed: true, evidence: 'test-result:pass' }],
        reviewerAgentId: 'reviewer',
        createdAt: '2026-11-24T00:00:01Z',
      },
      {
        id: 'R2',
        scope: 'department',
        targetId: 'T-1',
        result: 'failed',
        notes: '',
        criteria: [{ id: 'build', passed: false, evidence: 'test-result:failed' }],
        reviewerAgentId: 'reviewer',
        createdAt: '2026-11-24T00:00:02Z',
      },
      {
        id: 'R3',
        scope: 'final',
        targetId: 'project',
        result: 'passed',
        notes: '',
        criteria: [{ id: 'build', passed: true, evidence: 'test-result:pass' }],
        reviewerAgentId: 'reviewer',
        createdAt: '2026-11-24T00:00:03Z',
      },
    ],
    integrations: [
      {
        id: 'I1',
        scope: 'department',
        targetId: 'engineering',
        inputs: ['T-1-R1'],
        conflicts: [],
        evidence: ['test-result:pass'],
        notes: '',
        result: integrationResult,
        createdAt: '2026-11-24T00:00:04Z',
      },
      {
        id: 'I2',
        scope: 'project',
        targetId: 'all',
        inputs: ['engineering'],
        conflicts: [],
        evidence: ['test-result:pass'],
        notes: '',
        result: integrationResult,
        createdAt: '2026-11-24T00:00:05Z',
      },
    ],
    contracts: [],
    reworkRequests: [],
    createdAt: '2026-11-24T00:00:00Z',
    updatedAt: '2026-11-24T00:00:10Z',
  };
}

describe('calculateCompetitionMetrics', () => {
  it('counts completed tasks, failed reviews, rework, traces and gate completion', () => {
    const metrics = calculateCompetitionMetrics(workflowFixture('completed'));

    expect(metrics.tasks).toBe(2);
    expect(metrics.completedTasks).toBe(2);
    expect(metrics.reviews).toBe(3);
    expect(metrics.failedReviews).toBe(1);
    expect(metrics.reworks).toBe(1);
    expect(metrics.integrations).toBe(2);
    expect(metrics.traceEvidence).toBe(1);
    expect(metrics.gateCompletion).toBe(0.8);
    expect(metrics.durationMs).toBe(10000);
  });

  it('does not count a failed review scope as a passed gate', () => {
    const metrics = calculateCompetitionMetrics(workflowFixture('completed'));

    expect(metrics.failedReviews).toBe(1);
    expect(metrics.gateCompletion).toBe(0.8);
    expect(metrics.gateCompletion).not.toBe(1);
  });

  it('does not count failed integrations toward gate completion', () => {
    const metrics = calculateCompetitionMetrics(workflowFixture('failed'));

    expect(metrics.reviews).toBe(3);
    expect(metrics.integrations).toBe(2);
    expect(metrics.gateCompletion).toBe(0.4);
    expect(metrics.gateCompletion).not.toBe(1);
  });
});
