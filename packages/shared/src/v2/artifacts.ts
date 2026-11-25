import { z } from 'zod';
import { AgentLevelSchema } from './organization.js';

const IdentifierSchema = z.string().trim().min(1);
const HashSchema = IdentifierSchema;
const TimestampSchema = z.string().trim().min(1);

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
  content: z.unknown().refine((value) => value !== undefined, {
    message: 'artifact content is required',
  }),
});

export type Artifact = z.infer<typeof ArtifactSchema>;

const ReviewCriterionSchema = z.object({
  criterionId: IdentifierSchema,
  passed: z.boolean(),
  evidence: IdentifierSchema,
});

const ReviewStageSchema = z.enum(['plan', 'artifact', 'integration']);
const ReviewResultSchema = z.enum(['PASS', 'FAIL']);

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
    blockedAfterAttempt: z.number().int().min(1).optional(),
    createdAt: TimestampSchema,
  })
  .superRefine((review, context) => {
    if (review.producerAgentIds.includes(review.reviewerAgentId)) {
      context.addIssue({
        code: 'custom',
        path: ['reviewerAgentId'],
        message: 'reviewer cannot be a producer',
      });
    }

    const stageTargetMatches =
      (review.stage === 'plan' && review.targetType === 'plan') ||
      (review.stage === 'artifact' && review.targetType === 'artifact') ||
      (review.stage === 'integration' &&
        (review.targetType === 'department_integration' ||
          review.targetType === 'project_integration'));

    if (!stageTargetMatches) {
      context.addIssue({
        code: 'custom',
        path: ['targetType'],
        message: 'review targetType must match review stage',
      });
    }

    if (review.result === 'PASS') {
      if (review.criteria.some((criterion) => !criterion.passed)) {
        context.addIssue({
          code: 'custom',
          path: ['criteria'],
          message: 'PASS review requires every criterion to pass',
        });
      }
      if (review.reworkOwner || review.reworkInstruction) {
        context.addIssue({
          code: 'custom',
          path: ['reworkOwner'],
          message: 'PASS review cannot require rework',
        });
      }
      return;
    }

    if (!review.reworkOwner || !review.reworkInstruction) {
      context.addIssue({
        code: 'custom',
        path: ['reworkOwner'],
        message: 'FAIL review requires reworkOwner and reworkInstruction',
      });
    }
  });

export type ReviewDecisionV2 = z.infer<typeof ReviewDecisionV2Schema>;

const StampStatusSchema = z.enum(['issued', 'revoked', 'invalidated']);

const stampBaseShape = {
  stampId: IdentifierSchema,
  reviewId: IdentifierSchema,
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
    context.addIssue({
      code: 'custom',
      path: ['reviewerAgentId'],
      message: 'stamp reviewer cannot be a producer',
    });
  }

  if (!stamp.criteriaPassed) {
    context.addIssue({
      code: 'custom',
      path: ['criteriaPassed'],
      message: 'a stamp requires criteriaPassed=true',
    });
  }

  if (stamp.status === 'revoked' && !stamp.revokedAt) {
    context.addIssue({
      code: 'custom',
      path: ['revokedAt'],
      message: 'revoked stamp requires revokedAt',
    });
  }

  if (stamp.status === 'invalidated' && !stamp.invalidatedReason) {
    context.addIssue({
      code: 'custom',
      path: ['invalidatedReason'],
      message: 'invalidated stamp requires invalidatedReason',
    });
  }

  if (stamp.status === 'issued' && (stamp.revokedAt || stamp.invalidatedReason)) {
    context.addIssue({
      code: 'custom',
      path: ['status'],
      message: 'issued stamp cannot carry revocation or invalidation fields',
    });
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
  .superRefine(refineStamp);

export type PlanStamp = z.infer<typeof PlanStampSchema>;

export const ArtifactStampSchema = z
  .object({
    ...stampBaseShape,
    stampType: z.literal('ArtifactStamp'),
    targetType: z.literal('artifact'),
    planHash: HashSchema,
    recordHash: HashSchema,
    planStampId: IdentifierSchema.optional(),
  })
  .superRefine(refineStamp);

export type ArtifactStamp = z.infer<typeof ArtifactStampSchema>;

export const IntegrationStampSchema = z
  .object({
    ...stampBaseShape,
    stampType: z.literal('IntegrationStamp'),
    targetType: z.enum(['department_integration', 'project_integration']),
    planHash: HashSchema,
    recordHash: HashSchema.optional().nullable(),
    inputStampIds: z.array(IdentifierSchema).min(1).optional(),
    sourceHashes: z.array(HashSchema).min(1).optional(),
  })
  .superRefine(refineStamp);

export type IntegrationStamp = z.infer<typeof IntegrationStampSchema>;

export const StampSchema = z.discriminatedUnion('stampType', [
  PlanStampSchema,
  ArtifactStampSchema,
  IntegrationStampSchema,
]);

export type Stamp = z.infer<typeof StampSchema>;

export const IntegrationRecordV2Schema = z.object({
  integrationId: IdentifierSchema,
  workflowId: IdentifierSchema,
  scope: z.enum(['department', 'project']),
  targetId: IdentifierSchema,
  integrationAttempt: z.number().int().min(1),
  integratorAgentId: IdentifierSchema,
  inputStamps: z.array(IdentifierSchema).min(1),
  outputArtifactId: IdentifierSchema,
  reviewStampId: IdentifierSchema,
  status: z.enum(['completed', 'failed']),
  summary: IdentifierSchema,
  evidence: z.array(IdentifierSchema),
  planHash: HashSchema.optional(),
  integrationHash: HashSchema.optional(),
  criteriaHash: HashSchema.optional(),
  sourceHashes: z.array(HashSchema).optional(),
  failureClass: z.enum(['merge_operation', 'source_content', 'source_contract']).optional(),
  sourceAgentId: IdentifierSchema.optional(),
  createdAt: TimestampSchema,
});

export type IntegrationRecordV2 = z.infer<typeof IntegrationRecordV2Schema>;
