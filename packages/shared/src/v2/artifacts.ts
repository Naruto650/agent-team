import { z } from 'zod';
import { AgentLevelSchema } from './organization.js';

const IdentifierSchema = z.string().trim().min(1);
export const HashSchema = z
  .string()
  .regex(/^sha256:[0-9a-f]{64}$/, 'hash must be sha256:<64 lower-case hex characters>');
const TimestampSchema = z.string().trim().min(1);

export function isStrictJsonValue(value: unknown, seen = new WeakSet<object>()): boolean {
  if (value === null) return true;
  if (typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object') return false;
  if (seen.has(value)) return false;

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) {
        if (!(index in value) || !isStrictJsonValue(value[index], seen)) return false;
      }
      return true;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    if (Object.getOwnPropertySymbols(value).length > 0) return false;

    for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
      if (!('value' in descriptor) || !isStrictJsonValue(descriptor.value, seen)) return false;
    }
    return true;
  } finally {
    seen.delete(value);
  }
}

export const StrictJsonValueSchema = z.custom<unknown>(
  (value) => isStrictJsonValue(value),
  'value must be strict JSON: no undefined, non-finite numbers, symbols, functions, cycles, or non-plain objects',
);

export const TaskOperationScopeSchema = z.enum([
  'task',
  'department_integration',
  'project_integration',
]);
export type TaskOperationScope = z.infer<typeof TaskOperationScopeSchema>;

export const ReviewScopeSchema = z.enum([
  'team',
  'department',
  'commander',
  'department_integration',
  'project_integration',
]);
export type ReviewScope = z.infer<typeof ReviewScopeSchema>;

export const PlanStepSchema = z.object({
  stepId: IdentifierSchema,
  description: IdentifierSchema,
  expectedFiles: z.array(IdentifierSchema),
});

export const AcceptanceResultSchema = z.object({
  criterionId: IdentifierSchema,
  passed: z.boolean(),
  evidence: IdentifierSchema,
});

export const AgentArtsTraceSchema = z.object({
  traceId: IdentifierSchema.optional(),
  runId: IdentifierSchema.optional(),
  nodeId: IdentifierSchema.optional(),
  model: IdentifierSchema.optional(),
  usage: z.record(z.string(), z.number()).optional(),
});

export const ConstructionPlanSchema = z.object({
  planId: IdentifierSchema,
  taskId: IdentifierSchema,
  workflowId: IdentifierSchema,
  level: AgentLevelSchema,
  department: IdentifierSchema.nullable(),
  team: IdentifierSchema.nullable(),
  agentId: IdentifierSchema,
  attempt: z.number().int().min(1),
  goal: IdentifierSchema,
  inputs: z.array(IdentifierSchema),
  readScope: z.array(IdentifierSchema),
  writeScope: z.array(IdentifierSchema),
  dependencies: z.array(IdentifierSchema),
  contracts: z.array(IdentifierSchema),
  steps: z.array(PlanStepSchema).min(1),
  expectedFiles: z.array(IdentifierSchema),
  acceptanceMap: z.record(z.string(), z.array(IdentifierSchema).min(1)),
  evidencePlan: z.array(IdentifierSchema),
  risks: z.array(IdentifierSchema),
  criteriaHash: HashSchema,
  retryBudget: z.number().int().min(0),
});

export type ConstructionPlan = z.infer<typeof ConstructionPlanSchema>;

export const ConstructionRecordSchema = z.object({
  recordId: IdentifierSchema,
  planId: IdentifierSchema,
  taskId: IdentifierSchema,
  agentId: IdentifierSchema,
  attempt: z.number().int().min(1),
  status: z.enum(['completed', 'failed', 'blocked']),
  summary: IdentifierSchema,
  changedFiles: z.array(IdentifierSchema),
  commands: z.array(IdentifierSchema),
  evidence: z.array(IdentifierSchema),
  acceptanceResults: z.array(AcceptanceResultSchema),
  deviations: z.array(IdentifierSchema),
  decisions: z.array(IdentifierSchema),
  risks: z.array(IdentifierSchema),
  agentArts: AgentArtsTraceSchema.optional(),
});

export type ConstructionRecord = z.infer<typeof ConstructionRecordSchema>;

export const ArtifactSchema = z.object({
  artifactId: IdentifierSchema,
  taskId: IdentifierSchema,
  producerAgentId: IdentifierSchema,
  level: AgentLevelSchema,
  department: IdentifierSchema.nullable(),
  team: IdentifierSchema.nullable(),
  attempt: z.number().int().min(1),
  contentHash: HashSchema,
  planHash: HashSchema,
  recordHash: HashSchema,
  criteriaHash: HashSchema,
  planStampId: IdentifierSchema,
  planRef: IdentifierSchema,
  recordRef: IdentifierSchema,
  content: StrictJsonValueSchema,
});

export type Artifact = z.infer<typeof ArtifactSchema>;

const ReviewCriterionSchema = z.object({
  criterionId: IdentifierSchema,
  passed: z.boolean(),
  evidence: IdentifierSchema,
});

const ReviewStageSchema = z.enum(['plan', 'artifact', 'integration']);
const ReviewResultSchema = z.enum(['PASS', 'FAIL']);
const FailureClassSchema = z.enum(['merge_operation', 'source_content', 'source_contract']);

const ReviewTargetTypeSchema = z.enum([
  'plan',
  'artifact',
  'department_integration',
  'project_integration',
]);

export const ReviewDecisionV2Schema = z
  .object({
    reviewId: IdentifierSchema,
    workflowId: IdentifierSchema,
    taskId: IdentifierSchema,
    taskScope: TaskOperationScopeSchema,
    reviewScope: ReviewScopeSchema,
    stage: ReviewStageSchema,
    targetType: ReviewTargetTypeSchema,
    targetId: IdentifierSchema,
    reviewerAgentId: IdentifierSchema,
    producerAgentIds: z.array(IdentifierSchema).min(1),
    result: ReviewResultSchema,
    criteria: z.array(ReviewCriterionSchema).min(1),
    reason: IdentifierSchema,
    reworkOwner: IdentifierSchema.optional(),
    reworkInstruction: IdentifierSchema.optional(),
    attempt: z.number().int().min(1),
    integrationAttempt: z.number().int().min(1).optional(),
    failureClass: FailureClassSchema.optional(),
    sourceAgentId: IdentifierSchema.optional(),
    sourceTaskId: IdentifierSchema.optional(),
    blockedAfterAttempt: z.number().int().min(1).optional(),
    createdAt: TimestampSchema,
  })
  .superRefine((review, context) => {
    if (review.producerAgentIds.includes(review.reviewerAgentId)) {
      context.addIssue({ code: 'custom', path: ['reviewerAgentId'], message: 'reviewer cannot be a producer' });
    }

    const stageTargetMatches =
      (review.stage === 'plan' && review.targetType === 'plan') ||
      (review.stage === 'artifact' && review.targetType === 'artifact') ||
      (review.stage === 'integration' &&
        (review.targetType === 'department_integration' ||
          review.targetType === 'project_integration'));
    if (!stageTargetMatches) {
      context.addIssue({ code: 'custom', path: ['targetType'], message: 'review targetType must match review stage' });
    }

    if (review.stage === 'integration') {
      if (review.taskScope === 'task') {
        context.addIssue({ code: 'custom', path: ['taskScope'], message: 'integration reviews require an integration task scope' });
      }
      if (!review.integrationAttempt) {
        context.addIssue({ code: 'custom', path: ['integrationAttempt'], message: 'integration reviews require integrationAttempt' });
      }
      if (review.reviewScope !== 'department_integration' && review.reviewScope !== 'project_integration') {
        context.addIssue({ code: 'custom', path: ['reviewScope'], message: 'integration reviews require an integration review scope' });
      }
    }

    if (review.stage === 'artifact' && review.taskScope !== 'task') {
      context.addIssue({ code: 'custom', path: ['taskScope'], message: 'artifact reviews apply only to production task artifacts' });
    }

    if (review.result === 'PASS') {
      if (review.criteria.some((criterion) => !criterion.passed)) {
        context.addIssue({ code: 'custom', path: ['criteria'], message: 'PASS review requires every criterion to pass' });
      }
      if (review.reworkOwner || review.reworkInstruction) {
        context.addIssue({ code: 'custom', path: ['reworkOwner'], message: 'PASS review cannot require rework' });
      }
      if (review.failureClass || review.sourceAgentId || review.sourceTaskId) {
        context.addIssue({ code: 'custom', path: ['failureClass'], message: 'PASS review cannot carry failure ownership fields' });
      }
      return;
    }

    if (!review.reworkOwner || !review.reworkInstruction) {
      context.addIssue({ code: 'custom', path: ['reworkOwner'], message: 'FAIL review requires reworkOwner and reworkInstruction' });
    }
    if (review.stage !== 'integration') return;

    if (!review.failureClass) {
      context.addIssue({ code: 'custom', path: ['failureClass'], message: 'integration FAIL review requires failureClass' });
    }
    if (!review.sourceAgentId) {
      context.addIssue({ code: 'custom', path: ['sourceAgentId'], message: 'integration FAIL review requires sourceAgentId' });
    }
    if (review.failureClass === 'merge_operation') {
      if (review.reworkOwner && !review.producerAgentIds.includes(review.reworkOwner)) {
        context.addIssue({ code: 'custom', path: ['reworkOwner'], message: 'merge_operation must return to the integration operator' });
      }
      if (review.sourceAgentId && !review.producerAgentIds.includes(review.sourceAgentId)) {
        context.addIssue({ code: 'custom', path: ['sourceAgentId'], message: 'merge_operation sourceAgentId must identify the integration operator' });
      }
    } else if (review.failureClass) {
      if (!review.sourceTaskId) {
        context.addIssue({ code: 'custom', path: ['sourceTaskId'], message: 'source failures require sourceTaskId' });
      }
      if (review.reworkOwner !== review.sourceAgentId) {
        context.addIssue({ code: 'custom', path: ['reworkOwner'], message: 'source failures must return to sourceAgentId' });
      }
    }
  });

export type ReviewDecisionV2 = z.infer<typeof ReviewDecisionV2Schema>;

const StampStatusSchema = z.enum(['issued', 'revoked', 'invalidated']);
const StampDecisionSchema = z.literal('PASS');
const AgentReviewScopeSchema = z.enum(['team', 'department', 'commander']);
const IntegrationTaskScopeSchema = z.enum(['department_integration', 'project_integration']);
const IntegrationReviewScopeSchema = IntegrationTaskScopeSchema;

const stampBaseShape = {
  stampId: IdentifierSchema,
  reviewId: IdentifierSchema,
  taskId: IdentifierSchema,
  taskScope: TaskOperationScopeSchema,
  decision: StampDecisionSchema,
  reviewScope: ReviewScopeSchema,
  targetId: IdentifierSchema,
  targetHash: HashSchema,
  criteriaHash: HashSchema,
  reviewerAgentId: IdentifierSchema,
  producerAgentIds: z.array(IdentifierSchema).min(1),
  attempt: z.number().int().min(1),
  criteriaPassed: z.boolean(),
  status: StampStatusSchema,
  issuedAt: TimestampSchema,
  revokedAt: TimestampSchema.optional().nullable(),
  invalidatedReason: IdentifierSchema.optional().nullable(),
};

type StampBase = z.infer<z.ZodObject<typeof stampBaseShape>>;

function refineStamp(stamp: StampBase, context: z.RefinementCtx): void {
  if (stamp.producerAgentIds.includes(stamp.reviewerAgentId)) {
    context.addIssue({ code: 'custom', path: ['reviewerAgentId'], message: 'stamp reviewer cannot be a producer' });
  }
  if (!stamp.criteriaPassed) {
    context.addIssue({ code: 'custom', path: ['criteriaPassed'], message: 'a stamp requires criteriaPassed=true' });
  }
  if (stamp.status === 'revoked' && !stamp.revokedAt) {
    context.addIssue({ code: 'custom', path: ['revokedAt'], message: 'revoked stamp requires revokedAt' });
  }
  if (stamp.status === 'invalidated' && !stamp.invalidatedReason) {
    context.addIssue({ code: 'custom', path: ['invalidatedReason'], message: 'invalidated stamp requires invalidatedReason' });
  }
  if (stamp.status === 'issued' && (stamp.revokedAt || stamp.invalidatedReason)) {
    context.addIssue({ code: 'custom', path: ['status'], message: 'issued stamp cannot carry revocation or invalidation fields' });
  }
}

export const PlanStampSchema = z
  .object({
    ...stampBaseShape,
    stampType: z.literal('PlanStamp'),
    targetType: z.literal('plan'),
    planHash: HashSchema,
    recordHash: HashSchema.optional().nullable(),
  })
  .superRefine((stamp, context) => {
    refineStamp(stamp, context);
    if (stamp.recordHash != null) {
      context.addIssue({ code: 'custom', path: ['recordHash'], message: 'PlanStamp must be issued before a record exists' });
    }
  });

export type PlanStamp = z.infer<typeof PlanStampSchema>;

export const ArtifactStampSchema = z
  .object({
    ...stampBaseShape,
    stampType: z.literal('ArtifactStamp'),
    targetType: z.literal('artifact'),
    taskScope: z.literal('task'),
    reviewScope: AgentReviewScopeSchema,
    planHash: HashSchema,
    recordHash: HashSchema,
    planStampId: IdentifierSchema,
  })
  .superRefine(refineStamp);

export type ArtifactStamp = z.infer<typeof ArtifactStampSchema>;

export const IntegrationStampSchema = z
  .object({
    ...stampBaseShape,
    stampType: z.literal('IntegrationStamp'),
    targetType: z.enum(['department_integration', 'project_integration']),
    taskScope: IntegrationTaskScopeSchema,
    reviewScope: IntegrationReviewScopeSchema,
    planHash: HashSchema,
    recordHash: HashSchema,
    planStampId: IdentifierSchema,
    inputStampIds: z.array(IdentifierSchema).min(1),
    sourceHashes: z.array(HashSchema).min(1),
  })
  .superRefine((stamp, context) => {
    refineStamp(stamp, context);
    if (stamp.targetType !== stamp.taskScope) {
      context.addIssue({ code: 'custom', path: ['targetType'], message: 'IntegrationStamp targetType must match taskScope' });
    }
    if (stamp.reviewScope !== stamp.taskScope) {
      context.addIssue({ code: 'custom', path: ['reviewScope'], message: 'IntegrationStamp reviewScope must match taskScope' });
    }
    if (new Set(stamp.inputStampIds).size !== stamp.inputStampIds.length) {
      context.addIssue({ code: 'custom', path: ['inputStampIds'], message: 'integration stamp inputStampIds must be unique' });
    }
    if (stamp.sourceHashes.length !== stamp.inputStampIds.length) {
      context.addIssue({ code: 'custom', path: ['sourceHashes'], message: 'integration stamp sourceHashes must align with inputStampIds' });
    }
  });

export type IntegrationStamp = z.infer<typeof IntegrationStampSchema>;

export const StampSchema = z.discriminatedUnion('stampType', [
  PlanStampSchema,
  ArtifactStampSchema,
  IntegrationStampSchema,
]);

export type Stamp = z.infer<typeof StampSchema>;

export const IntegrationPlanSchema = z
  .object({
    planId: IdentifierSchema,
    integrationId: IdentifierSchema,
    taskId: IdentifierSchema,
    workflowId: IdentifierSchema,
    scope: z.enum(['department', 'project']),
    targetId: IdentifierSchema,
    taskAttempt: z.number().int().min(1),
    attempt: z.number().int().min(1),
    agentId: IdentifierSchema,
    objective: IdentifierSchema,
    inputStampIds: z.array(IdentifierSchema).min(1),
    sourceHashes: z.array(HashSchema).min(1),
    criteriaHash: HashSchema,
    createdAt: TimestampSchema,
  })
  .superRefine((plan, context) => {
    if (new Set(plan.inputStampIds).size !== plan.inputStampIds.length) {
      context.addIssue({ code: 'custom', path: ['inputStampIds'], message: 'integration plans require unique inputStampIds' });
    }
    if (plan.sourceHashes.length !== plan.inputStampIds.length) {
      context.addIssue({ code: 'custom', path: ['sourceHashes'], message: 'integration plan sourceHashes must align with inputStampIds' });
    }
  });

export type IntegrationPlan = z.infer<typeof IntegrationPlanSchema>;

export const IntegrationRecordV2Schema = z
  .object({
    integrationId: IdentifierSchema,
    planId: IdentifierSchema,
    planStampId: IdentifierSchema,
    workflowId: IdentifierSchema,
    taskId: IdentifierSchema,
    scope: z.enum(['department', 'project']),
    targetId: IdentifierSchema,
    taskAttempt: z.number().int().min(1),
    integrationAttempt: z.number().int().min(1),
    integratorAgentId: IdentifierSchema,
    inputStamps: z.array(IdentifierSchema).min(1),
    sourceHashes: z.array(HashSchema).min(1),
    outputArtifactId: IdentifierSchema,
    reviewStampId: IdentifierSchema,
    status: z.enum(['completed', 'failed']),
    summary: IdentifierSchema,
    evidence: z.array(IdentifierSchema),
    planHash: HashSchema,
    integrationHash: HashSchema,
    criteriaHash: HashSchema,
    failureClass: FailureClassSchema.optional(),
    sourceAgentId: IdentifierSchema.optional(),
    sourceTaskId: IdentifierSchema.optional(),
    createdAt: TimestampSchema,
  })
  .superRefine((integration, context) => {
    if (new Set(integration.inputStamps).size !== integration.inputStamps.length) {
      context.addIssue({ code: 'custom', path: ['inputStamps'], message: 'integration input stamp IDs must be unique' });
    }
    if (integration.sourceHashes.length !== integration.inputStamps.length) {
      context.addIssue({ code: 'custom', path: ['sourceHashes'], message: 'integration sourceHashes must align with inputStamps' });
    }
    if (integration.status === 'completed' && (integration.failureClass || integration.sourceAgentId || integration.sourceTaskId)) {
      context.addIssue({ code: 'custom', path: ['status'], message: 'completed integration cannot carry failure ownership fields' });
    }
    if (integration.status === 'failed') {
      if (!integration.failureClass) {
        context.addIssue({ code: 'custom', path: ['failureClass'], message: 'failed integration requires failureClass' });
      }
      if (!integration.sourceAgentId) {
        context.addIssue({ code: 'custom', path: ['sourceAgentId'], message: 'failed integration requires sourceAgentId' });
      }
      if (!integration.sourceTaskId) {
        context.addIssue({ code: 'custom', path: ['sourceTaskId'], message: 'failed integration requires sourceTaskId' });
      }
    }
  });

export type IntegrationRecordV2 = z.infer<typeof IntegrationRecordV2Schema>;
