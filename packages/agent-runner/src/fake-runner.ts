import type { AgentResult, AgentRunner, AgentTask } from './types.js';

export class FakeAgentRunner implements AgentRunner {
  async runTask(task: AgentTask): Promise<AgentResult> {
    return {
      taskId: task.taskId,
      status: 'completed',
      summary: `Deterministic regression runner completed ${task.taskId}: ${task.prompt}`,
      changedFiles: task.writeScope,
      evidence: task.acceptance.map((item) => `deterministic-regression:${item}`),
      decisions: ['Deterministic regression fixture only; not real AgentArts execution evidence.'],
      risks: ['No AgentArts runtime, trace, or model usage evidence was produced.'],
    };
  }
}
