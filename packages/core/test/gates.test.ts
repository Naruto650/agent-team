import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as core from '../src/index.js';
import { assertCanComplete, leafTasks } from '../src/workflow/gates.js';
import type {
  IntegrationRecord,
  ReviewRecord,
  WorkflowRecord,
  WorkflowTask,
} from '../src/workflow/types.js';

const workflowId = `WF-${randomUUID()}`;

const task: WorkflowTask = {
  id: 'T-1',
  workflowId,
  department: 'engineering',
  team: 'team',
  type: 'frontend',
  ownerAgentId: 'frontend-agent',
  goal: 'goal',
  prompt: 'prompt',
  inputs: [],
  readScope: [],
  writeScope: ['src/**'],
  dependencies: [],
  contracts: [],
  deliverable: 'deliverable',
  acceptance: ['passes'],
  evidenceRequired: ['test-result'],
  retryBudget: 2,
  status: 'completed',
};

const reviews: ReviewRecord[] = [
  { id: 'RV-team', scope: 'team', targetId: 'T-1', result: 'passed', notes: 'team', criteria: [], reviewerAgentId: 'reviewer', createdAt: '2026-11-24T13:00:00+08:00' },
  { id: 'RV-department', scope: 'department', targetId: 'engineering', result: 'passed', notes: 'department', criteria: [], reviewerAgentId: 'reviewer', createdAt: '2026-11-24T13:00:00+08:00' },
  { id: 'RV-final', scope: 'final', targetId: 'project', result: 'passed', notes: 'final', criteria: [], reviewerAgentId: 'reviewer', createdAt: '2026-11-24T13:00:00+08:00' },
];

const integrations: IntegrationRecord[] = [
  { id: 'IG-department', scope: 'department', targetId: 'engineering', inputs: ['T-1'], conflicts: [], evidence: ['test-result:department'], notes: 'department', result: 'completed', createdAt: '2026-11-24T13:00:00+08:00' },
  { id: 'IG-project', scope: 'project', targetId: 'project', inputs: ['engineering'], conflicts: [], evidence: ['test-result:project'], notes: 'project', result: 'completed', createdAt: '2026-11-24T13:00:00+08:00' },
];

function makeWorkflow(overrides: Partial<WorkflowRecord> = {}): WorkflowRecord {
  return {
    id: workflowId,
    goal: 'goal',
    status: 'done',
    plan: {
      title: 'title',
      summary: 'summary',
      contracts: [],
      departments: [],
      tasks: [],
    },
    tasks: [structuredClone(task)],
    contracts: [],
    reviews: structuredClone(reviews),
    reworkRequests: [],
    integrations: structuredClone(integrations),
    acceptedAt: '2026-11-24T13:00:00+08:00',
    createdAt: '2026-11-24T13:00:00+08:00',
    updatedAt: '2026-11-24T13:00:00+08:00',
    ...overrides,
  };
}

describe('workflow gates', () => {
  it('returns only the latest rework task as a leaf', () => {
    const original = makeWorkflow();
    const rework: WorkflowTask = {
      ...structuredClone(task),
      id: 'T-1-R1',
      reworkOf: 'T-1',
      status: 'pending',
    };
    const workflow = makeWorkflow({ tasks: [original.tasks[0]!, rework] });

    expect(leafTasks(workflow).map((item) => item.id)).toEqual(['T-1-R1']);
  });

  it('rejects incomplete leaf tasks', () => {
    const workflow = makeWorkflow();
    workflow.tasks[0]!.status = 'pending';

    expect(() => assertCanComplete(workflow)).toThrow('all active tasks must be completed');
  });

  it('requires all review and integration scopes', () => {
    expect(() => assertCanComplete(makeWorkflow({ reviews: [] }))).toThrow('workflow requires team, department and final review');
    expect(() => assertCanComplete(makeWorkflow({ integrations: [] }))).toThrow('workflow requires department and project integration');
  });

  it('requires user acceptance', () => {
    const workflow = makeWorkflow();
    delete workflow.acceptedAt;

    expect(() => assertCanComplete(workflow)).toThrow('user acceptance required');
  });
  it('exports the gate helpers from the public core API', () => {
    expect(core.leafTasks).toBe(leafTasks);
    expect(core.assertCanComplete).toBe(assertCanComplete);
  });
});