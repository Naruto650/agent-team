import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ConstructionRecordSchema,
  type ArtifactStamp,
  type CommanderAdjudication,
  type ConstructionPlan,
  type IntegrationPlan,
  type IntegrationStamp,
  type PeerMessage,
  type PlanStamp,
  type ReviewDecisionV2,
} from '@agent-team/shared';
import { PeerHub } from '../src/communication/peer-hub.js';
import { sha256Hex } from '../src/governance/canonical-json.js';
import { verifyIntegrationInputs, verifyPlanStamp } from '../src/governance/stamps.js';
import { V2Store } from '../src/store/v2-store.js';
import {
  adjudicateBlockedV2 as adjudicateBlockedRaw,
  applyReviewResultV2 as applyReviewResultRaw,
  transitionProjectV2 as transitionProjectRaw,
  transitionTaskV2 as transitionTaskRaw,
  type ProjectTransitionEvidence,
  type ProjectV2,
  type TaskTransitionEvidence,
  type TaskV2,
} from '../src/workflow/v2/state-machine.js';
import { evaluateV2Gate } from '../src/workflow/v2/gates.js';
import { validateV2Plan } from '../src/workflow/v2/plan-validator.js';
import {
  makeCompleteGateSnapshot,
  makeGovernancePlan,
  makeOrganization,
  TEST_GATE_OPTIONS,
  TEST_STAMP_ISSUER,
  TEST_STAMP_ISSUER_KEY_ID,
  TEST_STAMP_SECRET,
} from './support/v2-fixtures.js';

const hash = (value: unknown): string => `sha256:${sha256Hex(value)}`;
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function makeStore(): Promise<V2Store> {
  const root = await mkdtemp(join(tmpdir(), 'agent-team-v7-probe-'));
  roots.push(root);
  const store = new V2Store(root);
  await store.init();
  return store;
}

function task(overrides: Partial<TaskV2> = {}): TaskV2 {
  return {
    taskId: 'T-dev',
    workflowId: 'WF-V7',
    scope: 'task',
    state: 'plan_reviewing',
    attempt: 1,
    retryBudget: 2,
    integrationAttempt: 1,
    integrationRetryBudget: 2,
    ...overrides,
  };
}

function review(
  stage: 'plan' | 'artifact' | 'integration',
  result: 'PASS' | 'FAIL' = 'PASS',
  overrides: Partial<ReviewDecisionV2> = {},
): ReviewDecisionV2 {
  const targetType =
    stage === 'plan' ? 'plan' : stage === 'artifact' ? 'artifact' : 'department_integration';
  const taskScope = stage === 'integration' ? 'department_integration' : 'task';
  return {
    reviewId: `R-${stage}`,
    workflowId: 'WF-V7',
    taskId: 'T-dev',
    taskScope,
    reviewScope: stage === 'integration' ? 'department_integration' : 'team',
    stage,
    targetType,
    targetId: stage === 'plan' ? 'PLAN-dev' : stage === 'artifact' ? 'ART-dev' : 'INT-dev',
    reviewerAgentId: 'review.team.development.frontend.plan',
    producerAgentIds: ['development.frontend'],
    result,
    criteria: [{ criterionId: 'deliverable', passed: result === 'PASS', evidence: 'probe evidence' }],
    reason: result === 'PASS' ? 'probe pass' : 'probe fail',
    ...(result === 'FAIL'
      ? { reworkOwner: 'development.frontend', reworkInstruction: 'fix the probe finding' }
      : {}),
    criteriaHash: hash([{ criterionId: 'deliverable', passed: result === 'PASS', evidence: 'probe evidence' }]),
    attempt: 1,
    ...(stage === 'integration' ? { integrationAttempt: 1 } : {}),
    createdAt: '2026-11-25T12:00:00.000Z',
    ...overrides,
  } as ReviewDecisionV2;
}

function taskStateEvidence(
  task: TaskV2,
  extra: Partial<TaskTransitionEvidence> = {},
): TaskTransitionEvidence {
  return {
    authority: TEST_STAMP_ISSUER,
    stateToken: TEST_STAMP_ISSUER.createTaskStateToken({
      workflowId: task.workflowId,
      taskId: task.taskId,
      taskScope: task.scope,
      state: task.state,
      attempt: task.attempt,
      ...(task.integrationAttempt !== undefined
        ? { integrationAttempt: task.integrationAttempt }
        : {}),
      ...(task.exceptionState ? { exceptionState: task.exceptionState } : {}),
      ...(task.resumeState ? { resumeState: task.resumeState } : {}),
    }),
    ...extra,
  };
}

function projectStateEvidence(
  project: ProjectV2,
  extra: Partial<ProjectTransitionEvidence> = {},
): ProjectTransitionEvidence {
  return {
    authority: TEST_STAMP_ISSUER,
    stateToken: TEST_STAMP_ISSUER.createProjectStateToken({
      workflowId: project.workflowId,
      projectId: project.projectId,
      state: project.state,
      ...(project.exceptionState ? { exceptionState: project.exceptionState } : {}),
      ...(project.resumeState ? { resumeState: project.resumeState } : {}),
    }),
    ...extra,
  };
}

function transitionTaskV2(
  task: TaskV2,
  event: Parameters<typeof transitionTaskRaw>[1],
  evidence?: Partial<TaskTransitionEvidence>,
): ReturnType<typeof transitionTaskRaw> {
  return transitionTaskRaw(task, event, taskStateEvidence(task, evidence));
}

function applyReviewResultV2(
  task: TaskV2,
  review: ReviewDecisionV2,
  retryBudget?: number,
  sourceTask?: TaskV2,
  evidence?: Partial<TaskTransitionEvidence>,
): ReturnType<typeof applyReviewResultRaw> {
  return applyReviewResultRaw(
    task,
    review,
    retryBudget,
    sourceTask,
    taskStateEvidence(task, evidence),
  );
}

function adjudicateBlockedV2(
  task: TaskV2,
  adjudication: CommanderAdjudication,
  commanderAgentId: string,
  evidence?: Partial<TaskTransitionEvidence>,
): ReturnType<typeof adjudicateBlockedRaw> {
  return adjudicateBlockedRaw(
    task,
    adjudication,
    commanderAgentId,
    taskStateEvidence(task, evidence),
  );
}

function transitionProjectV2(
  project: ProjectV2,
  event: Parameters<typeof transitionProjectRaw>[1],
  evidence?: Partial<ProjectTransitionEvidence>,
): ReturnType<typeof transitionProjectRaw> {
  return transitionProjectRaw(project, event, projectStateEvidence(project, evidence));
}

function adjudicateWithReceipt(
  task: TaskV2,
  adjudication: CommanderAdjudication,
  commanderAgentId = 'commander',
) {
  const receipt = TEST_STAMP_ISSUER.createGateReceipt({
    workflowId: task.workflowId,
    taskId: task.taskId,
    taskScope: task.scope,
    transition: 'adjudicate',
    fromState: 'commander_review',
    toState: adjudication.nextState,
    attempt: task.attempt,
    ...(task.scope === 'task'
      ? {}
      : { integrationAttempt: task.integrationAttempt ?? task.attempt }),
    adjudicationId: adjudication.adjudicationId,
    adjudicationHash: hash(adjudication),
    decision: adjudication.decision,
    actorAgentId: adjudication.commanderAgentId,
  });
  return adjudicateBlockedV2(task, adjudication, commanderAgentId, { gateReceipt: receipt });
}

function directMessage(overrides: Partial<PeerMessage> = {}): PeerMessage {
  return {
    messageId: 'PM-V7-DIRECT',
    communicationId: 'PC-V7-DIRECT',
    senderAgentId: 'development.frontend',
    senderLevel: 'team',
    target: {
      targetType: 'agent',
      targetId: 'development.backend',
      targetLevel: 'team',
    },
    purpose: 'consultation',
    body: 'direct probe',
    sentAt: '2026-11-25T12:00:00.000Z',
    ...overrides,
  };
}

describe('V7 P0 state-machine proof requirements', () => {
  it('does not advance approve_plan, approve_artifact or complete without trusted evidence', () => {
    expect(transitionTaskV2(task(), { type: 'approve_plan' }).accepted).toBe(false);
    expect(
      transitionTaskV2(task({ state: 'artifact_reviewing' }), { type: 'approve_artifact' }).accepted,
    ).toBe(false);
    expect(
      transitionTaskV2(task({ state: 'artifact_approved' }), { type: 'complete' }).accepted,
    ).toBe(false);
  });

  it('binds a PASS gate receipt to the exact review content and reviewer actor', () => {
    const reviewDecision = review('plan', 'PASS');
    const planStamp = TEST_STAMP_ISSUER.signStamp({
      stampId: 'PS-R-plan',
      workflowId: reviewDecision.workflowId,
      taskId: reviewDecision.taskId,
      taskScope: reviewDecision.taskScope,
      stampType: 'PlanStamp',
      targetType: 'plan',
      targetId: reviewDecision.targetId,
      targetHash: hash('probe plan'),
      planHash: hash('probe plan'),
      recordHash: null,
      criteriaHash: reviewDecision.criteriaHash,
      reviewId: reviewDecision.reviewId,
      reviewerAgentId: reviewDecision.reviewerAgentId,
      producerAgentIds: reviewDecision.producerAgentIds,
      attempt: reviewDecision.attempt,
      decision: 'PASS',
      reviewScope: reviewDecision.reviewScope,
      criteriaPassed: true,
      status: 'issued',
      issuedAt: '2026-11-25T12:00:00.000Z',
      revokedAt: null,
      invalidatedReason: null,
    }) as PlanStamp;
    const gateReceipt = TEST_STAMP_ISSUER.createGateReceipt({
      workflowId: reviewDecision.workflowId,
      taskId: reviewDecision.taskId,
      taskScope: reviewDecision.taskScope,
      transition: 'apply_review',
      fromState: 'plan_reviewing',
      toState: 'plan_approved',
      attempt: reviewDecision.attempt,
      reviewId: reviewDecision.reviewId,
      reviewHash: hash(reviewDecision),
      stampId: planStamp.stampId,
      reviewResult: 'PASS',
      actorAgentId: reviewDecision.reviewerAgentId,
    });
    const evidence = { authority: TEST_STAMP_ISSUER, gateReceipt, stamp: planStamp };
    expect(applyReviewResultV2(task(), reviewDecision, 2, undefined, evidence).accepted).toBe(true);
    expect(
      applyReviewResultV2(
        task(),
        { ...reviewDecision, reviewerAgentId: 'review.team.development.backend.plan' },
        2,
        undefined,
        evidence,
      ).accepted,
    ).toBe(false);
  });

  it('rejects a caller-forged intermediate task state without a matching state token', () => {
    const forgedApproved = task({ state: 'plan_approved' });
    const staleToken = TEST_STAMP_ISSUER.createTaskStateToken({
      workflowId: forgedApproved.workflowId,
      taskId: forgedApproved.taskId,
      taskScope: forgedApproved.scope,
      state: 'plan_reviewing',
      attempt: forgedApproved.attempt,
    });
    expect(
      transitionTaskRaw(forgedApproved, { type: 'start_execution' }, {
        authority: TEST_STAMP_ISSUER,
        stateToken: staleToken,
      }).accepted,
    ).toBe(false);
    expect(
      transitionTaskRaw(forgedApproved, { type: 'start_execution' }, {
        authority: TEST_STAMP_ISSUER,
      }).accepted,
    ).toBe(false);
  });

  it('rejects a caller-forged project state without a matching state token', () => {
    const project: ProjectV2 = {
      projectId: 'P-forged',
      workflowId: 'WF-V7',
      state: 'awaiting_user_approval',
    };
    const staleToken = TEST_STAMP_ISSUER.createProjectStateToken({
      workflowId: project.workflowId,
      projectId: project.projectId,
      state: 'plan_reviewing',
    });
    expect(
      transitionProjectRaw(
        project,
        { type: 'user_approved' },
        { authority: TEST_STAMP_ISSUER, stateToken: staleToken },
      ).accepted,
    ).toBe(false);
    expect(
      transitionProjectRaw(project, { type: 'user_approved' }, {
        authority: TEST_STAMP_ISSUER,
      }).accepted,
    ).toBe(false);
  });

  it('does not approve plans from a non-reviewing state or an unrelated attempt', () => {
    expect(
      applyReviewResultV2(
        task({ state: 'executing' }),
        review('plan', 'PASS'),
        2,
      ).accepted,
    ).toBe(false);
    expect(
      applyReviewResultV2(
        task({ attempt: 2 }),
        review('plan', 'PASS', { attempt: 1 }),
        2,
      ).accepted,
    ).toBe(false);
  });

  it('does not allow PASS review application without a trusted stamp or gate receipt', () => {
    const result = applyReviewResultV2(task(), review('plan', 'PASS'), 2);
    expect(result.accepted).toBe(false);
    expect(result.task.state).toBe('plan_reviewing');
  });

  it('requires an IntegrationStamp before completing an integration task', () => {
    const integration = task({
      taskId: 'T-int',
      scope: 'department_integration',
      state: 'integration_approved_stamped',
    });
    expect(transitionTaskV2(integration, { type: 'complete' }).accepted).toBe(false);
  });
});

describe('V7 P0 final gate state requirements', () => {
  it('rejects non-final project states and any non-empty attentionRequired', () => {
    const created = makeCompleteGateSnapshot() as any;
    created.projectState = 'created';
    expect(evaluateV2Gate(created).canAdvance).toBe(false);

    const attention = makeCompleteGateSnapshot() as any;
    attention.attentionRequired = 'task_blocked';
    expect(evaluateV2Gate(attention).canAdvance).toBe(false);
  });

  it('rejects duck-typed always-allow proof authorities', () => {
    const snapshot = makeCompleteGateSnapshot();
    expect(
      evaluateV2Gate(snapshot, {
        authority: {
          verifyStamp: () => true,
          verifyGateReceipt: () => true,
          verifyUserAcceptance: () => true,
        },
      } as any).canAdvance,
    ).toBe(false);
  });

  it('requires a trusted final review receipt bound to the project integration review', () => {
    const missing = makeCompleteGateSnapshot() as any;
    delete missing.finalReviewReceipt;
    expect(evaluateV2Gate(missing).canAdvance).toBe(false);

    const mismatched = makeCompleteGateSnapshot();
    mismatched.finalReviewReceipt = {
      ...mismatched.finalReviewReceipt,
      reviewId: 'R-OTHER-FINAL',
    };
    expect(evaluateV2Gate(mismatched).canAdvance).toBe(false);
  });

  it('requires signed task and project state tokens for the exact lifecycle snapshot', () => {
    const missingTaskToken = makeCompleteGateSnapshot();
    missingTaskToken.taskStateTokens = missingTaskToken.taskStateTokens.slice(1);
    expect(evaluateV2Gate(missingTaskToken).canAdvance).toBe(false);

    const forgedTaskState = makeCompleteGateSnapshot();
    forgedTaskState.tasks[0]!.state = 'commander_review';
    expect(evaluateV2Gate(forgedTaskState).canAdvance).toBe(false);

    const staleProjectToken = makeCompleteGateSnapshot();
    staleProjectToken.projectState = 'commander_final_validation';
    expect(evaluateV2Gate(staleProjectToken).canAdvance).toBe(false);
  });

  it('requires tasks to be completed and integration tasks to be integration_approved_stamped', () => {
    const snapshot = makeCompleteGateSnapshot();
    const integrationTask = snapshot.tasks.find((candidate) => candidate.scope !== 'task');
    if (!integrationTask) throw new Error('integration task fixture missing');
    integrationTask.state = 'commander_review';
    expect(evaluateV2Gate(snapshot as any).canAdvance).toBe(false);
  });

  it('strictly parses projectExceptionState and rejects unknown snapshot fields', () => {
    const emptyException = makeCompleteGateSnapshot() as any;
    emptyException.projectExceptionState = '';
    expect(evaluateV2Gate(emptyException).canAdvance).toBe(false);

    const extra = makeCompleteGateSnapshot() as any;
    extra.unapproved = true;
    expect(evaluateV2Gate(extra).canAdvance).toBe(false);
  });
});

describe('V7 P0 trusted review/stamp authority', () => {
  it('removes arbitrary issueStamp and makes writeReview immutable', async () => {
    const store = await makeStore();
    const snapshot = makeCompleteGateSnapshot();
    expect((store as any).issueStamp).toBeUndefined();

    const existing = snapshot.reviews[0]!;
    await store.writeReview(existing);
    await expect(
      store.writeReview({ ...existing, reason: 'different review reason' }),
    ).rejects.toThrow(/immutable|already exists|different/i);
  });

  it('issues HMAC-bound stamps only through a trusted authority and rejects tampering', async () => {
    const module = await import('../src/governance/review-authority.js');
    const store = await makeStore();
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const planReview = snapshot.reviews.find((candidate) => candidate.reviewId === planStamp.reviewId)!;
    const authority = new module.ReviewAuthority({
      store,
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: makeGovernancePlan(makeOrganization()),
    });

    const issued = await authority.submitReviewAndIssueStamp({
      review: planReview,
      stamp: planStamp,
      evidence: { plan },
    });
    expect(issued.stamp.issuerKeyId).toBe(TEST_STAMP_ISSUER_KEY_ID);
    expect(issued.stamp.signature).toMatch(/^hmac-sha256:/);

    const tampered = { ...issued.stamp, reviewerAgentId: 'review.attacker' };
    expect(authority.verifyStamp(tampered)).toBe(false);
  });

  it('cryptographically binds issued, revoked and invalidated stamp lifecycle states', async () => {
    const module = await import('../src/governance/review-authority.js');
    const store = await makeStore();
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const planReview = snapshot.reviews.find((candidate) => candidate.reviewId === planStamp.reviewId)!;
    const authority = new module.ReviewAuthority({
      store,
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });
    const issued = await authority.submitReviewAndIssueStamp({
      review: planReview,
      stamp: planStamp,
      evidence: { plan },
    });
    const revoked = await store.revokeStamp(issued.stamp.stampId, {
      revokedAt: '2026-11-25T12:30:00.000Z',
    });
    expect(authority.verifyStamp(revoked)).toBe(true);
    expect(authority.verifyStamp(issued.stamp)).toBe(false);
    expect(
      authority.verifyStamp({
        ...revoked,
        status: 'issued',
        revokedAt: null,
      } as typeof revoked),
    ).toBe(false);
  });

  it('issues PASS gate receipts that target the actual post-review task state', async () => {
    const module = await import('../src/governance/review-authority.js');
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const planReview = snapshot.reviews.find((candidate) => candidate.reviewId === planStamp.reviewId)!;
    const authority = new module.ReviewAuthority({
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });
    const submitted = await authority.submitReviewForReceipt({
      review: planReview,
      evidence: { plan },
    });
    expect(submitted.receipt.toState).toBe('plan_approved');
  });

  it('rejects reviews whose task/workflow/scope do not match the actual plan evidence', async () => {
    const module = await import('../src/governance/review-authority.js');
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const planReview = snapshot.reviews.find((candidate) => candidate.reviewId === planStamp.reviewId)!;
    const authority = new module.ReviewAuthority({
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });

    await expect(
      authority.submitReviewForReceipt({
        review: { ...planReview, workflowId: 'WF-VICTIM', taskId: 'T-VICTIM' },
        evidence: { plan },
      }),
    ).rejects.toThrow(/workflow|task/i);

    await expect(
      authority.submitReviewForReceipt({
        review: {
          ...planReview,
          taskScope: 'department_integration',
          integrationAttempt: 1,
        } as ReviewDecisionV2,
        evidence: { plan },
      }),
    ).rejects.toThrow(/scope|integrationAttempt/i);
  });

  it('binds IntegrationStamp.attempt to integrationAttempt, not taskAttempt', async () => {
    const module = await import('../src/governance/review-authority.js');
    const snapshot = makeCompleteGateSnapshot();
    const integration = snapshot.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === 'development',
    )!;
    const stamp = snapshot.stamps.find(
      (candidate): candidate is IntegrationStamp => candidate.stampId === integration.reviewStampId,
    )!;
    const review = snapshot.reviews.find((candidate) => candidate.reviewId === stamp.reviewId)!;
    const authority = new module.ReviewAuthority({
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });
    expect(() =>
      (authority as any).bindStampToReview(
        { ...review, attempt: 2, integrationAttempt: 1 },
        { ...stamp, attempt: 1 },
      ),
    ).not.toThrow();
  });

  it('rejects a reviewer that is not the exact approved arrangement', async () => {
    const module = await import('../src/governance/review-authority.js');
    const store = await makeStore();
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const spoofed = {
      ...snapshot.reviews.find((candidate) => candidate.reviewId === planStamp.reviewId)!,
      reviewerAgentId: 'review.attacker.plan',
    };
    const authority = new module.ReviewAuthority({
      store,
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });

    await expect(
      authority.submitReviewAndIssueStamp({ review: spoofed, stamp: planStamp, evidence: { plan } }),
    ).rejects.toThrow(/reviewer|arrangement|approved/i);
  });
});

describe('V7 P1 signed user acceptance', () => {
  it('rejects unsigned user acceptance and unproven project done transitions', async () => {
    const snapshot = makeCompleteGateSnapshot() as any;
    snapshot.userAcceptance = { accepted: true, evidence: 'self asserted' };
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);

    const project: ProjectV2 = {
      projectId: 'P-V7',
      workflowId: 'WF-V7',
      state: 'awaiting_user_acceptance',
    };
    expect(transitionProjectV2(project, { type: 'user_accepted' } as any).accepted).toBe(false);
  });

  it('accepts user acceptance only when the signature and artifact hash verify', async () => {
    const module = await import('../src/governance/review-authority.js');
    const snapshot = makeCompleteGateSnapshot() as any;
    const projectIntegration = snapshot.integrations.find(
      (candidate: any) => candidate.scope === 'project',
    );
    const output = snapshot.artifacts.find(
      (candidate: any) => candidate.artifactId === projectIntegration.outputArtifactId,
    );
    const authority = new module.ReviewAuthority({
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });
    const acceptance = authority.createUserAcceptance({
      accepted: true,
      evidence: 'user clicked accept',
      workflowId: 'WF-V2-001',
      projectArtifactHash: output.contentHash,
    });
    snapshot.userAcceptance = acceptance;
    const probeOptions = { authority: authority.verifier };
    expect(evaluateV2Gate(snapshot, probeOptions).canAdvance).toBe(true);

    expect(
      evaluateV2Gate({ ...snapshot, userAcceptance: { ...acceptance, accepted: false } }, probeOptions).canAdvance,
    ).toBe(false);
  });

  it('atomically binds project acceptance to the commander and final artifact hash', async () => {
    const module = await import('../src/governance/review-authority.js');
    const snapshot = makeCompleteGateSnapshot();
    const projectIntegration = snapshot.integrations.find(
      (candidate) => candidate.scope === 'project',
    )!;
    const output = snapshot.artifacts.find(
      (candidate) => candidate.artifactId === projectIntegration.outputArtifactId,
    )!;
    const authority = new module.ReviewAuthority({
      secret: TEST_STAMP_SECRET,
      issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
      governancePlan: snapshot.governancePlan,
    });
    const acceptance = authority.createUserAcceptance({
      accepted: true,
      evidence: 'user accepted final artifact',
      workflowId: snapshot.workflowId,
      projectArtifactHash: output.contentHash,
    });
    const project: ProjectV2 = {
      projectId: 'P-V7',
      workflowId: snapshot.workflowId,
      state: 'awaiting_user_acceptance',
    };
    expect(
      transitionProjectV2(
        project,
        { type: 'user_accepted', acceptance },
        {
          authority,
          expectedCommanderAgentId: snapshot.organization.commanderAgentId,
          expectedProjectArtifactHash: output.contentHash,
        },
      ).accepted,
    ).toBe(true);
    expect(
      transitionProjectV2(
        project,
        { type: 'user_accepted', acceptance },
        {
          authority,
          expectedCommanderAgentId: snapshot.organization.commanderAgentId,
          expectedProjectArtifactHash: hash('other artifact'),
        },
      ).accepted,
    ).toBe(false);
  });
});

describe('V7 P1 source failure budgets and stale integration proof', () => {
  it('increments both integrationAttempt and source attempt and blocks when either budget is exhausted', () => {
    const integration = task({
      taskId: 'T-int',
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      attempt: 1,
      retryBudget: 2,
      integrationAttempt: 1,
      integrationRetryBudget: 2,
    });
    const source = task({
      taskId: 'T-source',
      agentId: 'development.frontend',
      state: 'completed',
      attempt: 1,
      retryBudget: 2,
    });
    const failure = review('integration', 'FAIL', {
      taskId: integration.taskId,
      failureClass: 'source_content',
      sourceTaskId: source.taskId,
      sourceAgentId: source.agentId!,
      reworkOwner: source.agentId!,
      integrationAttempt: 1,
      attempt: 1,
    });

    const receipt = TEST_STAMP_ISSUER.createGateReceipt({
      workflowId: integration.workflowId,
      taskId: integration.taskId,
      taskScope: integration.scope,
      transition: 'apply_review',
      fromState: integration.state,
      toState: 'rework_required',
      attempt: integration.attempt,
      integrationAttempt: integration.integrationAttempt!,
      reviewId: failure.reviewId,
      reviewHash: hash(failure),
      reviewResult: 'FAIL',
      actorAgentId: failure.reviewerAgentId,
    });
    const result = applyReviewResultV2(
      integration,
      failure,
      2,
      source,
      { authority: TEST_STAMP_ISSUER, gateReceipt: receipt, integrationInputTasks: [source], invalidateStampId: 'IS-old-integration' } as any,
    ) as any;
    expect(result.task.integrationAttempt).toBe(2);
    expect(result.sourceTask.attempt).toBe(2);
    expect(result.invalidatedStampIds).toContain('IS-old-integration');

    const sourceExhausted = applyReviewResultV2(
      integration,
      failure,
      2,
      { ...source, attempt: 2, retryBudget: 2 },
      { authority: TEST_STAMP_ISSUER, gateReceipt: receipt, integrationInputTasks: [source], invalidateStampId: 'IS-old-integration' } as any,
    ) as any;
    expect(sourceExhausted.task.state).toBe('blocked');
    expect(sourceExhausted.sourceTask.state).toBe('blocked');
  });

  it('keeps task attempt and integrationAttempt independent in FAIL receipts', () => {
    const integratorAgentId = 'integration.department.development';
    const integration = task({
      taskId: 'T-int-independent',
      agentId: integratorAgentId,
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      attempt: 3,
      retryBudget: 2,
      integrationAttempt: 2,
      integrationRetryBudget: 3,
    });
    const failure = review('integration', 'FAIL', {
      taskId: integration.taskId,
      failureClass: 'merge_operation',
      sourceTaskId: integration.taskId,
      sourceAgentId: integratorAgentId,
      reworkOwner: integratorAgentId,
      producerAgentIds: [integratorAgentId],
      attempt: 3,
      integrationAttempt: 2,
    });
    const gateReceipt = TEST_STAMP_ISSUER.createGateReceipt({
      workflowId: integration.workflowId,
      taskId: integration.taskId,
      taskScope: integration.scope,
      transition: 'apply_review',
      fromState: integration.state,
      toState: 'rework_required',
      attempt: integration.attempt,
      integrationAttempt: integration.integrationAttempt!,
      reviewId: failure.reviewId,
      reviewHash: hash(failure),
      reviewResult: 'FAIL',
      actorAgentId: failure.reviewerAgentId,
    });
    const result = applyReviewResultV2(integration, failure, 2, undefined, {
      authority: TEST_STAMP_ISSUER,
      gateReceipt,
      invalidateStampId: 'IS-previous',
    });
    expect(result.accepted).toBe(true);
    expect(result.task.attempt).toBe(3);
    expect(result.task.integrationAttempt).toBe(3);
    expect(result.invalidatedStampIds).toEqual(['IS-previous']);
  });

  it('rejects source ownership evidence that is absent from the integration input graph', () => {
    const integration = task({
      taskId: 'T-int',
      scope: 'department_integration',
      state: 'integration_artifact_reviewing',
      integrationAttempt: 1,
    });
    const source = task({ taskId: 'T-source', agentId: 'development.frontend', state: 'completed' });
    const failure = review('integration', 'FAIL', {
      taskId: integration.taskId,
      failureClass: 'source_contract',
      sourceTaskId: source.taskId,
      sourceAgentId: source.agentId!,
      reworkOwner: source.agentId!,
    });
    const result = applyReviewResultV2(integration, failure, 2, source, {
      integrationInputTasks: [],
    } as any);
    expect(result.accepted).toBe(false);
  });
});

describe('V7 P1 deterministic integration inputs and contract hash chain', () => {
  it('requires the department Agent ArtifactStamp plus every active team ArtifactStamp', () => {
    const snapshot = makeCompleteGateSnapshot();
    const integration = snapshot.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === 'development',
    )!;
    const departmentStamp = snapshot.stamps.find(
      (candidate): candidate is ArtifactStamp =>
        candidate.stampType === 'ArtifactStamp' && candidate.targetId === 'ART-development-A1',
    )!;
    expect(integration.inputStamps).toContain(departmentStamp.stampId);
    expect(integration.inputStamps).toEqual(
      expect.arrayContaining([
        'AS-development.frontend-A1',
        'AS-development.backend-A1',
        'AS-development.database-A1',
      ]),
    );
  });

  it('puts integration contract IDs and version hashes into the verified hash chain', () => {
    const snapshot = makeCompleteGateSnapshot();
    const integrationPlan = snapshot.integrationPlans[0] as IntegrationPlan & {
      contractIds?: string[];
      contractVersionHashes?: string[];
    };
    integrationPlan.contractIds = ['tampered-contract'];
    integrationPlan.contractVersionHashes = [hash('tampered-version')];
    expect(evaluateV2Gate(snapshot as any).canAdvance).toBe(false);
  });
});

describe('V7 P1 external decision and criteria validation', () => {
  it('safe-parses commander adjudication and enforces decision to nextState', () => {
    const blocked = task({
      taskId: 'T-dev',
      state: 'commander_review',
      attempt: 3,
      retryBudget: 2,
    });
    const invalid = {
      adjudicationId: 'ADJ-V7',
      workflowId: blocked.workflowId,
      taskId: blocked.taskId,
      commanderAgentId: 'commander',
      blockedAfterAttempt: 3,
      decision: 'return_to_plan',
      nextState: 'executing',
      reason: 'invalid pairing',
      conditions: ['must not pass'],
      evidence: ['evidence'],
      createdAt: '2026-11-25T12:00:00.000Z',
    };
    expect(adjudicateBlockedV2(blocked, invalid as any, 'commander').accepted).toBe(false);
  });

  it('recomputes criteriaHash from actual structured criteria', () => {
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]! as ConstructionPlan & {
      criteria?: Array<{ criterionId: string; description: string }>;
    };
    plan.criteria = [{ criterionId: 'deliverable', description: 'delivered' }];
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    planStamp.planHash = hash(plan);
    planStamp.targetHash = hash(plan);
    expect(verifyPlanStamp(plan, planStamp).valid).toBe(false);
  });

  it('requires PASS review criteria to cover every acceptance key', () => {
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.targetId === plan.planId,
    )!;
    const planReview = snapshot.reviews.find((candidate) => candidate.reviewId === planStamp.reviewId)!;
    planReview.criteria = [
      { criterionId: 'unrelated-key', passed: true, evidence: 'not an acceptance key' },
    ];
    expect(evaluateV2Gate(snapshot as any).canAdvance).toBe(false);
  });
});

describe('V7 P2 PeerHub participant and contract-change identity', () => {
  it('requires a direct agent target participant set to equal sender plus target', async () => {
    const store = await makeStore();
    const hub = new PeerHub(store, makeOrganization());
    await expect(
      hub.publish({
        workflowId: 'WF-V7',
        topic: 'direct hard stop',
        message: directMessage(),
        participants: [
          { agentId: 'development.frontend', level: 'team' },
          { agentId: 'development.backend', level: 'team' },
          { agentId: 'development.database', level: 'team' },
        ],
      }),
    ).rejects.toThrow(/participant/i);
  });

  it('requires contractChange.changedByAgentId to equal the message sender', async () => {
    const store = await makeStore();
    const hub = new PeerHub(store, makeOrganization());
    const message = directMessage({
      purpose: 'contract_alignment',
      contractChange: {
        contractId: 'books-api',
        fromVersion: 'v1',
        toVersion: 'v2',
        changedByAgentId: 'development.backend',
        affectedTaskIds: ['T-dev'],
        notifiedAgentIds: ['development.frontend', 'development.backend'],
        notifiedDepartmentIds: ['development'],
        requiresCommanderApproval: true,
      },
    });
    await expect(
      hub.publish({ workflowId: 'WF-V7', topic: 'contract change', message }),
    ).rejects.toThrow(/changedByAgentId|sender/i);
  });
});

describe('V7 P2 adjudication clears project attention', () => {
  it('emits task_unblocked and clears matching project attention', () => {
    const blocked = task({
      taskId: 'T-dev',
      state: 'commander_review',
      attempt: 3,
      retryBudget: 2,
      blockedReason: 'budget exhausted',
    });
    const adjudication = {
      adjudicationId: 'ADJ-V7-UNBLOCK',
      workflowId: blocked.workflowId,
      taskId: blocked.taskId,
      commanderAgentId: 'commander',
      blockedAfterAttempt: 3,
      decision: 'resume_execution' as const,
      nextState: 'executing' as const,
      reason: 'resume with conditions',
      conditions: ['stay in scope'],
      evidence: ['commander evidence'],
      createdAt: '2026-11-25T12:00:00.000Z',
    };
    expect(adjudicateBlockedV2(blocked, adjudication, 'commander').accepted).toBe(false);
    const result = adjudicateWithReceipt(blocked, adjudication) as any;
    expect(result.accepted).toBe(true);
    expect(result.projectAttentionRequired).toBe('task_unblocked');

    const project: ProjectV2 = {
      projectId: 'P-V7',
      workflowId: 'WF-V7',
      state: 'collecting_active_departments',
      attentionRequired: 'task_blocked',
      attentionTaskId: 'T-dev',
    };
    expect(
      transitionProjectV2(project, { type: 'task_unblocked', taskId: 'T-other' }).accepted,
    ).toBe(false);
    const unblocked = transitionProjectV2(project, { type: 'task_unblocked', taskId: 'T-dev' });
    expect(unblocked.accepted).toBe(true);
    expect(unblocked.project.attentionRequired).toBeUndefined();
    expect(unblocked.project.attentionTaskId).toBeUndefined();
  });
});



describe('V7 second-round bypass regressions', () => {
  it('binds supplied inputStamps to the exact sourceEvidence objects', () => {
    const snapshot = makeCompleteGateSnapshot();
    const integration = snapshot.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === 'development',
    )!;
    const integrationPlan = snapshot.integrationPlans.find(
      (candidate) => candidate.planId === integration.planId,
    )!;
    const integrationStamp = snapshot.stamps.find(
      (candidate): candidate is IntegrationStamp =>
        candidate.stampId === integration.reviewStampId,
    )!;
    const planStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampId === integration.planStampId,
    )!;
    const outputArtifact = snapshot.artifacts.find(
      (candidate) => candidate.artifactId === integration.outputArtifactId,
    )!;
    const firstInputId = integration.inputStamps[0]!;
    const inputStamp = snapshot.stamps.find((candidate) => candidate.stampId === firstInputId)!;
    const inputArtifact = snapshot.artifacts.find(
      (candidate) =>
        candidate.artifactId === inputStamp.targetId &&
        candidate.producerAgentId === inputStamp.producerAgentIds[0],
    )!;
    const inputPlan = snapshot.plans.find(
      (candidate) => candidate.planId === inputArtifact.planRef.replace(/^plans\//, '').replace(/\.md$/, ''),
    ) ?? snapshot.plans.find((candidate) => candidate.taskId === inputArtifact.taskId)!;
    const inputRecord = snapshot.records.find(
      (candidate) => candidate.taskId === inputArtifact.taskId,
    )!;
    const inputPlanStamp = snapshot.stamps.find(
      (candidate): candidate is PlanStamp =>
        candidate.stampType === 'PlanStamp' && candidate.stampId === inputArtifact.planStampId,
    )!;
    const forgedInput = { ...inputStamp, targetHash: hash('forged-input-hash') };
    const supplied = integration.inputStamps.map((stampId) =>
      stampId === firstInputId ? forgedInput : snapshot.stamps.find((candidate) => candidate.stampId === stampId)!,
    );
    const evidence = [{
      stamp: inputStamp,
      plan: inputPlan,
      record: inputRecord,
      artifact: inputArtifact,
      planStamp: inputPlanStamp,
    }];

    const result = verifyIntegrationInputs(
      {
        integration,
        plan: integrationPlan,
        outputArtifact,
        planStamp,
        stamp: integrationStamp,
        inputStamps: supplied,
        sourceEvidence: evidence,
      },
      { verifySignature: () => true },
    );
    expect(result.valid).toBe(false);
    expect(result.code).toBe('INPUT_STAMP_INVALID');
  });

  it('requires review actors to be registered cross-cutting review-department agents', () => {
    const spoofed = makeGovernancePlan(makeOrganization());
    spoofed.reviewArrangements[0]!.planReviewerAgentId = 'review.attacker.plan';
    expect(validateV2Plan(spoofed).valid).toBe(false);

    const spoofedIntegration = makeGovernancePlan(makeOrganization());
    spoofedIntegration.integrations[0]!.artifactReviewerAgentId = 'review.attacker.integration';
    expect(validateV2Plan(spoofedIntegration).valid).toBe(false);
  });

  it.each([
    ['exceptionState', { state: 'executing', exceptionState: 'waiting_for_user' }],
    ['commander_review', { state: 'commander_review' }],
    ['cancelled', { state: 'cancelled' }],
    ['completed', { state: 'completed' }],
  ] as const)('rejects applyReviewResult from %s', (_label, overrides) => {
    const result = applyReviewResultV2(
      task(overrides as Partial<TaskV2>),
      review('plan', 'PASS'),
      2,
    );
    expect(result.accepted).toBe(false);
  });

  it.each([
    'created',
    'plan_drafting',
    'executing',
    'commander_review',
    'plan_rework_required',
    'artifact_rework_required',
    'source_rework_required',
    'integration_rework_required',
    'cancelled',
  ])('final gate rejects project state %s', (projectState) => {
    const snapshot = makeCompleteGateSnapshot() as any;
    snapshot.projectState = projectState;
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });

  it.each([
    ['task', 'continue_integration'],
    ['department_integration', 'resume_execution'],
    ['project_integration', 'return_to_plan'],
  ] as const)('rejects adjudication decision %s for %s scope', (scope, decision) => {
    const blocked = task({
      taskId: 'T-scope',
      scope,
      state: 'commander_review',
      attempt: 3,
      retryBudget: 2,
    });
    const nextState =
      decision === 'continue_integration'
        ? 'integrating'
        : decision === 'resume_execution'
          ? 'executing'
          : 'plan_drafting';
    const adjudication = {
      adjudicationId: 'ADJ-SCOPE',
      workflowId: blocked.workflowId,
      taskId: blocked.taskId,
      commanderAgentId: 'commander',
      blockedAfterAttempt: 3,
      decision,
      nextState,
      reason: 'scope mismatch probe',
      conditions: ['must be rejected'],
      evidence: ['evidence'],
      createdAt: '2026-11-25T12:00:00.000Z',
    };
    expect(adjudicateWithReceipt(blocked, adjudication as CommanderAdjudication).accepted).toBe(false);
  });

  it('requires every review, stamp and integration workflowId to equal the snapshot workflowId', () => {
    const snapshot = makeCompleteGateSnapshot() as any;
    snapshot.workflowId = 'WF-OTHER';
    expect(evaluateV2Gate(snapshot).canAdvance).toBe(false);
  });

  it('strictly parses governance-plan arrays/items and fails closed on null projectExceptionState', () => {
    const unknownTaskField = makeCompleteGateSnapshot() as any;
    unknownTaskField.governancePlan.tasks[0].attackerControlled = true;
    expect(evaluateV2Gate(unknownTaskField).canAdvance).toBe(false);

    const duplicateArrangement = makeCompleteGateSnapshot() as any;
    duplicateArrangement.governancePlan.reviewArrangements.push({
      ...duplicateArrangement.governancePlan.reviewArrangements[0],
    });
    expect(evaluateV2Gate(duplicateArrangement).canAdvance).toBe(false);

    const nullException = makeCompleteGateSnapshot() as any;
    nullException.projectExceptionState = null;
    expect(evaluateV2Gate(nullException).canAdvance).toBe(false);
  });

  it('rejects duplicate acceptance criterion IDs in ConstructionRecord', () => {
    const record = makeCompleteGateSnapshot().records[0]!;
    const duplicate = {
      ...record,
      acceptanceResults: [
        ...record.acceptanceResults,
        { ...record.acceptanceResults[0]! },
      ],
    };
    expect(ConstructionRecordSchema.safeParse(duplicate).success).toBe(false);
  });

  it('serializes immutable writes across independent V2Store instances', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-v7-cross-store-'));
    roots.push(root);
    const firstStore = new V2Store(root);
    const secondStore = new V2Store(root);
    await Promise.all([firstStore.init(), secondStore.init()]);
    const plan = makeCompleteGateSnapshot().plans[0]!;
    const changed = { ...plan, goal: 'different concurrent goal' };
    const results = await Promise.allSettled([
      firstStore.writePlan(plan),
      secondStore.writePlan(changed),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
  });

  it('preflights review/stamp conflicts before persisting a partial review', async () => {
    const store = await makeStore();
    const snapshot = makeCompleteGateSnapshot();
    const review = snapshot.reviews[0]!;
    const stamp = snapshot.stamps.find(
      (candidate) => candidate.reviewId === review.reviewId,
    )!;
    store.attachStampIssuer(TEST_STAMP_ISSUER);
    await store.commitReviewAndStamp(review, stamp);

    const secondReview = { ...review, reviewId: 'R-SECOND-ATOMIC' };
    const secondStamp = TEST_STAMP_ISSUER.signStamp({
      ...stamp,
      reviewId: secondReview.reviewId,
    });
    await expect(store.commitReviewAndStamp(secondReview, secondStamp)).rejects.toThrow(
      /already exists|different content/i,
    );
    expect(await store.readReview(secondReview.reviewId)).toBeNull();
  });

  it('does not overwrite plan, record, review, artifact or integration evidence by ID', async () => {
    const store = await makeStore();
    const snapshot = makeCompleteGateSnapshot();
    const plan = snapshot.plans[0]!;
    const record = snapshot.records[0]!;
    const reviewRecord = snapshot.reviews[0]!;
    const integration = snapshot.integrations[0]!;

    await store.writePlan(plan);
    await store.writeRecord(record);
    await store.writeReview(reviewRecord);
    await store.writeIntegration(integration);

    await expect(store.writePlan({ ...plan, goal: 'different plan goal' })).rejects.toThrow(
      /immutable|already|different/i,
    );
    await expect(store.writeRecord({ ...record, summary: 'different record summary' })).rejects.toThrow(
      /immutable|already|different/i,
    );
    await expect(
      store.writeReview({ ...reviewRecord, reason: 'different review reason' } as any),
    ).rejects.toThrow(/immutable|already|different/i);
    await expect(
      store.writeIntegration({ ...integration, summary: 'different integration summary' }),
    ).rejects.toThrow(/immutable|already|different/i);
  });
});




