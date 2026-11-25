import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  GateReceiptSchema,
  ProjectStateTokenSchema,
  ReviewDecisionV2Schema,
  StampSchema,
  TaskStateTokenSchema,
  UserAcceptanceRecordSchema,
} from '@agent-team/shared';
import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  GateReceipt,
  IntegrationPlan,
  IntegrationRecordV2,
  IntegrationStamp,
  PlanStamp,
  ProjectStateToken,
  ReviewDecisionV2,
  Stamp,
  TaskStateToken,
  UserAcceptanceRecord,
} from '@agent-team/shared';
import { canonicalJson, sha256Hex } from './canonical-json.js';
import type { V2Store } from '../store/v2-store.js';
import { validateV2Plan } from '../workflow/v2/plan-validator.js';
import type { V2GovernancePlan } from '../workflow/v2/plan-validator.js';
import {
  verifyArtifactStamp,
  verifyIntegrationInputs,
  verifyPlanStamp,
} from './stamps.js';
import type { IntegrationSourceEvidence } from './stamps.js';

export const MIN_AUTHORITY_SECRET_BYTES = 32;
const trustedAuthorities = new WeakSet<object>();
const trustedVerifiers = new WeakSet<object>();
const currentStampVersions = new Map<string, { body: string; status: string }>();

function stampRegistryKey(stamp: Stamp): string {
  return `${stamp.issuerKeyId}\0${stamp.stampId}`;
}

function registerCurrentStamp(stamp: Stamp): void {
  const parsed = StampSchema.parse(stamp);
  currentStampVersions.set(stampRegistryKey(parsed), {
    body: canonicalJson(withoutSignature(parsed as unknown as Record<string, unknown>)),
    status: parsed.status,
  });
}

export function isTrustedProofAuthority(value: unknown): boolean {
  return typeof value === 'object' && value !== null && trustedAuthorities.has(value);
}

export function isTrustedEvidenceVerifier(value: unknown): boolean {
  return typeof value === 'object' && value !== null && trustedVerifiers.has(value);
}

export type StampDraft =
  | Omit<PlanStamp, 'issuerKeyId' | 'signature'>
  | Omit<ArtifactStamp, 'issuerKeyId' | 'signature'>
  | Omit<IntegrationStamp, 'issuerKeyId' | 'signature'>;

export interface StampIssuerOptions {
  secret: string;
  issuerKeyId: string;
  governancePlan?: V2GovernancePlan;
}

export interface ReviewAuthorityOptions extends StampIssuerOptions {
  store?: V2Store;
}

export interface ReviewEvidence {
  plan?: ConstructionPlan | IntegrationPlan;
  record?: ConstructionRecord;
  artifact?: Artifact;
  planStamp?: PlanStamp;
  integration?: IntegrationRecordV2;
  integrationPlan?: IntegrationPlan;
  outputArtifact?: Artifact;
  inputStamps?: readonly Stamp[];
  sourceEvidence?: readonly IntegrationSourceEvidence[];
}

export interface StampIssuanceRequest {
  review: ReviewDecisionV2;
  stamp: StampDraft | Stamp;
  evidence?: ReviewEvidence;
  invalidateStampId?: string;
}

export interface ReviewReceiptRequest {
  review: ReviewDecisionV2;
  evidence?: ReviewEvidence;
  invalidateStampId?: string;
}

export interface IssuedReview {
  review: ReviewDecisionV2;
  stamp: Stamp;
  receipt: GateReceipt;
}

export interface TaskStateTokenInput {
  workflowId: string;
  taskId: string;
  taskScope: 'task' | 'department_integration' | 'project_integration';
  state: string;
  attempt: number;
  integrationAttempt?: number;
  exceptionState?: string;
  resumeState?: string;
}

export interface ProjectStateTokenInput {
  workflowId: string;
  projectId: string;
  state: string;
  exceptionState?: string;
  resumeState?: string;
}

export interface EvidenceVerifier {
  verifyStamp(stamp: Stamp): boolean;
  verifyGateReceipt(receipt: GateReceipt): boolean;
  verifyUserAcceptance(record: UserAcceptanceRecord): boolean;
  verifyTaskStateToken(token: TaskStateToken, expected: TaskStateTokenInput): boolean;
  verifyProjectStateToken(token: ProjectStateToken, expected: ProjectStateTokenInput): boolean;
}

export interface TaskGateReceiptInput {
  workflowId: string;
  taskId: string;
  taskScope: 'task' | 'department_integration' | 'project_integration';
  transition: GateReceipt['transition'];
  fromState: string;
  toState: string;
  attempt: number;
  integrationAttempt?: number;
  reviewId?: string;
  reviewHash?: string;
  stampId?: string;
  reviewResult?: 'PASS' | 'FAIL';
  adjudicationId?: string;
  adjudicationHash?: string;
  decision?: 'return_to_plan' | 'resume_execution' | 'continue_integration' | 'cancel';
  actorAgentId?: string;
  receiptId?: string;
  issuedAt?: string;
}

function secretBuffer(secret: string): Buffer {
  const value = Buffer.from(secret, 'utf8');
  if (value.byteLength < MIN_AUTHORITY_SECRET_BYTES) {
    throw new Error(`stamp authority secret must be at least ${MIN_AUTHORITY_SECRET_BYTES} bytes`);
  }
  return value;
}

function signatureFor(secret: Buffer, domain: string, payload: unknown): string {
  return (
    'hmac-sha256:' +
    createHmac('sha256', secret)
      .update(domain, 'utf8')
      .update('\n', 'utf8')
      .update(canonicalJson(payload), 'utf8')
      .digest('hex')
  );
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function withoutSignature(value: Record<string, unknown>): Record<string, unknown> {
  const { signature: _signature, ...rest } = value;
  return rest;
}

function reviewCriteriaCoverage(
  review: ReviewDecisionV2,
  acceptanceKeys: readonly string[],
  label: string,
): void {
  const reviewKeys = new Set(review.criteria.map((criterion) => criterion.criterionId));
  const missing = acceptanceKeys.filter((key) => !reviewKeys.has(key));
  if (missing.length > 0) {
    throw new Error(`${label} PASS review does not cover acceptance keys: ${missing.join(', ')}`);
  }
}

export class StampIssuer {
  protected readonly secret: Buffer;
  readonly issuerKeyId: string;
  protected readonly governancePlan: V2GovernancePlan | undefined;
  readonly verifier: EvidenceVerifier;

  constructor(options: StampIssuerOptions) {
    this.secret = secretBuffer(options.secret);
    this.issuerKeyId = options.issuerKeyId.trim();
    if (!this.issuerKeyId) throw new Error('stamp issuerKeyId is required');
    this.governancePlan = options.governancePlan;
    trustedAuthorities.add(this);
    this.verifier = Object.freeze({
      verifyStamp: (stamp: Stamp) => this.verifyStamp(stamp),
      verifyGateReceipt: (receipt: GateReceipt) => this.verifyGateReceipt(receipt),
      verifyUserAcceptance: (record: UserAcceptanceRecord) => this.verifyUserAcceptance(record),
      verifyTaskStateToken: (token: TaskStateToken, expected: TaskStateTokenInput) =>
        this.verifyTaskStateToken(token, expected),
      verifyProjectStateToken: (token: ProjectStateToken, expected: ProjectStateTokenInput) =>
        this.verifyProjectStateToken(token, expected),
    });
    trustedVerifiers.add(this.verifier);
  }

  signStamp(stamp: StampDraft | Stamp): Stamp {
    const draft = { ...(stamp as unknown as Record<string, unknown>) };
    delete draft.signature;
    delete draft.status;
    delete draft.revokedAt;
    delete draft.invalidatedReason;
    const body = {
      ...draft,
      issuerKeyId: this.issuerKeyId,
      status: 'issued',
      issuedAt:
        typeof (stamp as { issuedAt?: unknown }).issuedAt === 'string'
          ? (stamp as { issuedAt: string }).issuedAt
          : new Date().toISOString(),
      revokedAt: null,
      invalidatedReason: null,
    };
    const signature = signatureFor(this.secret, 'agent-team:v2:stamp', body);
    const signed = StampSchema.parse({ ...body, signature });
    registerCurrentStamp(signed);
    return signed;
  }

  observeStamp(stamp: Stamp): void {
    const parsed = StampSchema.parse(stamp);
    if (!this.verifyStampSignatureOnly(parsed)) {
      throw new Error('cannot observe a stamp with an invalid signature');
    }
    registerCurrentStamp(parsed);
  }

  signStampLifecycle(
    stamp: Stamp,
    status: 'revoked' | 'invalidated',
    details: { revokedAt?: string; invalidatedReason?: string } = {},
  ): Stamp {
    const parsed = StampSchema.parse(stamp);
    const body = {
      ...parsed,
      status,
      revokedAt:
        status === 'revoked' ? (details.revokedAt ?? new Date().toISOString()) : null,
      invalidatedReason:
        status === 'invalidated'
          ? (details.invalidatedReason?.trim() || 'stamp invalidated')
          : null,
    };
    const signature = signatureFor(
      this.secret,
      'agent-team:v2:stamp',
      withoutSignature(body as unknown as Record<string, unknown>),
    );
    const signed = StampSchema.parse({ ...body, signature });
    registerCurrentStamp(signed);
    return signed;
  }

  private verifyStampSignatureOnly(stamp: Stamp): boolean {
    const parsed = StampSchema.safeParse(stamp);
    if (!parsed.success || parsed.data.issuerKeyId !== this.issuerKeyId) return false;
    const expected = signatureFor(
      this.secret,
      'agent-team:v2:stamp',
      withoutSignature(parsed.data as unknown as Record<string, unknown>),
    );
    return safeEqual(expected, parsed.data.signature);
  }

  verifyStamp(stamp: Stamp): boolean {
    const parsed = StampSchema.safeParse(stamp);
    if (!parsed.success || !this.verifyStampSignatureOnly(parsed.data)) return false;
    const current = currentStampVersions.get(stampRegistryKey(parsed.data));
    if (!current) return false;
    const suppliedBody = canonicalJson(
      withoutSignature(parsed.data as unknown as Record<string, unknown>),
    );
    return current.body === suppliedBody && current.status === parsed.data.status;
  }

  createTaskStateToken(input: TaskStateTokenInput): TaskStateToken {
    const body = {
      tokenId: `ST-TASK-${randomUUID()}`,
      subjectType: 'task' as const,
      workflowId: input.workflowId,
      taskId: input.taskId,
      taskScope: input.taskScope,
      state: input.state,
      attempt: input.attempt,
      ...(input.integrationAttempt !== undefined
        ? { integrationAttempt: input.integrationAttempt }
        : {}),
      ...(input.exceptionState ? { exceptionState: input.exceptionState } : {}),
      ...(input.resumeState ? { resumeState: input.resumeState } : {}),
      issuerKeyId: this.issuerKeyId,
      issuedAt: new Date().toISOString(),
    };
    const signature = signatureFor(this.secret, 'agent-team:v2:state-token', body);
    return TaskStateTokenSchema.parse({ ...body, signature });
  }

  verifyTaskStateToken(token: TaskStateToken, expected: TaskStateTokenInput): boolean {
    const parsed = TaskStateTokenSchema.safeParse(token);
    if (!parsed.success || parsed.data.issuerKeyId !== this.issuerKeyId) return false;
    if (
      parsed.data.workflowId !== expected.workflowId ||
      parsed.data.taskId !== expected.taskId ||
      parsed.data.taskScope !== expected.taskScope ||
      parsed.data.state !== expected.state ||
      parsed.data.attempt !== expected.attempt ||
      parsed.data.integrationAttempt !== expected.integrationAttempt ||
      parsed.data.exceptionState !== expected.exceptionState ||
      parsed.data.resumeState !== expected.resumeState
    ) {
      return false;
    }
    const expectedSignature = signatureFor(
      this.secret,
      'agent-team:v2:state-token',
      withoutSignature(parsed.data as unknown as Record<string, unknown>),
    );
    return safeEqual(expectedSignature, parsed.data.signature);
  }

  createProjectStateToken(input: ProjectStateTokenInput): ProjectStateToken {
    const body = {
      tokenId: `ST-PROJECT-${randomUUID()}`,
      subjectType: 'project' as const,
      workflowId: input.workflowId,
      projectId: input.projectId,
      state: input.state,
      ...(input.exceptionState ? { exceptionState: input.exceptionState } : {}),
      ...(input.resumeState ? { resumeState: input.resumeState } : {}),
      issuerKeyId: this.issuerKeyId,
      issuedAt: new Date().toISOString(),
    };
    const signature = signatureFor(this.secret, 'agent-team:v2:state-token', body);
    return ProjectStateTokenSchema.parse({ ...body, signature });
  }

  verifyProjectStateToken(token: ProjectStateToken, expected: ProjectStateTokenInput): boolean {
    const parsed = ProjectStateTokenSchema.safeParse(token);
    if (!parsed.success || parsed.data.issuerKeyId !== this.issuerKeyId) return false;
    if (
      parsed.data.workflowId !== expected.workflowId ||
      parsed.data.projectId !== expected.projectId ||
      parsed.data.state !== expected.state ||
      parsed.data.exceptionState !== expected.exceptionState ||
      parsed.data.resumeState !== expected.resumeState
    ) {
      return false;
    }
    const expectedSignature = signatureFor(
      this.secret,
      'agent-team:v2:state-token',
      withoutSignature(parsed.data as unknown as Record<string, unknown>),
    );
    return safeEqual(expectedSignature, parsed.data.signature);
  }

  createGateReceipt(input: TaskGateReceiptInput): GateReceipt {
    const body = {
      receiptId: input.receiptId ?? `GR-${randomUUID()}`,
      issuerKeyId: this.issuerKeyId,
      subjectType: 'task' as const,
      workflowId: input.workflowId,
      taskId: input.taskId,
      taskScope: input.taskScope,
      transition: input.transition,
      fromState: input.fromState,
      toState: input.toState,
      attempt: input.attempt,
      ...(input.integrationAttempt !== undefined
        ? { integrationAttempt: input.integrationAttempt }
        : {}),
      ...(input.reviewId ? { reviewId: input.reviewId } : {}),
      ...(input.reviewHash ? { reviewHash: input.reviewHash } : {}),
      ...(input.stampId ? { stampId: input.stampId } : {}),
      ...(input.reviewResult ? { reviewResult: input.reviewResult } : {}),
      ...(input.adjudicationId ? { adjudicationId: input.adjudicationId } : {}),
      ...(input.adjudicationHash ? { adjudicationHash: input.adjudicationHash } : {}),
      ...(input.decision ? { decision: input.decision } : {}),
      ...(input.actorAgentId ? { actorAgentId: input.actorAgentId } : {}),
      issuedAt: input.issuedAt ?? new Date().toISOString(),
    };
    const signature = signatureFor(this.secret, 'agent-team:v2:gate-receipt', body);
    return GateReceiptSchema.parse({ ...body, signature });
  }

  verifyGateReceipt(receipt: GateReceipt): boolean {
    const parsed = GateReceiptSchema.safeParse(receipt);
    if (!parsed.success || parsed.data.issuerKeyId !== this.issuerKeyId) return false;
    const expected = signatureFor(
      this.secret,
      'agent-team:v2:gate-receipt',
      withoutSignature(parsed.data as unknown as Record<string, unknown>),
    );
    return safeEqual(expected, parsed.data.signature);
  }

  createUserAcceptance(input: {
    accepted: boolean;
    evidence: string;
    workflowId: string;
    projectArtifactHash: string;
    commanderAgentId?: string;
  }): UserAcceptanceRecord {
    const approvedCommanderAgentId = this.governancePlan?.organization.commanderAgentId;
    const commanderAgentId = input.commanderAgentId ?? approvedCommanderAgentId;
    if (!commanderAgentId) {
      throw new Error('user acceptance requires the approved organization commander');
    }
    if (approvedCommanderAgentId && commanderAgentId !== approvedCommanderAgentId) {
      throw new Error('user acceptance commander is not the approved organization commander');
    }
    const body = {
      accepted: input.accepted,
      evidence: input.evidence,
      commanderAgentId,
      workflowId: input.workflowId,
      projectArtifactHash: input.projectArtifactHash,
      issuerKeyId: this.issuerKeyId,
    };
    const signature = signatureFor(this.secret, 'agent-team:v2:user-acceptance', body);
    return UserAcceptanceRecordSchema.parse({ ...body, signature });
  }

  verifyUserAcceptance(record: UserAcceptanceRecord): boolean {
    const parsed = UserAcceptanceRecordSchema.safeParse(record);
    if (!parsed.success || parsed.data.issuerKeyId !== this.issuerKeyId) return false;
    if (
      this.governancePlan &&
      parsed.data.commanderAgentId !== this.governancePlan.organization.commanderAgentId
    ) {
      return false;
    }
    const expected = signatureFor(
      this.secret,
      'agent-team:v2:user-acceptance',
      withoutSignature(parsed.data as unknown as Record<string, unknown>),
    );
    return safeEqual(expected, parsed.data.signature);
  }
}

export class ReviewAuthority extends StampIssuer {
  private readonly store: V2Store | undefined;

  constructor(options: ReviewAuthorityOptions) {
    if (options.governancePlan) {
      const planValidation = validateV2Plan(options.governancePlan);
      if (!planValidation.valid) {
        throw new Error(`review authority requires a valid governance plan: ${planValidation.errors.join('; ')}`);
      }
    }
    super(options);
    this.store = options.store;
    this.store?.attachStampIssuer(this);
  }

  private approvedPlanReviewer(plan: ConstructionPlan | IntegrationPlan): string {
    const governancePlan = this.governancePlan;
    if (!governancePlan) throw new Error('review authority requires the approved governance plan');
    if ('level' in plan) {
      const arrangement = governancePlan.reviewArrangements.find(
        (candidate) => candidate.productionAgentId === plan.agentId,
      );
      if (!arrangement) throw new Error(`no approved review arrangement for ${plan.agentId}`);
      return arrangement.planReviewerAgentId;
    }
    const arrangement = governancePlan.integrations.find(
      (candidate) => candidate.taskId === plan.taskId && candidate.scope === plan.scope,
    );
    if (!arrangement) throw new Error(`no approved integration plan arrangement for ${plan.taskId}`);
    return arrangement.planReviewerAgentId;
  }

  private approvedArtifactReviewer(plan: ConstructionPlan | IntegrationPlan): string {
    const governancePlan = this.governancePlan;
    if (!governancePlan) throw new Error('review authority requires the approved governance plan');
    if ('level' in plan) {
      const arrangement = governancePlan.reviewArrangements.find(
        (candidate) => candidate.productionAgentId === plan.agentId,
      );
      if (!arrangement) throw new Error(`no approved artifact review arrangement for ${plan.agentId}`);
      return arrangement.artifactReviewerAgentId;
    }
    const arrangement = governancePlan.integrations.find(
      (candidate) => candidate.taskId === plan.taskId && candidate.scope === plan.scope,
    );
    if (!arrangement) throw new Error(`no approved integration artifact arrangement for ${plan.taskId}`);
    return arrangement.artifactReviewerAgentId;
  }

  private requireMatchedReviewer(review: ReviewDecisionV2, expected: string): void {
    if (review.reviewerAgentId !== expected) {
      throw new Error(
        `reviewer ${review.reviewerAgentId} is not the exact approved arrangement ${expected}`,
      );
    }
  }

  private validateReviewCriteria(
    review: ReviewDecisionV2,
    plan: ConstructionPlan | IntegrationPlan,
  ): void {
    if (`sha256:${sha256Hex(review.criteria)}` !== review.criteriaHash) {
      throw new Error('review criteriaHash does not match its structured criteria');
    }
    if ('level' in plan) {
      if (`sha256:${sha256Hex(plan.criteria)}` !== plan.criteriaHash) {
        throw new Error('plan criteriaHash does not match its structured criteria');
      }
      reviewCriteriaCoverage(review, Object.keys(plan.acceptanceMap), `plan ${plan.planId}`);
      return;
    }
    if (`sha256:${sha256Hex(plan.criteria)}` !== plan.criteriaHash) {
      throw new Error('integration plan criteriaHash does not match its structured criteria');
    }
    reviewCriteriaCoverage(
      review,
      plan.criteria.map((criterion) => criterion.criterionId),
      `integration plan ${plan.planId}`,
    );
  }

  private requirePlanBinding(
    review: ReviewDecisionV2,
    plan: ConstructionPlan | IntegrationPlan,
  ): void {
    if ('level' in plan) {
      const expectedReviewScope =
        plan.level === 'commander' ? 'commander' : plan.level === 'department' ? 'department' : 'team';
      if (review.workflowId !== plan.workflowId) throw new Error('plan review workflowId does not match plan');
      if (review.taskId !== plan.taskId) throw new Error('plan review taskId does not match plan');
      if (review.targetId !== plan.planId) throw new Error('plan review targetId does not match plan');
      if (review.taskScope !== 'task') throw new Error('construction plan review requires task scope');
      if (review.reviewScope !== expectedReviewScope) throw new Error('plan review scope does not match plan level');
      if (review.attempt !== plan.attempt) throw new Error('plan review attempt does not match plan');
      if (review.integrationAttempt !== undefined) throw new Error('construction plan review cannot carry integrationAttempt');
      if (canonicalJson(review.producerAgentIds) !== canonicalJson([plan.agentId])) {
        throw new Error('plan review producers do not match plan owner');
      }
      return;
    }
    const expectedTaskScope =
      plan.scope === 'department' ? 'department_integration' : 'project_integration';
    if (review.workflowId !== plan.workflowId) throw new Error('integration plan review workflowId does not match plan');
    if (review.taskId !== plan.taskId) throw new Error('integration plan review taskId does not match plan');
    if (review.targetId !== plan.planId) throw new Error('integration plan review targetId does not match plan');
    if (review.taskScope !== expectedTaskScope) throw new Error('integration plan review taskScope does not match plan');
    if (review.reviewScope !== expectedTaskScope) throw new Error('integration plan review reviewScope does not match plan');
    if (review.attempt !== plan.taskAttempt) throw new Error('integration plan review attempt does not match taskAttempt');
    if (review.integrationAttempt !== plan.attempt) throw new Error('integration plan review integrationAttempt does not match plan attempt');
    if (canonicalJson(review.producerAgentIds) !== canonicalJson([plan.agentId])) {
      throw new Error('integration plan review producers do not match integrator');
    }
  }

  private requireArtifactBinding(review: ReviewDecisionV2, evidence: ReviewEvidence): void {
    if (!evidence.plan || !('level' in evidence.plan)) {
      throw new Error('artifact review requires the approved construction plan');
    }
    if (!evidence.artifact || !evidence.record) {
      throw new Error('artifact review requires the actual artifact and construction record');
    }
    const plan = evidence.plan;
    const artifact = evidence.artifact;
    const record = evidence.record;
    const expectedReviewScope =
      plan.level === 'commander' ? 'commander' : plan.level === 'department' ? 'department' : 'team';
    if (review.workflowId !== plan.workflowId) throw new Error('artifact review workflowId does not match plan');
    if (review.taskId !== plan.taskId) throw new Error('artifact review taskId does not match plan');
    if (review.targetId !== artifact.artifactId) throw new Error('artifact review targetId does not match artifact');
    if (review.taskScope !== 'task') throw new Error('artifact review requires task scope');
    if (review.reviewScope !== expectedReviewScope) throw new Error('artifact review scope does not match plan level');
    if (review.attempt !== artifact.attempt) throw new Error('artifact review attempt does not match artifact');
    if (review.integrationAttempt !== undefined) throw new Error('artifact review cannot carry integrationAttempt');
    if (canonicalJson(review.producerAgentIds) !== canonicalJson([artifact.producerAgentId])) {
      throw new Error('artifact review producers do not match artifact producer');
    }
    if (
      artifact.taskId !== plan.taskId ||
      record.taskId !== plan.taskId ||
      record.planId !== plan.planId ||
      record.agentId !== artifact.producerAgentId ||
      record.attempt !== artifact.attempt
    ) {
      throw new Error('artifact review evidence identities are inconsistent');
    }
  }

  private requireIntegrationBinding(review: ReviewDecisionV2, evidence: ReviewEvidence): void {
    if (!evidence.integrationPlan || !evidence.integration || !evidence.outputArtifact) {
      throw new Error('integration review requires integration plan, record and output artifact');
    }
    const plan = evidence.integrationPlan;
    const integration = evidence.integration;
    const expectedTaskScope =
      integration.scope === 'department' ? 'department_integration' : 'project_integration';
    if (review.workflowId !== plan.workflowId || review.workflowId !== integration.workflowId) {
      throw new Error('integration review workflowId does not match integration evidence');
    }
    if (review.taskId !== plan.taskId || review.taskId !== integration.taskId) {
      throw new Error('integration review taskId does not match integration evidence');
    }
    if (review.targetId !== integration.outputArtifactId) {
      throw new Error('integration review targetId does not match integration output');
    }
    if (review.taskScope !== expectedTaskScope || review.reviewScope !== expectedTaskScope) {
      throw new Error('integration review scope does not match integration task');
    }
    if (review.attempt !== integration.taskAttempt) throw new Error('integration review attempt does not match taskAttempt');
    if (review.integrationAttempt !== integration.integrationAttempt) {
      throw new Error('integration review integrationAttempt does not match integration record');
    }
    if (canonicalJson(review.producerAgentIds) !== canonicalJson([integration.integratorAgentId])) {
      throw new Error('integration review producers do not match integrator');
    }
    if (
      plan.planId !== integration.planId ||
      plan.integrationId !== integration.integrationId ||
      plan.taskId !== integration.taskId ||
      plan.scope !== integration.scope ||
      plan.targetId !== integration.targetId ||
      plan.taskAttempt !== integration.taskAttempt ||
      plan.attempt !== integration.integrationAttempt ||
      plan.agentId !== integration.integratorAgentId ||
      evidence.outputArtifact.artifactId !== integration.outputArtifactId ||
      evidence.outputArtifact.producerAgentId !== integration.integratorAgentId
    ) {
      throw new Error('integration review evidence identities are inconsistent');
    }
  }

  private async validateReviewer(
    review: ReviewDecisionV2,
    evidence: ReviewEvidence,
  ): Promise<ConstructionPlan | IntegrationPlan> {
    if (review.stage === 'plan') {
      const plan =
        evidence.plan ??
        evidence.integrationPlan ??
        (this.store ? await this.store.readPlan(review.targetId) : null) ??
        (this.store ? await this.store.readIntegrationPlan(review.targetId) : null);
      if (!plan) throw new Error('plan review requires actual plan evidence');
      this.requirePlanBinding(review, plan);
      this.requireMatchedReviewer(review, this.approvedPlanReviewer(plan));
      return plan;
    }
    if (review.stage === 'artifact') {
      this.requireArtifactBinding(review, evidence);
      this.requireMatchedReviewer(review, this.approvedArtifactReviewer(evidence.plan!));
      return evidence.plan!;
    }
    this.requireIntegrationBinding(review, evidence);
    this.requireMatchedReviewer(review, this.approvedArtifactReviewer(evidence.integrationPlan!));
    return evidence.integrationPlan!;
  }

  private bindStampToReview(review: ReviewDecisionV2, stamp: Stamp): void {
    if (stamp.reviewId !== review.reviewId) throw new Error('stamp reviewId does not match review');
    if (stamp.workflowId !== review.workflowId) throw new Error('stamp workflowId does not match review');
    if (stamp.taskId !== review.taskId) throw new Error('stamp taskId does not match review');
    if (stamp.taskScope !== review.taskScope) throw new Error('stamp taskScope does not match review');
    if (stamp.reviewScope !== review.reviewScope) throw new Error('stamp reviewScope does not match review');
    if (stamp.targetId !== review.targetId) throw new Error('stamp targetId does not match review');
    if (stamp.reviewerAgentId !== review.reviewerAgentId) {
      throw new Error('stamp reviewer does not match review');
    }
    if (canonicalJson(stamp.producerAgentIds) !== canonicalJson(review.producerAgentIds)) {
      throw new Error('stamp producers do not match review');
    }
    const expectedStampAttempt =
      review.stage === 'integration' ? review.integrationAttempt : review.attempt;
    if (!expectedStampAttempt || stamp.attempt !== expectedStampAttempt) {
      throw new Error('stamp attempt does not match the reviewed revision');
    }
    if (stamp.criteriaHash !== review.criteriaHash) {
      throw new Error('stamp criteriaHash does not match review');
    }
    if (!stamp.criteriaPassed) throw new Error('stamp criteriaPassed must be true');
  }

  private validateSignedStamp(stamp: Stamp, evidence: ReviewEvidence): void {
    const options = { verifySignature: (candidate: Stamp) => this.verifyStamp(candidate) };
    if (stamp.stampType === 'PlanStamp') {
      if (!evidence.plan) throw new Error('PlanStamp issuance requires plan evidence');
      const verification = verifyPlanStamp(evidence.plan, stamp, options);
      if (!verification.valid) throw new Error(verification.reason);
      return;
    }
    if (stamp.stampType === 'ArtifactStamp') {
      if (
        !evidence.artifact ||
        !evidence.plan ||
        !('level' in evidence.plan) ||
        !evidence.record ||
        !evidence.planStamp
      ) {
        throw new Error('ArtifactStamp issuance requires artifact, construction plan, record and PlanStamp evidence');
      }
      const verification = verifyArtifactStamp(
        evidence.artifact,
        evidence.plan,
        evidence.record,
        stamp,
        evidence.planStamp,
        options,
      );
      if (!verification.valid) throw new Error(verification.reason);
      return;
    }
    if (
      !evidence.integration ||
      !evidence.integrationPlan ||
      !evidence.outputArtifact ||
      !evidence.planStamp ||
      !evidence.inputStamps ||
      !evidence.sourceEvidence
    ) {
      throw new Error('IntegrationStamp issuance requires plan, record, artifact, PlanStamp, input stamps and source evidence');
    }
    const verification = verifyIntegrationInputs(
      {
        integration: evidence.integration,
        plan: evidence.integrationPlan,
        outputArtifact: evidence.outputArtifact,
        planStamp: evidence.planStamp,
        stamp,
        inputStamps: evidence.inputStamps,
        sourceEvidence: evidence.sourceEvidence,
      },
      options,
    );
    if (!verification.valid) throw new Error(verification.reason);
  }

  async submitReviewAndIssueStamp(request: StampIssuanceRequest): Promise<IssuedReview> {
    const review = ReviewDecisionV2Schema.parse(request.review);
    if (review.result !== 'PASS') {
      throw new Error('a FAIL review cannot issue a PASS stamp');
    }
    const evidence = request.evidence ?? {};
    const plan = await this.validateReviewer(review, evidence);
    this.validateReviewCriteria(review, plan);
    const signed = this.signStamp(request.stamp);
    this.bindStampToReview(review, signed);
    this.validateSignedStamp(signed, evidence);

    if (this.store) {
      await this.store.commitReviewAndStamp(review, signed, {
        ...(request.invalidateStampId ? { invalidateStampId: request.invalidateStampId } : {}),
      });
    }

    const fromState =
      review.stage === 'plan'
        ? review.taskScope === 'task'
          ? 'plan_reviewing'
          : 'integration_plan_reviewing'
        : review.stage === 'artifact'
          ? 'artifact_reviewing'
          : 'integration_artifact_reviewing';
    const toState =
      review.stage === 'plan'
        ? review.taskScope === 'task'
          ? 'plan_approved'
          : 'integration_approved'
        : review.stage === 'artifact'
          ? 'artifact_approved'
          : 'integration_approved_stamped';

    return {
      review,
      stamp: signed,
      receipt: this.createGateReceipt({
        workflowId: review.workflowId,
        taskId: review.taskId,
        taskScope: review.taskScope,
        transition: 'apply_review',
        fromState,
        toState,
        attempt: review.attempt,
        ...(review.integrationAttempt !== undefined
          ? { integrationAttempt: review.integrationAttempt }
          : {}),
        reviewId: review.reviewId,
        reviewHash: `sha256:${sha256Hex(review)}`,
        stampId: signed.stampId,
        reviewResult: 'PASS',
        actorAgentId: review.reviewerAgentId,
      }),
    };
  }

  async submitReviewForReceipt(request: ReviewReceiptRequest): Promise<{
    review: ReviewDecisionV2;
    receipt: GateReceipt;
  }> {
    const review = ReviewDecisionV2Schema.parse(request.review);
    const evidence = request.evidence ?? {};
    const plan = await this.validateReviewer(review, evidence);
    this.validateReviewCriteria(review, plan);
    const fromState =
      review.stage === 'plan'
        ? review.taskScope === 'task'
          ? 'plan_reviewing'
          : 'integration_plan_reviewing'
        : review.stage === 'artifact'
          ? 'artifact_reviewing'
          : 'integration_artifact_reviewing';
    const passedState =
      review.stage === 'plan'
        ? review.taskScope === 'task'
          ? 'plan_approved'
          : 'integration_approved'
        : review.stage === 'artifact'
          ? 'artifact_approved'
          : 'integration_approved_stamped';
    const receipt = this.createGateReceipt({
      workflowId: review.workflowId,
      taskId: review.taskId,
      taskScope: review.taskScope,
      transition: 'apply_review',
      fromState,
      toState: review.result === 'PASS' ? passedState : 'rework_required',
      attempt: review.attempt,
      ...(review.integrationAttempt !== undefined
        ? { integrationAttempt: review.integrationAttempt }
        : {}),
      reviewId: review.reviewId,
      reviewHash: `sha256:${sha256Hex(review)}`,
      reviewResult: review.result,
      actorAgentId: review.reviewerAgentId,
    });
    if (this.store) {
      await this.store.writeReview(review);
      if (request.invalidateStampId) {
        await this.store.invalidateStamp(
          request.invalidateStampId,
          `superseded by ${review.reviewId}`,
        );
      }
    }
    return { review, receipt };
  }
}




