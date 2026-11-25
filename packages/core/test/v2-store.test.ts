import { access, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type {
  PeerCommunicationRecord,
  PeerMessage,
} from '@agent-team/shared';
import { sha256Hex as digest } from '../src/governance/canonical-json.js';

const hashValue = (value: unknown): string => `sha256:${digest(value)}`;
import type { Stamp } from '@agent-team/shared';
import { V2Store } from '../src/store/v2-store.js';
import { makeCompleteGateSnapshot, TEST_STAMP_ISSUER } from './support/v2-fixtures.js';

const roots: string[] = [];

async function makeRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-v2-store-'));
  roots.push(root);
  return root;
}

function first<T>(items: readonly T[], label: string): T {
  const value = items[0];
  if (!value) throw new Error(`fixture is missing ${label}`);
  return value;
}

function peerRecord(): PeerCommunicationRecord {
  const message: PeerMessage = {
    messageId: 'PM-001',
    communicationId: 'PC-001',
    senderAgentId: 'development.frontend',
    senderLevel: 'team',
    target: {
      targetType: 'agent',
      targetId: 'development.backend',
      targetLevel: 'team',
    },
    purpose: 'contract_alignment',
    body: 'Agree on the books API envelope',
    sentAt: '2026-11-25T10:00:00.000Z',
  };

  return {
    communicationId: 'PC-001',
    workflowId: 'WF-V2-001',
    level: 'team',
    participants: [
      { agentId: 'development.frontend', level: 'team' },
      { agentId: 'development.backend', level: 'team' },
    ],
    topic: 'Books API contract',
    messages: [message],
    contractChanges: [],
    needsParentAttention: false,
    parentDepartments: [],
    parentsNotified: false,
    status: 'open',
    createdAt: '2026-11-25T10:00:00.000Z',
  };
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('V2Store evidence persistence', () => {
  it('round-trips every V2 evidence record under the existing .team directory', async () => {
    const root = await makeRoot();
    const store = new V2Store(root);
    const snapshot = makeCompleteGateSnapshot();
    const plan = first(snapshot.plans, 'plan');
    const record = first(snapshot.records, 'record');
    const artifact = first(snapshot.artifacts, 'artifact');
    const review = first(snapshot.reviews, 'review');
    const stamp = first(snapshot.stamps, 'stamp');
    const integrationPlan = first(snapshot.integrationPlans, 'integration plan');
    const integration = first(snapshot.integrations, 'integration');
    const communication = peerRecord();

    await store.init();
    await store.writePlan(plan);
    await store.writeRecord(record);
    await store.writeArtifact(artifact);
    store.attachStampIssuer(TEST_STAMP_ISSUER);
    await store.commitReviewAndStamp(review, stamp);
    await store.writeIntegrationPlan(integrationPlan);
    await store.writeIntegration(integration);
    await store.writePeerMessage(communication);

    expect(await store.readPlan(plan.planId)).toEqual(plan);
    expect(await store.readRecord(record.recordId)).toEqual(record);
    expect(await store.readArtifact(artifact.artifactId)).toEqual(artifact);
    expect(await store.readReview(review.reviewId)).toEqual(review);
    expect(await store.readStamp(stamp.stampId)).toEqual(stamp);
    expect(await store.readIntegrationPlan(integrationPlan.planId)).toEqual(integrationPlan);
    expect(await store.readIntegration(integration.integrationId)).toEqual(integration);
    expect(await store.readPeerThread(communication.communicationId)).toEqual(communication);

    const persisted = await readdir(join(root, '.team', 'v2'), { recursive: true });
    expect(persisted.some((path) => path.endsWith('.tmp'))).toBe(false);
  });

  it('rejects path traversal identifiers for writes and reads without escaping .team', async () => {
    const root = await makeRoot();
    const store = new V2Store(root);
    const plan = first(makeCompleteGateSnapshot().plans, 'plan');

    await expect(store.writePlan({ ...plan, planId: '../escaped' })).rejects.toThrow(
      /unsafe|path|traversal|separator/i,
    );
    await expect(store.readPlan('..\\escaped')).rejects.toThrow(
      /unsafe|path|traversal|separator/i,
    );
    await expect(access(join(root, 'escaped.json'))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('verifies artifact content hashes and refuses to overwrite an artifact id with new content', async () => {
    const root = await makeRoot();
    const store = new V2Store(root);
    const artifact = first(makeCompleteGateSnapshot().artifacts, 'artifact');

    await expect(
      store.writeArtifact({ ...artifact, contentHash: hashValue({ tampered: true }) }),
    ).rejects.toThrow(/content hash/i);

    await store.writeArtifact(artifact);
    await expect(store.writeArtifact(artifact)).resolves.toEqual(artifact);
    const changedContent = { ...(artifact.content as Record<string, unknown>), changed: true };
    await expect(
      store.writeArtifact({
        ...artifact,
        content: changedContent,
        contentHash: hashValue(changedContent),
      }),
    ).rejects.toThrow(/artifact.*already|different content|immutable/i);
  });

  it('serializes competing artifact writes so only one content-addressed value wins', async () => {
    const root = await makeRoot();
    const store = new V2Store(root);
    const artifact = first(makeCompleteGateSnapshot().artifacts, 'artifact');
    const changedContent = { ...(artifact.content as Record<string, unknown>), alternate: true };
    const changed = {
      ...artifact,
      content: changedContent,
      contentHash: hashValue(changedContent),
    };

    const results = await Promise.allSettled([
      store.writeArtifact(artifact),
      store.writeArtifact(changed),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    const stored = await store.readArtifact(artifact.artifactId);
    expect(stored?.contentHash).toBe(
      results[0]?.status === 'fulfilled' ? artifact.contentHash : changed.contentHash,
    );
  });

  it('issues and revokes stamps while rejecting missing stamps', async () => {
    const root = await makeRoot();
    const store = new V2Store(root);
    const snapshot = makeCompleteGateSnapshot();
    const stamp = first(snapshot.stamps, 'stamp') as Stamp;
    const matchingReview = snapshot.reviews.find(
      (candidate) => candidate.reviewId === stamp.reviewId,
    );
    if (!matchingReview) throw new Error('fixture matching review missing');
    store.attachStampIssuer(TEST_STAMP_ISSUER);
    await store.commitReviewAndStamp(matchingReview, stamp);
    const revoked = await store.revokeStamp(stamp.stampId, {
      revokedAt: '2026-11-25T12:00:00.000Z',
    });
    expect(revoked).toMatchObject({
      stampId: stamp.stampId,
      status: 'revoked',
      revokedAt: '2026-11-25T12:00:00.000Z',
    });
    expect(await store.readStamp(stamp.stampId)).toEqual(revoked);
    await expect(store.revokeStamp('missing-stamp')).rejects.toThrow(/not found/i);
  });
});
