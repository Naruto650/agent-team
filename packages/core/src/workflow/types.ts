export interface AgentExecutionMetadata {
  agentId?: string;
  runtimeId?: string;
  traceId?: string;
  model?: string;
  usage?: Record<string, number>;
}

export type WorkflowStatus =
  | 'draft'
  | 'planning'
  | 'awaiting_approval'
  | 'running'
  | 'reviewing'
  | 'integrating'
  | 'done'
  | 'blocked';

export interface WorkflowTask {
  id: string;
  department: string;
  team: string;
  goal: string;
  prompt: string;
  writeScope: string[];
  acceptance: string[];
  status: 'pending' | 'running' | 'completed' | 'failed';
  threadId?: string;
  handoff?: TaskHandoff;
  startedAt?: string;
  completedAt?: string;
}

export interface TaskHandoff {
  taskId: string;
  status: 'completed' | 'failed' | 'blocked';
  summary: string;
  changedFiles: string[];
  evidence: string[];
  decisions: string[];
  risks: string[];
  agentArts?: AgentExecutionMetadata;
}

export interface WorkflowPlan {
  title: string;
  summary: string;
  departments: Array<{
    id: string;
    name: string;
    tasks: string[];
  }>;
  tasks?: WorkflowTask[];
  assumptions?: string[];
  acceptance?: string[];
}

export interface ReviewRecord {
  id: string;
  scope: 'team' | 'department' | 'final';
  targetId: string;
  result: 'passed' | 'failed';
  notes: string;
  createdAt: string;
}

export interface IntegrationRecord {
  id: string;
  scope: 'department' | 'project';
  targetId: string;
  result: 'completed' | 'failed';
  notes: string;
  createdAt: string;
}

export interface WorkflowRecord {
  id: string;
  goal: string;
  status: WorkflowStatus;
  plan: WorkflowPlan;
  tasks: WorkflowTask[];
  reviews: ReviewRecord[];
  integrations: IntegrationRecord[];
  createdAt: string;
  updatedAt: string;
}
