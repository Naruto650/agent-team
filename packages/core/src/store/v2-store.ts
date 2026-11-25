import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import {
  ArtifactSchema,
  ConstructionPlanSchema,
  ConstructionRecordSchema,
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

  async writePlan(plan: ConstructionPlan): Promise<ConstructionPlan> {
    const parsed = ConstructionPlanSchema.parse(plan);
    await this.writeJson(EVIDENCE_DIRECTORIES.plans, parsed.planId, parsed, 'plan');
    return parsed;
  }

  async readPlan(planId: string): Promise<ConstructionPlan | null> {
    return this.readJson(EVIDENCE_DIRECTORIES.plans, planId, ConstructionPlanSchema, 'plan');
  }

  async writeRecord(record: ConstructionRecord): Promise<ConstructionRecord> {
    const parsed = ConstructionRecordSchema.parse(record);
    await this.writeJson(EVIDENCE_DIRECTORIES.records, parsed.recordId, parsed, 'record');
    return parsed;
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
    const parsed = ReviewDecisionV2Schema.parse(review);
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

  async issueStamp(stamp: Stamp): Promise<Stamp> {
    return this.enqueueMutation(() => this.issueStampLocked(stamp));
  }

  private async issueStampLocked(stamp: Stamp): Promise<Stamp> {
    const parsed = StampSchema.parse(stamp);
    if (parsed.status !== 'issued') {
      throw new Error(`only issued stamps can be written by issueStamp: ${parsed.stampId}`);
    }

    const existing = await this.readStamp(parsed.stampId);
    if (existing) {
      if (canonicalJson(existing) === canonicalJson(parsed)) {
        return existing;
      }
      throw new Error(`stamp already exists with different content: ${parsed.stampId}`);
    }

    await this.writeJson(EVIDENCE_DIRECTORIES.stamps, parsed.stampId, parsed, 'stamp');
    return parsed;
  }

  async readStamp(stampId: string): Promise<Stamp | null> {
    return this.readJson(EVIDENCE_DIRECTORIES.stamps, stampId, StampSchema, 'stamp');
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

    const revoked = StampSchema.parse({
      ...existing,
      status: 'revoked',
      revokedAt: options.revokedAt ?? new Date().toISOString(),
    });
    await this.writeJson(EVIDENCE_DIRECTORIES.stamps, revoked.stampId, revoked, 'stamp');
    return revoked;
  }

  async writeIntegrationPlan(plan: IntegrationPlan): Promise<IntegrationPlan> {
    const parsed = IntegrationPlanSchema.parse(plan);
    await this.writeJson(
      EVIDENCE_DIRECTORIES.integrationPlans,
      parsed.planId,
      parsed,
      'integration plan',
    );
    return parsed;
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
    const parsed = IntegrationRecordV2Schema.parse(integration);
    await this.writeJson(
      EVIDENCE_DIRECTORIES.integrations,
      parsed.integrationId,
      parsed,
      'integration',
    );
    return parsed;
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

  private enqueueMutation<T>(mutation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(() => mutation());
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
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

