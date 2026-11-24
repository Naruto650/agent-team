import {
  ConsistencyContractSchema,
  TaskPacketSchema,
  assertWriteScopePaths,
} from '@agent-team/shared';
import type { WorkflowPlan } from './types.js';

export function validateWorkflowPlan(plan: WorkflowPlan): void {
  const tasks = plan.tasks ?? [];
  if (tasks.length === 0) throw new Error('workflow plan requires at least one task');

  const ids = new Set<string>();
  for (const task of tasks) {
    if (ids.has(task.id)) throw new Error(`duplicate task id: ${task.id}`);
    ids.add(task.id);
    TaskPacketSchema.parse({
      taskId: task.id,
      workflowId: task.workflowId ?? 'PLAN',
      department: task.department,
      team: task.team,
      type: task.type,
      ownerAgentId: task.ownerAgentId,
      goal: task.goal,
      inputs: task.inputs,
      readScope: task.readScope,
      writeScope: task.writeScope,
      dependencies: task.dependencies,
      contracts: task.contracts,
      deliverable: task.deliverable,
      acceptance: task.acceptance,
      evidenceRequired: task.evidenceRequired,
      retryBudget: task.retryBudget,
    });
    assertWriteScopePaths([], task.writeScope);
  }

  const contractIds = new Set((plan.contracts ?? []).map((contract) => contract.id));
  for (const contract of plan.contracts ?? []) ConsistencyContractSchema.parse(contract);
  for (const task of tasks) {
    for (const dependency of task.dependencies) {
      if (!ids.has(dependency)) throw new Error(`unknown dependency ${dependency} for ${task.id}`);
    }
    for (const contract of task.contracts) {
      if (!contractIds.has(contract)) throw new Error(`unknown contract ${contract} for ${task.id}`);
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const visit = (taskId: string): void => {
    if (visiting.has(taskId)) throw new Error(`dependency cycle at ${taskId}`);
    if (visited.has(taskId)) return;
    visiting.add(taskId);
    for (const dependency of byId.get(taskId)?.dependencies ?? []) visit(dependency);
    visiting.delete(taskId);
    visited.add(taskId);
  };
  for (const task of tasks) visit(task.id);
}
