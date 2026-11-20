import type { AgentResult, AgentRunner, AgentTask } from './types.js';

export class FakeAgentRunner implements AgentRunner {
  async runTask(task: AgentTask): Promise<AgentResult> {
    return {
      taskId: task.taskId,
      status: 'completed',
      summary: `Fake runner completed ${task.taskId}: ${task.prompt}`,
      changedFiles: task.writeScope,
      evidence: task.acceptance.map((item) => `fake:${item}`),
      decisions: ['Fake runner produced deterministic output.'],
      risks: [],
    };
  }
}
