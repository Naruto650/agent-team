import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import {
  ArtifactSchema,
  ConstructionPlanSchema,
  ConstructionRecordSchema,
  DecisionRecordSchema,
  DecisionRequestSchema,
  EscalationSchema,
  IntegrationPlanSchema,
  IntegrationRecordV2Schema,
  PeerCommunicationRecordSchema,
  ReviewDecisionV2Schema,
  StampSchema,
} from '@agent-team/shared';
import type {
  Artifact,
  ConstructionPlan,
  ConstructionRecord,
  DecisionRecord,
  DecisionRequest,
  Escalation,
  IntegrationPlan,
  IntegrationRecordV2,
  PeerCommunicationRecord,
  ReviewDecisionV2,
  Stamp,
} from '@agent-team/shared';
import { canonicalJson, sha256Hex } from '../governance/canonical-json.js';

interface Schema<T> {
  parse(value: unknown): T;
}

export interface RevokeStampOptions {
  revokedAt?: string;
}

export interface StampSignatureVerifier {
  verifyStamp(stamp: Stamp): boolean;
  observeStamp?(stamp: Stamp): void;
  signStampLifecycle?(
    stamp: Stamp,
    status: 'revoked' | 'invalidated',
    details?: { revokedAt?: string; invalidatedReason?: string },
  ): Stamp;
}

const EVIDENCE_DIRECTORIES = {
  plans: 'plans',
  records: 'records',
  artifacts: 'artifacts',
  reviews: 'reviews',
  stamps: 'stamps',
  integrationPlans: 'integration-plans',
  integrations: 'integrations',
  communications: 'communications',
  escalations: 'escalations',
  decisionRequests: 'decision-requests',
  decisions: 'decisions',
} as const;

const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

function normalizeHash(value: string): string {
  const normalized = value.trim().toLowerCase();
  return normalized.startsWith('sha256:')
    ? normalized.slice('sha256:'.length)
    : normalized;
}

function assertSafeIdentifier(value: string, label: string): void {
  if (
    value === '.' ||
    value === '..' ||
    value.endsWith('.') ||
    value.endsWith(' ') ||
    /[\\/\0:*?"<>|]/.test(value) ||
    WINDOWS_RESERVED_NAME.test(value)
  ) {
    throw new Error(`unsafe ${label} identifier: ${value}`);
  }
}

function assertContained(root: string, target: string): void {
  const relativePath = relative(root, target);
  if (
    relativePath === '' ||
    relativePath.startsWith('..') ||
    resolve(root, relativePath) !== resolve(target)
  ) {
    throw new Error(`unsafe storage path outside ${root}: ${target}`);
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function verifyArtifactContentHash(artifact: Artifact): void {
  const actual = sha256Hex(artifact.content);
  if (normalizeHash(artifact.contentHash) !== actual) {
    throw new Error(
      `artifact content hash mismatch for ${artifact.artifactId}: expected ${artifact.contentHash}, computed ${actual}`,
    );
  }
}

/**
 * Versioned evidence store. V2 data lives below the existing project `.team`
 * directory while remaining separate from the V1 workflow files.
 */
export class V2Store {
  readonly teamDir: string;
  readonly v2Dir: string;
  private mutationQueue: Promise<void> = Promise.resolve();
  private stampIssuer?: StampSignatureVerifier;

  constructor(projectRoot: string) {
    this.teamDir = join(resolve(projectRoot), '.team');
    this.v2Dir = join(this.teamDir, 'v2');
  }

  async init(): Promise<void> {
    await mkdir(this.v2Dir, { recursive: true });
    await Promise.all(
      Object.values(EVIDENCE_DIRECTORIES).map((directory) =>
        mkdir(join(this.v2Dir, directory), { recursive: true }),
      ),
    );
  }

  attachStampIssuer(verifier: StampSignatureVerifier): void {
    if (this.stampIssuer && this.stampIssuer !== verifier) {
      throw new Error('a different trusted stamp issuer is already attached');
    }
    this.stampIssuer = verifier;
  }

  async writePlan(plan: ConstructionPlan): Promise<ConstructionPlan> {
    return this.enqueueMutation(async () => {
      const parsed = ConstructionPlanSchema.parse(plan);
      if (parsed.criteriaHash !== `sha256:${sha256Hex(parsed.criteria)}`) {
        throw new Error(`plan criteriaHash does not match criteria: ${parsed.planId}`);
      }
      const existing = await this.readPlan(parsed.planId);
      if (existing) {
        if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
        throw new Error(`plan ${parsed.planId} already exists with different content; plans are immutable`);
      }
      await this.writeJson(EVIDENCE_DIRECTORIES.plans, parsed.planId, parsed, 'plan');
      return parsed;
    });
  }

  async readPlan(planId: string): Promise<ConstructionPlan | null> {
    return this.readJson(EVIDENCE_DIRECTORIES.plans, planId, ConstructionPlanSchema, 'plan');
  }

  async writeRecord(record: ConstructionRecord): Promise<ConstructionRecord> {
    return this.enqueueMutation(async () => {
      const parsed = ConstructionRecordSchema.parse(record);
      const existing = await this.readRecord(parsed.recordId);
      if (existing) {
        if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
        throw new Error(`record ${parsed.recordId} already exists with different content; records are immutable`);
      }
      await this.writeJson(EVIDENCE_DIRECTORIES.records, parsed.recordId, parsed, 'record');
      return parsed;
    });
  }

  async readRecord(recordId: string): Promise<ConstructionRecord | null> {
    return this.readJson(EVIDENCE_DIRECTORIES.records, recordId, ConstructionRecordSchema, 'record');
  }

  async writeArtifact(artifact: Artifact): Promise<Artifact> {
    return this.enqueueMutation(() => this.writeArtifactLocked(artifact));
  }

  private async writeArtifactLocked(artifact: Artifact): Promise<Artifact> {
    const parsed = ArtifactSchema.parse(artifact);
    verifyArtifactContentHash(parsed);
    assertSafeIdentifier(parsed.artifactId, 'artifact');

    const existing = await this.readArtifact(parsed.artifactId);
    if (existing) {
      if (canonicalJson(existing) === canonicalJson(parsed)) {
        return existing;
      }
      throw new Error(
        `artifact ${parsed.artifactId} already exists with different content; artifacts are immutable`,
      );
    }

    await this.writeJson(EVIDENCE_DIRECTORIES.artifacts, parsed.artifactId, parsed, 'artifact');
    return parsed;
  }

  async readArtifact(artifactId: string): Promise<Artifact | null> {
    const artifact = await this.readJson(
      EVIDENCE_DIRECTORIES.artifacts,
      artifactId,
      ArtifactSchema,
      'artifact',
    );
    if (!artifact) return null;
    verifyArtifactContentHash(artifact);
    return artifact;
  }

  async writeReview(review: ReviewDecisionV2): Promise<ReviewDecisionV2> {
    return this.enqueueMutation(() => this.writeReviewLocked(review));
  }

  private async writeReviewLocked(review: ReviewDecisionV2): Promise<ReviewDecisionV2> {
    const parsed = ReviewDecisionV2Schema.parse(review);
    const existing = await this.readReview(parsed.reviewId);
    if (existing) {
      if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
      throw new Error(`review ${parsed.reviewId} already exists with different content; reviews are immutable`);
    }
    await this.writeJson(EVIDENCE_DIRECTORIES.reviews, parsed.reviewId, parsed, 'review');
    return parsed;
  }

  async readReview(reviewId: string): Promise<ReviewDecisionV2 | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.reviews,
      reviewId,
      ReviewDecisionV2Schema,
      'review',
    );
  }

  async commitReviewAndStamp(
    review: ReviewDecisionV2,
    stamp: Stamp,
    options: { invalidateStampId?: string } = {},
  ): Promise<{ review: ReviewDecisionV2; stamp: Stamp }> {
    return this.enqueueMutation(async () => {
      const parsedReview = ReviewDecisionV2Schema.parse(review);
      const parsedStamp = StampSchema.parse(stamp);
      if (!this.stampIssuer || !this.stampIssuer.verifyStamp(parsedStamp)) {
        throw new Error('stamp is not signed by the attached trusted issuer');
      }
      if (
        parsedStamp.status !== 'issued' ||
        parsedStamp.revokedAt ||
        parsedStamp.invalidatedReason ||
        !parsedStamp.criteriaPassed
      ) {
        throw new Error('only a currently issued PASS stamp can be committed');
      }
      if (parsedReview.result !== 'PASS') {
        throw new Error('only PASS reviews can be committed with a PASS stamp');
      }
      if (
        parsedStamp.reviewId !== parsedReview.reviewId ||
        parsedStamp.workflowId !== parsedReview.workflowId ||
        parsedStamp.taskId !== parsedReview.taskId ||
        parsedStamp.taskScope !== parsedReview.taskScope ||
        parsedStamp.reviewScope !== parsedReview.reviewScope ||
        parsedStamp.targetId !== parsedReview.targetId ||
        parsedStamp.reviewerAgentId !== parsedReview.reviewerAgentId ||
        parsedStamp.attempt !== parsedReview.attempt ||
        parsedStamp.criteriaHash !== parsedReview.criteriaHash
      ) {
        throw new Error('review and stamp do not bind the same evidence');
      }
      const existingReview = await this.readReview(parsedReview.reviewId);
      if (existingReview && canonicalJson(existingReview) !== canonicalJson(parsedReview)) {
        throw new Error(`review already exists with different content: ${parsedReview.reviewId}`);
      }
      const existingStamp = await this.readStamp(parsedStamp.stampId);
      if (existingStamp && canonicalJson(existingStamp) !== canonicalJson(parsedStamp)) {
        throw new Error(`stamp already exists with different content: ${parsedStamp.stampId}`);
      }
      const storedReview = existingReview ?? parsedReview;
      if (!existingReview) {
        await this.writeJson(EVIDENCE_DIRECTORIES.reviews, parsedReview.reviewId, parsedReview, 'review');
      }
      if (!existingStamp) {
        await this.writeJson(EVIDENCE_DIRECTORIES.stamps, parsedStamp.stampId, parsedStamp, 'stamp');
      }
      if (options.invalidateStampId) {
        await this.invalidateStampLocked(
          options.invalidateStampId,
          `superseded by ${parsedReview.reviewId}`,
        );
      }
      return { review: storedReview, stamp: existingStamp ?? parsedStamp };
    });
  }

  async invalidateStamp(stampId: string, reason: string): Promise<Stamp> {
    return this.enqueueMutation(() => this.invalidateStampLocked(stampId, reason));
  }

  private async invalidateStampLocked(stampId: string, reason: string): Promise<Stamp> {
    const existing = await this.readStamp(stampId);
    if (!existing) throw new Error(`stamp not found: ${stampId}`);
    if (existing.status === 'invalidated') return existing;
    if (!this.stampIssuer?.signStampLifecycle) {
      throw new Error('a trusted stamp lifecycle signer is required to invalidate a stamp');
    }
    if (!this.stampIssuer.verifyStamp(existing)) {
      throw new Error('cannot invalidate a stamp whose current signature is untrusted');
    }
    const invalidated = StampSchema.parse(
      this.stampIssuer.signStampLifecycle(existing, 'invalidated', {
        invalidatedReason: reason.trim(),
      }),
    );
    if (!this.stampIssuer.verifyStamp(invalidated)) {
      throw new Error('trusted issuer produced an invalid invalidated stamp signature');
    }
    await this.writeJson(EVIDENCE_DIRECTORIES.stamps, invalidated.stampId, invalidated, 'stamp');
    return invalidated;
  }

  async readStamp(stampId: string): Promise<Stamp | null> {
    const stamp = await this.readJson(EVIDENCE_DIRECTORIES.stamps, stampId, StampSchema, 'stamp');
    if (stamp && this.stampIssuer?.observeStamp) {
      this.stampIssuer.observeStamp(stamp);
    }
    return stamp;
  }

  async revokeStamp(
    stampId: string,
    options: RevokeStampOptions = {},
  ): Promise<Stamp> {
    return this.enqueueMutation(() => this.revokeStampLocked(stampId, options));
  }

  private async revokeStampLocked(
    stampId: string,
    options: RevokeStampOptions,
  ): Promise<Stamp> {
    const existing = await this.readStamp(stampId);
    if (!existing) {
      throw new Error(`stamp not found: ${stampId}`);
    }
    if (existing.status === 'invalidated') {
      throw new Error(`invalidated stamp cannot be revoked: ${stampId}`);
    }
    if (existing.status === 'revoked') {
      return existing;
    }

    if (!this.stampIssuer?.signStampLifecycle) {
      throw new Error('a trusted stamp lifecycle signer is required to revoke a stamp');
    }
    if (!this.stampIssuer.verifyStamp(existing)) {
      throw new Error('cannot revoke a stamp whose current signature is untrusted');
    }
    const revoked = StampSchema.parse(
      this.stampIssuer.signStampLifecycle(existing, 'revoked', {
        ...(options.revokedAt ? { revokedAt: options.revokedAt } : {}),
      }),
    );
    if (!this.stampIssuer.verifyStamp(revoked)) {
      throw new Error('trusted issuer produced an invalid revoked stamp signature');
    }
    await this.writeJson(EVIDENCE_DIRECTORIES.stamps, revoked.stampId, revoked, 'stamp');
    return revoked;
  }

  async writeIntegrationPlan(plan: IntegrationPlan): Promise<IntegrationPlan> {
    return this.enqueueMutation(async () => {
      const parsed = IntegrationPlanSchema.parse(plan);
      if (parsed.criteriaHash !== `sha256:${sha256Hex(parsed.criteria)}`) {
        throw new Error(`integration plan criteriaHash does not match criteria: ${parsed.planId}`);
      }
      const existing = await this.readIntegrationPlan(parsed.planId);
      if (existing) {
        if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
        throw new Error(`integration plan ${parsed.planId} already exists with different content; plans are immutable`);
      }
      await this.writeJson(
        EVIDENCE_DIRECTORIES.integrationPlans,
        parsed.planId,
        parsed,
        'integration plan',
      );
      return parsed;
    });
  }

  async readIntegrationPlan(planId: string): Promise<IntegrationPlan | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.integrationPlans,
      planId,
      IntegrationPlanSchema,
      'integration plan',
    );
  }

  async writeIntegration(integration: IntegrationRecordV2): Promise<IntegrationRecordV2> {
    return this.enqueueMutation(async () => {
      const parsed = IntegrationRecordV2Schema.parse(integration);
      const existing = await this.readIntegration(parsed.integrationId);
      if (existing) {
        if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
        throw new Error(`integration ${parsed.integrationId} already exists with different content; integrations are immutable`);
      }
      await this.writeJson(
        EVIDENCE_DIRECTORIES.integrations,
        parsed.integrationId,
        parsed,
        'integration',
      );
      return parsed;
    });
  }

  async readIntegration(integrationId: string): Promise<IntegrationRecordV2 | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.integrations,
      integrationId,
      IntegrationRecordV2Schema,
      'integration',
    );
  }

  async writePeerMessage(record: PeerCommunicationRecord): Promise<PeerCommunicationRecord> {
    return this.enqueueMutation(() => this.writePeerMessageLocked(record));
  }

  private async writePeerMessageLocked(
    record: PeerCommunicationRecord,
  ): Promise<PeerCommunicationRecord> {
    const parsed = PeerCommunicationRecordSchema.parse(record);
    if (parsed.messages.some((message) => message.communicationId !== parsed.communicationId)) {
      throw new Error(`peer message communicationId must match ${parsed.communicationId}`);
    }
    await this.writeJson(
      EVIDENCE_DIRECTORIES.communications,
      parsed.communicationId,
      parsed,
      'communication',
    );
    return parsed;
  }

  async writeCommunication(record: PeerCommunicationRecord): Promise<PeerCommunicationRecord> {
    return this.writePeerMessage(record);
  }

  async readPeerThread(communicationId: string): Promise<PeerCommunicationRecord | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.communications,
      communicationId,
      PeerCommunicationRecordSchema,
      'communication',
    );
  }

  async writeEscalation(escalation: Escalation): Promise<Escalation> {
    return this.enqueueMutation(() => this.writeEscalationLocked(escalation));
  }

  private async writeEscalationLocked(escalation: Escalation): Promise<Escalation> {
    const parsed = EscalationSchema.parse(escalation);
    await this.writeJson(
      EVIDENCE_DIRECTORIES.escalations,
      parsed.issueId,
      parsed,
      'escalation',
    );
    return parsed;
  }

  async readEscalation(issueId: string): Promise<Escalation | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.escalations,
      issueId,
      EscalationSchema,
      'escalation',
    );
  }

  async writeDecisionRequest(request: DecisionRequest): Promise<DecisionRequest> {
    return this.enqueueMutation(async () => {
      const parsed = DecisionRequestSchema.parse(request);
      const existing = await this.readDecisionRequest(parsed.decisionRequestId);
      if (existing) {
        if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
        throw new Error(`decision request ${parsed.decisionRequestId} already exists with different content`);
      }
      await this.writeJson(
        EVIDENCE_DIRECTORIES.decisionRequests,
        parsed.decisionRequestId,
        parsed,
        'decision request',
      );
      return parsed;
    });
  }

  async readDecisionRequest(decisionRequestId: string): Promise<DecisionRequest | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.decisionRequests,
      decisionRequestId,
      DecisionRequestSchema,
      'decision request',
    );
  }

  async writeDecisionRecord(record: DecisionRecord): Promise<DecisionRecord> {
    return this.enqueueMutation(async () => {
      const parsed = DecisionRecordSchema.parse(record);
      const existing = await this.readDecisionRecord(parsed.decisionId);
      if (existing) {
        if (canonicalJson(existing) === canonicalJson(parsed)) return existing;
        throw new Error(`decision record ${parsed.decisionId} already exists with different content`);
      }
      await this.writeJson(
        EVIDENCE_DIRECTORIES.decisions,
        parsed.decisionId,
        parsed,
        'decision',
      );
      return parsed;
    });
  }

  async readDecisionRecord(decisionId: string): Promise<DecisionRecord | null> {
    return this.readJson(
      EVIDENCE_DIRECTORIES.decisions,
      decisionId,
      DecisionRecordSchema,
      'decision',
    );
  }

  private enqueueMutation<T>(mutation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(() => this.runWithFileLock(mutation));
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async runWithFileLock<T>(mutation: () => Promise<T>): Promise<T> {
    await mkdir(this.v2Dir, { recursive: true });
    const lockDirectory = join(this.v2Dir, '.mutation.lock');
    const deadline = Date.now() + 10_000;
    while (true) {
      try {
        await mkdir(lockDirectory);
        await writeFile(
          join(lockDirectory, 'owner.json'),
          JSON.stringify({ pid: process.pid, acquiredAt: new Date().toISOString() }),
          'utf8',
        );
        break;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        try {
          const lockStat = await stat(lockDirectory);
          if (Date.now() - lockStat.mtimeMs > 30_000) {
            await rm(lockDirectory, { recursive: true, force: true });
            continue;
          }
        } catch (statError) {
          if ((statError as NodeJS.ErrnoException).code === 'ENOENT') continue;
          throw statError;
        }
        if (Date.now() >= deadline) {
          throw new Error(`timed out waiting for V2 store mutation lock: ${lockDirectory}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 10 + Math.floor(Math.random() * 20)));
      }
    }
    try {
      return await mutation();
    } finally {
      await rm(lockDirectory, { recursive: true, force: true });
    }
  }

  async listPlans(): Promise<ConstructionPlan[]> {
    return this.listJson(EVIDENCE_DIRECTORIES.plans, ConstructionPlanSchema, 'plan');
  }

  async listRecords(): Promise<ConstructionRecord[]> {
    return this.listJson(EVIDENCE_DIRECTORIES.records, ConstructionRecordSchema, 'record');
  }

  async listArtifacts(): Promise<Artifact[]> {
    return this.listJson(EVIDENCE_DIRECTORIES.artifacts, ArtifactSchema, 'artifact');
  }

  async listStamps(): Promise<Stamp[]> {
    return this.listJson(EVIDENCE_DIRECTORIES.stamps, StampSchema, 'stamp');
  }

  async listReviews(): Promise<ReviewDecisionV2[]> {
    return this.listJson(EVIDENCE_DIRECTORIES.reviews, ReviewDecisionV2Schema, 'review');
  }

  async listIntegrationPlans(): Promise<IntegrationPlan[]> {
    return this.listJson(
      EVIDENCE_DIRECTORIES.integrationPlans,
      IntegrationPlanSchema,
      'integration plan',
    );
  }

  async listIntegrations(): Promise<IntegrationRecordV2[]> {
    return this.listJson(
      EVIDENCE_DIRECTORIES.integrations,
      IntegrationRecordV2Schema,
      'integration',
    );
  }

  private async listJson<T>(directory: string, schema: Schema<T>, label: string): Promise<T[]> {
    const directoryPath = resolve(this.v2Dir, directory);
    assertContained(this.v2Dir, directoryPath);
    let entries: string[];
    try {
      entries = await readdir(directoryPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    const values: T[] = [];
    for (const entry of entries.filter((candidate) => candidate.endsWith('.json')).sort()) {
      const identifier = entry.slice(0, -'.json'.length);
      const value = await this.readJson(directory, identifier, schema, label);
      if (value) values.push(value);
    }
    return values;
  }

  private recordPath(directory: string, identifier: string, label: string): string {
    const parsedIdentifier = identifier.trim();
    if (!parsedIdentifier) {
      throw new Error(`unsafe ${label} identifier: empty identifier`);
    }
    assertSafeIdentifier(parsedIdentifier, label);
    const directoryPath = resolve(this.v2Dir, directory);
    assertContained(this.v2Dir, directoryPath);
    const target = resolve(directoryPath, `${parsedIdentifier}.json`);
    assertContained(directoryPath, target);
    return target;
  }

  private async writeJson<T>(
    directory: string,
    identifier: string,
    value: T,
    label: string,
  ): Promise<void> {
    const target = this.recordPath(directory, identifier, label);
    await mkdir(dirname(target), { recursive: true });
    const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;

    try {
      await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
      await rename(temporary, target);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }

  private async readJson<T>(
    directory: string,
    identifier: string,
    schema: Schema<T>,
    label: string,
  ): Promise<T | null> {
    const target = this.recordPath(directory, identifier, label);
    let content: string;
    try {
      content = await readFile(target, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }

    let value: unknown;
    try {
      value = JSON.parse(content);
    } catch (error) {
      throw new Error(`invalid JSON for ${label} ${identifier}: ${errorMessage(error)}`);
    }
    return schema.parse(value);
  }
}
