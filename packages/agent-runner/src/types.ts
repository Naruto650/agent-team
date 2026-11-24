export interface AgentTask {
  taskId: string;
  workflowId?: string;
  ownerAgentId?: string;
  prompt: string;
  cwd: string;
  projectId: string;
  writeScope: string[];
  acceptance: string[];
  contracts?: string[];
  evidenceRequirements?: string[];
}

export interface AgentExecutionMetadata {
  agentId?: string;
  runtimeId?: string;
  traceId?: string;
  model?: string;
  usage?: Record<string, number>;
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
  agentArts?: AgentExecutionMetadata;
}

export interface AgentRunner {
  runTask(task: AgentTask): Promise<AgentResult>;
}