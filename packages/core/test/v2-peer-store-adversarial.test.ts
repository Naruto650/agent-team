import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { PeerMessage } from '@agent-team/shared';
import { PeerHub } from '../src/communication/peer-hub.js';
import { sha256Hex } from '../src/governance/canonical-json.js';
import { V2Store } from '../src/store/v2-store.js';
import { makeCompleteGateSnapshot, makeOrganization } from './support/v2-fixtures.js';

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function makeHub(): Promise<{ hub: PeerHub; store: V2Store }> {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-v2-hardening-'));
  roots.push(root);
  const store = new V2Store(root);
  await store.init();
  return { hub: new PeerHub(store, makeOrganization()), store };
}

function topicMessage(overrides: Partial<PeerMessage> = {}): PeerMessage {
  return {
    messageId: 'PM-TOPIC-001',
    communicationId: 'PC-TOPIC-001',
    senderAgentId: 'development.frontend',
    senderLevel: 'team',
    target: {
      targetType: 'topic',
      targetId: 'TOPIC-API',
      topicLevel: 'team',
      participantAgentIds: ['development.frontend', 'development.backend'],
    } as never,
    purpose: 'consultation',
    body: 'align API',
    sentAt: '2026-11-25T10:00:00.000Z',
    ...overrides,
  };
}

describe('PeerHub topic hardening at the publish entrance', () => {
  it('rejects a topic message without declared level or participant IDs', async () => {
    const { hub } = await makeHub();
    await expect(
      hub.publish({
        workflowId: 'WF-001',
        topic: 'API',
        message: topicMessage({
          target: { targetType: 'topic', targetId: 'TOPIC-API' } as never,
        }),
        participants: [
          { agentId: 'development.frontend', level: 'team' },
          { agentId: 'development.backend', level: 'team' },
        ],
      }),
    ).rejects.toThrow(/topicLevel|participantAgentIds/i);
  });

  it('rejects publish participants that differ from target participant IDs', async () => {
    const { hub } = await makeHub();
    await expect(
      hub.publish({
        workflowId: 'WF-001',
        topic: 'API',
        message: topicMessage(),
        participants: [
          { agentId: 'development.frontend', level: 'team' },
          { agentId: 'beautification.ui', level: 'team' },
        ],
      }),
    ).rejects.toThrow(/participant/i);
  });
});

describe('V2Store strict JSON artifact hardening', () => {
  it('refuses non-plain or non-finite artifact content before hashing', async () => {
    const { store } = await makeHub();
    const artifact = makeCompleteGateSnapshot().artifacts[0]!;
    const invalidContents = [
      new Date('2026-11-25T00:00:00.000Z'),
      { value: Number.NaN },
      { value: undefined },
    ];

    for (const content of invalidContents) {
      await expect(
        store.writeArtifact({
          ...artifact,
          content,
          contentHash: 'sha256:' + '0'.repeat(64),
        } as never),
      ).rejects.toThrow(/JSON|plain|finite|undefined|object/i);
    }
  });
});
