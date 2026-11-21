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

export const TaskPacketSchema = z.object({
  taskId: z.string().min(1),
  workflowId: z.string().min(1).optional(),
  department: z.string().min(1).optional(),
  team: z.string().min(1).optional(),
  goal: z.string().min(1),
  inputs: z.array(z.string().min(1)).optional(),
  readScope: z.array(z.string().min(1)).optional(),
  writeScope: z.array(z.string().min(1)).min(1),
  acceptance: z.array(z.string().min(1)).min(1),
  mustUse: z.array(z.string().min(1)).optional(),
  mustNotUse: z.array(z.string().min(1)).optional(),
});

export const HandoffSchema = z.object({
  taskId: z.string().min(1),
  threadId: z.string().min(1),
  status: z.enum(['completed', 'failed', 'blocked']),
  changedFiles: z.array(z.string().min(1)),
  commands: z.array(z.string()),
  evidence: z.array(z.string()),
  decisions: z.array(z.string()),
  risks: z.array(z.string()),
  next: z.string().min(1),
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
export type Handoff = z.infer<typeof HandoffSchema>;
export type WorkflowEvent = z.infer<typeof WorkflowEventSchema>;
