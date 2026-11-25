import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PeerMessage } from '@agent-team/shared';
import {
  makeCompleteGateSnapshot,
  makeGovernancePlan,
  makeOrganization,
  TEST_STAMP_ISSUER_KEY_ID,
  TEST_STAMP_SECRET,
} from '../../core/test/support/v2-fixtures.js';
import { V2StateMcpService } from '../src/v2-service.js';

async function makeService(callerAgentId: string, existingRoot?: string) {
  const root = existingRoot ?? await mkdtemp(join(tmpdir(), 'agent-team-v2-mcp-'));
  const organization = makeOrganization();
  const service = new V2StateMcpService({
    root,
    callerAgentId,
    organization,
    governancePlan: makeGovernancePlan(organization),
    authoritySecret: TEST_STAMP_SECRET,
    issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
  });
  await service.initialize();
  return service;
}

function teamMessage(): PeerMessage {
  return {
    messageId: 'PM-V2-MCP-1',
    communicationId: 'PC-V2-MCP-1',
    senderAgentId: 'development.frontend',
    senderLevel: 'team',
    target: {
      targetType: 'agent',
      targetId: 'development.backend',
      targetLevel: 'team',
    },
    purpose: 'contract_alignment',
    body: 'Align the books API contract',
    sentAt: '2026-11-25T12:00:00.000Z',
  };
}

describe('V2StateMcpService', () => {
  it('persists producer evidence only for the authenticated producer', async () => {
    const service = await makeService('development.frontend');
    const snapshot = makeCompleteGateSnapshot();
    const ownPlan = snapshot.plans.find((plan) => plan.agentId === 'development.frontend')!;
    const foreignPlan = snapshot.plans.find((plan) => plan.agentId === 'development.backend')!;

    await expect(service.submitConstructionPlan(ownPlan)).resolves.toEqual(ownPlan);
    await expect(service.submitConstructionPlan(foreignPlan)).rejects.toThrow(/impersonate/i);
  });

  it('requires a matching signed stamp before persisting a PASS review', async () => {
    const reviewerAgentId = 'review.team.development.frontend.plan';
    const service = await makeService(reviewerAgentId);
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans.find((candidate) => candidate.agentId === 'development.frontend')!;
    const stamp = snapshot.stamps.find(
      (candidate) => candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const review = snapshot.reviews.find((candidate) => candidate.reviewId === stamp.reviewId)!;

    await expect(service.recordReview(review)).rejects.toThrow(/stamp/i);
    await expect(service.recordReview(review, stamp)).resolves.toMatchObject({
      review: { reviewId: review.reviewId },
      stamp: { stampId: stamp.stampId },
    });
  });

  it('enforces peer thread visibility and commander-only user decisions', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-v2-mcp-shared-'));
    const sender = await makeService('development.frontend', root);
    const outsider = await makeService('development.database', root);
    const commander = await makeService('commander', root);
    const thread = await sender.publishPeerMessage({
      workflowId: 'WF-V2-MCP',
      topic: 'contract alignment',
      message: teamMessage(),
    });

    await expect(outsider.readPeerThread(thread.communicationId)).rejects.toThrow(/participants|commander/i);
    await expect(commander.readPeerThread(thread.communicationId)).resolves.toMatchObject({
      communicationId: thread.communicationId,
    });

    const request = {
      decisionRequestId: 'DR-V2-MCP',
      workflowId: 'WF-V2-MCP',
      originLevel: 'commander' as const,
      commanderAgentId: 'commander',
      requestedByAgentId: 'commander',
      questions: [{
        questionId: 'Q-1',
        question: 'Accept the delivery?',
        context: 'Final review is complete',
        options: ['accept', 'reject'],
        affectedTaskIds: [],
      }],
      blockedTasks: [],
      canContinueTasks: [],
      status: 'waiting_for_user' as const,
      createdAt: '2026-11-25T12:00:00.000Z',
    };
    await expect(sender.requestUserDecision(request)).rejects.toThrow(/commander|impersonate/i);
    await expect(commander.requestUserDecision(request)).resolves.toEqual(request);
  });
});
