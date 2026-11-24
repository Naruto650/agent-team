import type { ConsistencyContract, ReviewDecision } from '@agent-team/shared';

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
  | 'awaiting_user_acceptance'
  | 'done'
  | 'blocked';

export type TaskType = 'design' | 'frontend' | 'backend' | 'test' | 'integration';

export interface WorkflowTask {
  id: string;
  workflowId?: string;
  department: string;
  team: string;
  type: TaskType;
  ownerAgentId: string;
  goal: string;
  prompt: string;
  inputs: string[];
  readScope: string[];
  writeScope: string[];
  dependencies: string[];
  contracts: string[];
  deliverable: string;
  acceptance: string[];
  evidenceRequired: string[];
  retryBudget: number;
  attempt?: number;
  reworkOf?: string;
  status: 'pending' | 'running' | 'reviewing' | 'completed' | 'failed' | 'blocked';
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
  contracts: ConsistencyContract[];
  departments: Array<{
    id: string;
    name: string;
    tasks: string[];
  }>;
  tasks?: WorkflowTask[];
  assumptions?: string[];
  acceptance?: string[];
}

export interface ReviewCriterion {
  id: string;
  passed: boolean;
  evidence: string;
}

export interface ReviewRecord {
  id: string;
  scope: 'team' | 'department' | 'final';
  targetId: string;
  result: 'passed' | 'failed';
  notes: string;
  criteria: ReviewCriterion[];
  reviewerAgentId: string;
  createdAt: string;
}

export interface IntegrationInput {
  scope: 'department' | 'project';
  targetId: string;
  inputs: string[];
  conflicts: string[];
  evidence: string[];
  notes: string;
}

export interface IntegrationRecord extends IntegrationInput {
  id: string;
  result: 'completed' | 'failed';
  createdAt: string;
}

export interface WorkflowRecord {
  id: string;
  goal: string;
  status: WorkflowStatus;
  plan: WorkflowPlan;
  tasks: WorkflowTask[];
  contracts: ConsistencyContract[];
  reviews: ReviewRecord[];
  reworkRequests: ReviewDecision[];
  integrations: IntegrationRecord[];
  acceptedAt?: string;
  createdAt: string;
  updatedAt: string;
}
