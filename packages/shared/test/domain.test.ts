import { describe, expect, it } from 'vitest';
import {
  ProjectContextSchema,
  ReviewDecisionSchema,
  TaskPacketSchema,
  ThreadRecordSchema,
} from '../src/domain.js';

describe('domain schemas', () => {
  it('accepts a valid project context', () => {
    expect(ProjectContextSchema.parse({
      projectId: 'p1',
      projectRoot: 'F:/workspace/project',
      anchorThreadId: 't-root',
    }).projectId).toBe('p1');
  });

  it('rejects a thread without projectId', () => {
    expect(() => ThreadRecordSchema.parse({
      threadId: 't-child',
      parentThreadId: 't-root',
      cwd: 'F:/workspace/project',
      projectId: null,
      role: 'team',
      status: 'active',
    })).toThrow();
  });

  it('requires an explicit acceptance list', () => {
    expect(() => TaskPacketSchema.parse({
      taskId: 'T-1',
      goal: 'do work',
      writeScope: ['src/**'],
    })).toThrow();
  });

  it('accepts a complete governed task packet', () => {
    const packet = TaskPacketSchema.parse({
      taskId: 'T-1',
      workflowId: 'WF-1',
      department: 'engineering',
      team: 'frontend',
      type: 'frontend',
      ownerAgentId: 'frontend-agent',
      goal: 'Build the homepage',
      inputs: ['DESIGN.md'],
      readScope: ['src/**'],
      writeScope: ['src/pages/home/**'],
      dependencies: [],
      contracts: ['design-tokens-v1'],
      deliverable: 'Working homepage',
      acceptance: ['build passes'],
      evidenceRequired: ['test-result', 'screenshot', 'agentArtsTraceId'],
      retryBudget: 2,
    });
    expect(packet.ownerAgentId).toBe('frontend-agent');
  });

  it('requires at least one producer identity on a review', () => {
    expect(() => ReviewDecisionSchema.parse({
      reviewId: 'RV-1',
      workflowId: 'WF-1',
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: [],
      result: 'passed',
      criteria: [{ id: 'build', passed: true, evidence: 'test-result:vitest' }],
      reason: 'passed',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    })).toThrow();
  });
  it('rejects a failed review authored by the producer', () => {
    expect(() => ReviewDecisionSchema.parse({
      reviewId: 'RV-1',
      workflowId: 'WF-1',
      taskId: 'T-1',
      scope: 'department',
      targetId: 'T-1',
      reviewerAgentId: 'frontend-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'responsive', passed: false, evidence: '390px overflow' }],
      reason: 'Mobile navigation overflows',
      reworkOwner: 'frontend',
      reworkInstruction: 'Fix the mobile navigation',
      attempt: 1,
      createdAt: '2026-11-24T13:00:00+08:00',
    })).toThrow('reviewer cannot be a producer');
  });
});
