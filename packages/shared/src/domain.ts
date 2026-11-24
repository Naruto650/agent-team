import { z } from 'zod';

export const ProjectContextSchema = z.object({
  projectId: z.string().min(1),
  projectRoot: z.string().min(1),
  anchorThreadId: z.string().min(1),
});

export const ThreadRecordSchema = z.object({
  threadId: z.string().min(1),
  parentThreadId: z.string().min(1).nullable(),
  cwd: z.string().min(1),
  projectId: z.string().min(1),
  role: z.enum(['command', 'department', 'team']),
  status: z.enum([
    'created',
    'verified',
    'working',
    'review',
    'done',
    'blocked',
    'orphaned',
  ]),
});

export const TaskTypeSchema = z.enum(['design', 'frontend', 'backend', 'test', 'integration']);

export const TaskPacketSchema = z.object({
  taskId: z.string().min(1),
  workflowId: z.string().min(1),
  department: z.string().min(1),
  team: z.string().min(1),
  type: TaskTypeSchema,
  ownerAgentId: z.string().min(1),
  goal: z.string().min(1),
  inputs: z.array(z.string().min(1)),
  readScope: z.array(z.string().min(1)),
  writeScope: z.array(z.string().min(1)).min(1),
  dependencies: z.array(z.string().min(1)),
  contracts: z.array(z.string().min(1)),
  deliverable: z.string().min(1),
  acceptance: z.array(z.string().min(1)).min(1),
  evidenceRequired: z.array(z.string().min(1)).min(1),
  retryBudget: z.number().int().min(0).max(5),
});

export const ConsistencyContractSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['design', 'api', 'data', 'dependency']),
  version: z.string().min(1),
  owner: z.string().min(1),
  content: z.record(z.string(), z.unknown()),
});

export const ReviewCriterionSchema = z.object({
  id: z.string().min(1),
  passed: z.boolean(),
  evidence: z.string().min(1),
});

export const ReviewDecisionSchema = z.object({
  reviewId: z.string().min(1),
  workflowId: z.string().min(1),
  taskId: z.string().min(1),
  scope: z.enum(['team', 'department', 'final']),
  targetId: z.string().min(1),
  reviewerAgentId: z.string().min(1),
  producerAgentIds: z.array(z.string().min(1)).min(1),
  result: z.enum(['passed', 'failed']),
  criteria: z.array(ReviewCriterionSchema).min(1),
  reason: z.string().min(1),
  reworkOwner: z.string().min(1).optional(),
  reworkInstruction: z.string().min(1).optional(),
  attempt: z.number().int().min(0),
  createdAt: z.string().min(1),
}).superRefine((value, context) => {
  if (value.producerAgentIds.includes(value.reviewerAgentId)) {
    context.addIssue({ code: 'custom', message: 'reviewer cannot be a producer' });
  }
  if (value.result === 'failed' && (!value.reworkOwner || !value.reworkInstruction)) {
    context.addIssue({ code: 'custom', message: 'failed review requires rework owner and instruction' });
  }
  if (value.result === 'passed' && value.criteria.some((criterion) => !criterion.passed)) {
    context.addIssue({ code: 'custom', message: 'passed review requires all criteria to pass' });
  }
});

export const EvidenceRecordSchema = z.object({
  evidenceId: z.string().min(1),
  workflowId: z.string().min(1),
  taskId: z.string().min(1),
  kind: z.enum(['changed-files', 'test', 'build', 'screenshot', 'trace', 'decision']),
  reference: z.string().min(1),
  summary: z.string().min(1),
  createdAt: z.string().min(1),
});

export const IntegrationRecordSchema = z.object({
  integrationId: z.string().min(1),
  workflowId: z.string().min(1),
  scope: z.enum(['department', 'project']),
  targetId: z.string().min(1),
  inputs: z.array(z.string().min(1)).min(1),
  result: z.enum(['completed', 'failed']),
  conflicts: z.array(z.string()),
  evidence: z.array(z.string().min(1)).min(1),
  notes: z.string().min(1),
  createdAt: z.string().min(1),
});

export const HandoffSchema = z.object({
  taskId: z.string().min(1),
  workflowId: z.string().min(1),
  threadId: z.string().min(1),
  status: z.enum(['completed', 'failed', 'blocked']),
  summary: z.string().min(1),
  changedFiles: z.array(z.string().min(1)),
  commands: z.array(z.string()),
  evidence: z.array(z.string()),
  decisions: z.array(z.string()),
  risks: z.array(z.string()),
  next: z.string().min(1),
  completedAt: z.string().min(1),
  agentArts: z.object({
    agentId: z.string().optional(),
    runtimeId: z.string().optional(),
    traceId: z.string().optional(),
    model: z.string().optional(),
    usage: z.record(z.string(), z.number()).optional(),
  }).optional(),
});

export const WorkflowEventSchema = z.object({
  eventId: z.string().min(1),
  type: z.string().min(1),
  ts: z.string().min(1),
  workflowId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
});

export type ProjectContext = z.infer<typeof ProjectContextSchema>;
export type ThreadRecord = z.infer<typeof ThreadRecordSchema>;
export type TaskPacket = z.infer<typeof TaskPacketSchema>;
export type ConsistencyContract = z.infer<typeof ConsistencyContractSchema>;
export type ReviewDecision = z.infer<typeof ReviewDecisionSchema>;
export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;
export type IntegrationRecord = z.infer<typeof IntegrationRecordSchema>;
export type Handoff = z.infer<typeof HandoffSchema>;
export type WorkflowEvent = z.infer<typeof WorkflowEventSchema>;
