import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type {
  Escalation,
  PeerMessage,
} from '@agent-team/shared';
import { PeerHub } from '../src/communication/peer-hub.js';
import { V2Store } from '../src/store/v2-store.js';
import { makeOrganization } from './support/v2-fixtures.js';

const roots: string[] = [];

async function makeHub(): Promise<{ hub: PeerHub; store: V2Store }> {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-peer-hub-'));
  roots.push(root);
  const store = new V2Store(root);
  await store.init();
  return { hub: new PeerHub(store, makeOrganization()), store };
}

function makeMessage(overrides: Partial<PeerMessage> = {}): PeerMessage {
  return {
    messageId: 'PM-001',
    communicationId: 'PC-FE-BE-001',
    senderAgentId: 'development.frontend',
    senderLevel: 'team',
    target: {
      targetType: 'agent',
      targetId: 'development.backend',
      targetLevel: 'team',
    },
    purpose: 'contract_alignment',
    body: 'Align the books API response envelope',
    sentAt: '2026-11-25T10:00:00.000Z',
    ...overrides,
  };
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('PeerHub publishing and policy', () => {
  it('persists same-level peer messages under a shared communication record', async () => {
    const { hub } = await makeHub();
    const message = makeMessage();

    const published = await hub.publish({
      workflowId: 'WF-V2-001',
      topic: 'Books API contract',
      message,
    });

    expect(published).toMatchObject({
      communicationId: message.communicationId,
      level: 'team',
      status: 'open',
      participants: [
        { agentId: 'development.frontend', level: 'team' },
        { agentId: 'development.backend', level: 'team' },
      ],
    });
    expect(published.messages).toEqual([message]);
    expect(await hub.read(message.communicationId)).toEqual(published);
  });

  it('serializes concurrent publish calls without losing messages from a thread', async () => {
    const { hub } = await makeHub();
    const first = makeMessage({ messageId: 'PM-001' });
    const second = makeMessage({
      messageId: 'PM-002',
      senderAgentId: 'development.backend',
      target: {
        targetType: 'agent',
        targetId: 'development.frontend',
        targetLevel: 'team',
      },
      body: 'Confirmed the response envelope',
      sentAt: '2026-11-25T10:01:00.000Z',
    });

    await Promise.all([
      hub.publish({ workflowId: 'WF-V2-001', topic: 'Books API contract', message: first }),
      hub.publish({ workflowId: 'WF-V2-001', topic: 'Books API contract', message: second }),
    ]);

    const record = await hub.read(first.communicationId);
    expect(record?.messages.map((message) => message.messageId)).toEqual(['PM-001', 'PM-002']);
  });
  it('delegates same-level and user-channel checks to the communication policy', async () => {
    const { hub } = await makeHub();
    const crossLevel = makeMessage({
      target: {
        targetType: 'agent',
        targetId: 'development',
        targetLevel: 'department',
      },
    });
    const unauthorizedUser = makeMessage({
      communicationId: 'PC-USER-DENIED',
      target: { targetType: 'user' },
      purpose: 'consultation',
    });

    await expect(
      hub.publish({ workflowId: 'WF-V2-001', topic: 'API', message: crossLevel }),
    ).rejects.toThrow(/same level|peer/i);
    await expect(
      hub.publish({ workflowId: 'WF-V2-001', topic: 'User', message: unauthorizedUser }),
    ).rejects.toThrow(/user.*DecisionRequest|PeerHub cannot carry user/i);
  });

  it('requires both participant departments to be notified before accepting a contract change', async () => {
    const contractMessage = makeMessage({
      communicationId: 'PC-UI-FE-CONTRACT',
      senderAgentId: 'beautification.ui',
      target: {
        targetType: 'agent',
        targetId: 'development.frontend',
        targetLevel: 'team',
      },
      contractChange: {
        contractId: 'CONTRACT-UI-API',
        fromVersion: 'v1',
        toVersion: 'v2',
        changedByAgentId: 'beautification.ui',
        affectedTaskIds: ['T-beautification.ui', 'T-development.frontend'],
        notifiedAgentIds: ['beautification.ui', 'development.frontend'],
        notifiedDepartmentIds: ['beautification'],
        requiresCommanderApproval: false,
      },
    });
    const { hub } = await makeHub();

    await expect(
      hub.publish({ workflowId: 'WF-V2-001', topic: 'UI API contract', message: contractMessage }),
    ).rejects.toThrow(/parent|department|notif/i);

    const accepted = await hub.publish({
      workflowId: 'WF-V2-001',
      topic: 'UI API contract',
      message: {
        ...contractMessage,
        contractChange: {
          ...contractMessage.contractChange!,
          notifiedDepartmentIds: ['beautification', 'development'],
        },
      },
    });
    expect(accepted).toMatchObject({
      needsParentAttention: true,
      parentDepartments: ['beautification', 'development'],
      parentsNotified: true,
    });
  });

  it('resolves open threads and rejects unknown thread ids', async () => {
    const { hub } = await makeHub();
    const message = makeMessage();
    await hub.publish({ workflowId: 'WF-V2-001', topic: 'Books API contract', message });

    const resolved = await hub.resolve(message.communicationId);
    expect(resolved.status).toBe('resolved');
    expect((await hub.read(message.communicationId))?.status).toBe('resolved');
    await expect(hub.resolve('PC-MISSING')).rejects.toThrow(/not found/i);
  });
});

describe('PeerHub escalations', () => {
  const escalation: Escalation = {
    issueId: 'ISSUE-001',
    workflowId: 'WF-V2-001',
    sourceAgentId: 'development.frontend',
    sourceLevel: 'team',
    severity: 'high',
    blocking: true,
    category: 'contract',
    question: 'Can the API change its pagination contract?',
    context: 'The frontend and backend need a single approved version.',
    options: [
      {
        optionId: 'upgrade',
        description: 'Upgrade both sides together',
        tradeoffs: 'Requires coordinated release',
      },
    ],
    recommendedOptionId: 'upgrade',
    impactIfUnanswered: 'Frontend and backend cannot integrate',
    evidence: ['PC-FE-BE-001'],
    parentPath: ['development'],
    createdAt: '2026-11-25T10:00:00.000Z',
  };

  it('persists a valid team escalation through the owning department', async () => {
    const { hub, store } = await makeHub();

    await expect(hub.escalate(escalation)).resolves.toEqual(escalation);
    expect(await store.readEscalation(escalation.issueId)).toEqual(escalation);
  });

  it('rejects an escalation whose parent path skips the owning department', async () => {
    const { hub } = await makeHub();

    await expect(
      hub.escalate({ ...escalation, parentPath: ['commander'] }),
    ).rejects.toThrow(/parent path|department|hierarchy/i);
  });
});

