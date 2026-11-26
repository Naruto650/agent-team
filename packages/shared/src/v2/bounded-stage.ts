import { z } from 'zod';
import { HashSchema, ReviewScopeSchema, TaskOperationScopeSchema } from './artifacts.js';

const IdentifierSchema = z.string().trim().min(1);
const StageTokenSchema = z.string().trim().min(16);

export const AGENTARTS_STREAM_LIMIT_SECONDS = 900;
export const BOUNDED_STAGE_TARGET_SECONDS = 720;

export const BOUNDED_STAGE_KINDS = [
  'team_plan_review',
  'team_execute_artifact_review',
  'department_integration_review',
  'project_assembly_final_validation',
] as const;

export const BOUNDED_STAGE_STATUSES = [
  'planned',
  'running',
  'reviewing',
  'sealed',
  'retry_required',
  'blocked',
  'failed_transport',
  'failed_validation',
  'invalid',
] as const;

export const BOUNDED_STAGE_GATE_TOKENS = [
  '__GATE_PASS__',
  '__GATE_RETRY__',
  '__GATE_BLOCKED__',
  '__GATE_INVALID__',
] as const;

export type BoundedStageKind = (typeof BOUNDED_STAGE_KINDS)[number];
export type BoundedStageStatus = (typeof BOUNDED_STAGE_STATUSES)[number];
export type BoundedStageGateToken = (typeof BOUNDED_STAGE_GATE_TOKENS)[number];

export const BoundedStageScopeSchema = z
  .object({
    departmentId: IdentifierSchema.nullable(),
    teamIds: z.array(IdentifierSchema),
  })
  .strict();

export const BoundedStageEnvelopeSchema = z
  .object({
    schemaVersion: z.literal('agent-team-bounded-stage/v1'),
    workflowId: IdentifierSchema,
    projectId: IdentifierSchema,
    stageId: IdentifierSchema,
    stageOrder: z.number().int().min(1).max(4),
    stageKind: z.enum(BOUNDED_STAGE_KINDS),
    taskScope: TaskOperationScopeSchema,
    reviewScope: ReviewScopeSchema,
    scope: BoundedStageScopeSchema,
    producerAgentIds: z.array(IdentifierSchema).min(1),
    reviewerAgentIds: z.array(IdentifierSchema).min(1),
    failureOwnerAgentId: IdentifierSchema,
    predecessorStageToken: StageTokenSchema.nullable(),
    nextStageToken: StageTokenSchema.nullable(),
    inputHashes: z.array(HashSchema).min(1),
    planStampIds: z.array(IdentifierSchema),
    artifactStampIds: z.array(IdentifierSchema),
    integrationStampIds: z.array(IdentifierSchema),
    gateToken: z.enum(BOUNDED_STAGE_GATE_TOKENS),
    gateReceiptId: IdentifierSchema.nullable(),
    status: z.enum(BOUNDED_STAGE_STATUSES),
    stageAttempt: z.number().int().min(1),
    stageRetryBudget: z.number().int().min(0).max(10),
    maxWallClockSeconds: z.number().int().min(1).max(AGENTARTS_STREAM_LIMIT_SECONDS - 1),
    observedWallClockSeconds: z.number().min(0).nullable(),
    timedOut: z.boolean(),
    platformRunRef: IdentifierSchema.nullable(),
    agentOpsTraceId: IdentifierSchema.nullable(),
  })
  .strict()
  .superRefine((stage, context) => {
    const expectedKindByOrder: Record<number, BoundedStageKind> = {
      1: 'team_plan_review',
      2: 'team_execute_artifact_review',
      3: 'department_integration_review',
      4: 'project_assembly_final_validation',
    };
    if (expectedKindByOrder[stage.stageOrder] !== stage.stageKind) {
      context.addIssue({
        code: 'custom',
        path: ['stageKind'],
        message: 'stageOrder and stageKind violate the fixed bounded-stage sequence',
      });
    }
    const expectedScopeByKind: Partial<
      Record<BoundedStageKind, { taskScope: string; reviewScope: string }>
    > = {
      team_plan_review: { taskScope: 'task', reviewScope: 'team' },
      team_execute_artifact_review: { taskScope: 'task', reviewScope: 'team' },
      department_integration_review: {
        taskScope: 'department_integration',
        reviewScope: 'department_integration',
      },
      project_assembly_final_validation: {
        taskScope: 'project_integration',
        reviewScope: 'project_integration',
      },
    };
    const expectedScope = expectedScopeByKind[stage.stageKind];
    if (
      expectedScope &&
      (stage.taskScope !== expectedScope.taskScope || stage.reviewScope !== expectedScope.reviewScope)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['reviewScope'],
        message: 'taskScope/reviewScope do not match the stage kind',
      });
    }
    if (new Set(stage.producerAgentIds).size !== stage.producerAgentIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['producerAgentIds'],
        message: 'producer agent IDs must be unique',
      });
    }
    if (new Set(stage.reviewerAgentIds).size !== stage.reviewerAgentIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['reviewerAgentIds'],
        message: 'reviewer agent IDs must be unique',
      });
    }
    for (const [field, values] of [
      ['planStampIds', stage.planStampIds],
      ['artifactStampIds', stage.artifactStampIds],
      ['integrationStampIds', stage.integrationStampIds],
    ] as const) {
      if (new Set(values).size !== values.length) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'stamp IDs must be unique',
        });
      }
    }
    const producerIds = new Set(stage.producerAgentIds);
    if (stage.producerAgentIds.some((agentId) => stage.reviewerAgentIds.includes(agentId))) {
      context.addIssue({
        code: 'custom',
        path: ['reviewerAgentIds'],
        message: 'reviewer agents must be independent from producer agents',
      });
    }
    if (!producerIds.has(stage.failureOwnerAgentId)) {
      context.addIssue({
        code: 'custom',
        path: ['failureOwnerAgentId'],
        message: 'failure owner must be one of the original producer agents',
      });
    }
    if (stage.stageOrder === 1 && stage.predecessorStageToken !== null) {
      context.addIssue({
        code: 'custom',
        path: ['predecessorStageToken'],
        message: 'first stage cannot have a predecessor token',
      });
    }
    if (stage.stageOrder > 1 && stage.predecessorStageToken === null) {
      context.addIssue({
        code: 'custom',
        path: ['predecessorStageToken'],
        message: 'later stages require a predecessor token',
      });
    }
    if (stage.maxWallClockSeconds >= AGENTARTS_STREAM_LIMIT_SECONDS) {
      context.addIssue({
        code: 'custom',
        path: ['maxWallClockSeconds'],
        message: 'stage wall-clock budget must remain below the AgentArts stream limit',
      });
    }
    if (stage.timedOut && stage.status !== 'failed_transport') {
      context.addIssue({
        code: 'custom',
        path: ['timedOut'],
        message: 'a timed-out stage must use failed_transport status',
      });
    }
    if (
      stage.observedWallClockSeconds !== null &&
      stage.observedWallClockSeconds > stage.maxWallClockSeconds
    ) {
      context.addIssue({
        code: 'custom',
        path: ['observedWallClockSeconds'],
        message: 'observed duration exceeds the stage wall-clock budget',
      });
    }
    if (stage.status === 'sealed') {
      if (stage.gateToken !== '__GATE_PASS__') {
        context.addIssue({
          code: 'custom',
          path: ['gateToken'],
          message: 'sealed stage requires __GATE_PASS__',
        });
      }
      if (stage.gateReceiptId === null) {
        context.addIssue({
          code: 'custom',
          path: ['gateReceiptId'],
          message: 'sealed stage requires a gate receipt',
        });
      }
      if (stage.observedWallClockSeconds === null || stage.platformRunRef === null) {
        context.addIssue({
          code: 'custom',
          path: ['platformRunRef'],
          message: 'sealed stage requires observed duration and platform run reference',
        });
      }
      if (stage.stageKind !== 'project_assembly_final_validation' && stage.nextStageToken === null) {
        context.addIssue({
          code: 'custom',
          path: ['nextStageToken'],
          message: 'non-final sealed stage requires a next stage token',
        });
      }
    }
    if (stage.status === 'blocked') {
      if (stage.gateToken !== '__GATE_BLOCKED__') {
        context.addIssue({
          code: 'custom',
          path: ['gateToken'],
          message: 'blocked stage requires __GATE_BLOCKED__',
        });
      }
      if (stage.stageAttempt <= stage.stageRetryBudget + 1) {
        context.addIssue({
          code: 'custom',
          path: ['stageAttempt'],
          message: 'blocked stage requires exhausted retry budget',
        });
      }
    }
    if (stage.status === 'retry_required' && stage.gateToken !== '__GATE_RETRY__') {
      context.addIssue({
        code: 'custom',
        path: ['gateToken'],
        message: 'retry stage requires __GATE_RETRY__',
      });
    }
    if (
      (stage.status === 'invalid' || stage.status === 'failed_validation') &&
      stage.gateToken !== '__GATE_INVALID__'
    ) {
      context.addIssue({
        code: 'custom',
        path: ['gateToken'],
        message: 'invalid/failed-validation stage requires __GATE_INVALID__',
      });
    }
    if (stage.status === 'failed_transport' && stage.gateToken !== '__GATE_INVALID__') {
      context.addIssue({
        code: 'custom',
        path: ['gateToken'],
        message: 'transport failure requires __GATE_INVALID__',
      });
    }
    if (stage.stageKind === 'team_plan_review' && stage.planStampIds.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['planStampIds'],
        message: 'team plan review requires at least one PlanStamp',
      });
    }
    if (stage.stageKind === 'team_execute_artifact_review') {
      if (stage.planStampIds.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['planStampIds'],
          message: 'team execution stage requires the sealed plan stamp',
        });
      }
      if (stage.artifactStampIds.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['artifactStampIds'],
          message: 'team artifact review requires at least one ArtifactStamp',
        });
      }
    }
    if (
      (stage.stageKind === 'department_integration_review' ||
        stage.stageKind === 'project_assembly_final_validation') &&
      stage.integrationStampIds.length === 0
    ) {
      context.addIssue({
        code: 'custom',
        path: ['integrationStampIds'],
        message: 'integration stage requires at least one IntegrationStamp',
      });
    }
  });

export type BoundedStageEnvelope = z.infer<typeof BoundedStageEnvelopeSchema>;
