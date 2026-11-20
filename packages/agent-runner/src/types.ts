export interface AgentTask {
  taskId: string;
  prompt: string;
  cwd: string;
  projectId: string;
  writeScope: string[];
  acceptance: string[];
}

export interface AgentResult {
  taskId: string;
  status: 'completed' | 'failed' | 'blocked';
  summary: string;
  changedFiles: string[];
  evidence: string[];
  decisions: string[];
  risks: string[];
  threadId?: string;
}

export interface AgentRunner {
  runTask(task: AgentTask): Promise<AgentResult>;
}
