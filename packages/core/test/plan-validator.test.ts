import { describe, expect, it } from 'vitest';
import { validateWorkflowPlan } from '../src/workflow/plan-validator.js';
import type { WorkflowPlan } from '../src/workflow/types.js';

function planWithDependencies(dependencies: string[]): WorkflowPlan {
  return {
    title: 'Demo',
    summary: 'Dependency test',
    contracts: [],
    departments: [{ id: 'engineering', name: 'Engineering', tasks: ['T-1'] }],
    tasks: [{
      id: 'T-1',
      workflowId: 'WF-1',
      department: 'engineering',
      team: 'frontend',
      type: 'frontend',
      ownerAgentId: 'frontend-agent',
      goal: 'Build page',
      prompt: 'Build the page',
      inputs: ['DESIGN.md'],
      readScope: ['src/**'],
      writeScope: ['src/pages/**'],
      dependencies,
      contracts: [],
      deliverable: 'Page',
      acceptance: ['build passes'],
      evidenceRequired: ['test-result'],
      retryBudget: 2,
      status: 'pending',
    }],
  };
}

describe('validateWorkflowPlan', () => {
  it('rejects a dependency cycle', () => {
    expect(() => validateWorkflowPlan(planWithDependencies(['T-1']))).toThrow('dependency cycle');
  });

  it('rejects a task without a required owner or evidence contract', () => {
    const plan = planWithDependencies([]);
    Object.assign(plan.tasks![0]!, { ownerAgentId: '' });
    expect(() => validateWorkflowPlan(plan)).toThrow('ownerAgentId');
  });

  it('rejects an unknown contract reference', () => {
    const plan = planWithDependencies([]);
    plan.tasks![0]!.contracts = ['missing-contract'];
    expect(() => validateWorkflowPlan(plan)).toThrow('unknown contract');
  });
});
