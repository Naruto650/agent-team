import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  PeerHub,
  ReviewAuthority,
  V2Store,
  adjudicateBlockedV2,
  validateV2Plan,
  verifyArtifactStamp,
  verifyIntegrationInputs,
  verifyPlanStamp,
} from '@agent-team/core';
import {
  ArtifactSchema,
  CommanderAdjudicationSchema,
  ConstructionPlanSchema,
  ConstructionRecordSchema,
  DecisionRecordSchema,
  DecisionRequestSchema,
  EscalationSchema,
  GateReceiptSchema,
  IntegrationRecordV2Schema,
  OrganizationV2Schema,
  PeerMessageSchema,
  PeerParticipantSchema,
  ReviewDecisionV2Schema,
  StampSchema,
  TaskStateTokenSchema,
} from '@agent-team/shared';
import type {
  Artifact,
  CommanderAdjudication,
  DecisionRecord,
  DecisionRequest,
  Escalation,
  GateReceipt,
  IntegrationRecordV2,
  IntegrationStamp,
  OrganizationV2,
  PeerMessage,
  PeerParticipant,
  ReviewDecisionV2,
  Stamp,
  TaskStateToken,
} from '@agent-team/shared';
import type {
  IntegrationSourceEvidence,
  TaskV2,
  V2GovernancePlan,
} from '@agent-team/core';
import { TaskV2Schema } from '@agent-team/core';

export interface V2StateMcpServiceOptions {
  root: string;
  callerAgentId: string;
  organization: OrganizationV2;
  authoritySecret: string;
  issuerKeyId: string;
  governancePlan?: V2GovernancePlan;
}

export interface PublishPeerMessageRequest {
  workflowId: string;
  topic: string;
  message: PeerMessage;
  participants?: PeerParticipant[];
}

export interface AdjudicateBlockedRequest {
  task: TaskV2;
  adjudication: CommanderAdjudication;
  stateToken: TaskStateToken;
  gateReceipt: GateReceipt;
  invalidateStampId?: string;
  integrationInputTasks?: TaskV2[];
}

export class V2StateMcpService {
  readonly store: V2Store;
  readonly authority: ReviewAuthority;
  private readonly peerHub: PeerHub;
  private readonly callerAgentId: string;
  private readonly organization: OrganizationV2;
  private initialized?: Promise<void>;

  constructor(options: V2StateMcpServiceOptions) {
    this.organization = OrganizationV2Schema.parse(options.organization);
    if (options.governancePlan) {
      const validation = validateV2Plan(options.governancePlan);
      if (!validation.valid) {
        throw new Error(`V2 governance plan is invalid: ${validation.errors.join('; ')}`);
      }
    }
    if (!this.organization.agents.some((agent) => agent.agentId === options.callerAgentId)) {
      throw new Error(`MCP caller is not a registered agent: ${options.callerAgentId}`);
    }
    this.callerAgentId = options.callerAgentId;
    this.store = new V2Store(options.root);
    this.authority = new ReviewAuthority({
      store: this.store,
      secret: options.authoritySecret,
      issuerKeyId: options.issuerKeyId,
      ...(options.governancePlan ? { governancePlan: options.governancePlan } : {}),
    });
    this.peerHub = new PeerHub(this.store, this.organization);
  }

  getCallerAgentId(): string {
    return this.callerAgentId;
  }

  async initialize(): Promise<void> {
    this.initialized ??= this.store.init();
    await this.initialized;
  }

  private assertCaller(expectedAgentId: string, operation: string): void {
    if (this.callerAgentId !== expectedAgentId) {
      throw new Error(`${operation} caller ${this.callerAgentId} cannot impersonate ${expectedAgentId}`);
    }
  }

  private assertCommander(operation: string): void {
    this.assertCaller(this.organization.commanderAgentId, operation);
  }

  async submitConstructionPlan(input: unknown) {
    await this.initialize();
    const plan = ConstructionPlanSchema.parse(input);
    this.assertCaller(plan.agentId, 'submit_construction_plan');
    return this.store.writePlan(plan);
  }

  async submitConstructionRecord(input: unknown) {
    await this.initialize();
    const record = ConstructionRecordSchema.parse(input);
    this.assertCaller(record.agentId, 'submit_construction_record');
    return this.store.writeRecord(record);
  }

  async submitArtifact(input: unknown) {
    await this.initialize();
    const artifact = ArtifactSchema.parse(input);
    this.assertCaller(artifact.producerAgentId, 'submit_artifact');
    return this.store.writeArtifact(artifact);
  }

  async recordReview(reviewInput: unknown, stampInput?: unknown) {
    await this.initialize();
    const review = ReviewDecisionV2Schema.parse(reviewInput);
    this.assertCaller(review.reviewerAgentId, 'record_review');
    if (review.result === 'FAIL') {
      return { review: await this.store.writeReview(review), stamp: null };
    }
    if (stampInput === undefined) {
      throw new Error('PASS review requires a signed stamp; FAIL review does not');
    }
    const stamp = StampSchema.parse(stampInput);
    return this.store.commitReviewAndStamp(review, stamp);
  }

  async recordIntegration(input: unknown) {
    await this.initialize();
    const integration = IntegrationRecordV2Schema.parse(input);
    this.assertCaller(integration.integratorAgentId, 'record_integration');
    return this.store.writeIntegration(integration);
  }

  async publishPeerMessage(input: PublishPeerMessageRequest) {
    await this.initialize();
    const message = PeerMessageSchema.parse(input.message);
    this.assertCaller(message.senderAgentId, 'publish_peer_message');
    const participants = input.participants?.map((participant) => PeerParticipantSchema.parse(participant));
    return this.peerHub.publish({
      workflowId: input.workflowId,
      topic: input.topic,
      message,
      ...(participants ? { participants } : {}),
    });
  }

  async readPeerThread(communicationId: string) {
    await this.initialize();
    const thread = await this.peerHub.read(communicationId);
    if (!thread) return null;
    if (
      this.callerAgentId !== this.organization.commanderAgentId &&
      !thread.participants.some((participant) => participant.agentId === this.callerAgentId)
    ) {
      throw new Error('peer thread is visible only to its participants and the commander');
    }
    return thread;
  }

  async resolvePeerThread(communicationId: string) {
    await this.initialize();
    const thread = await this.peerHub.read(communicationId);
    if (!thread) throw new Error(`peer communication not found: ${communicationId}`);
    if (!thread.participants.some((participant) => participant.agentId === this.callerAgentId)) {
      throw new Error('only a peer thread participant may resolve it');
    }
    return this.peerHub.resolve(communicationId);
  }

  async submitEscalation(input: unknown) {
    await this.initialize();
    const escalation = EscalationSchema.parse(input);
    this.assertCaller(escalation.sourceAgentId, 'submit_escalation');
    return this.peerHub.escalate(escalation);
  }

  async requestUserDecision(input: unknown) {
    await this.initialize();
    const request = DecisionRequestSchema.parse(input);
    this.assertCommander('request_user_decision');
    if (request.commanderAgentId !== this.callerAgentId) {
      throw new Error('decision request commander does not match the authenticated caller');
    }
    return this.store.writeDecisionRequest(request);
  }

  async recordUserDecision(input: unknown, decisionRequestId: string) {
    await this.initialize();
    const record = DecisionRecordSchema.parse(input);
    this.assertCommander('record_user_decision');
    const request = await this.store.readDecisionRequest(decisionRequestId);
    if (!request) throw new Error(`decision request not found: ${decisionRequestId}`);
    if (request.status !== 'waiting_for_user') {
      throw new Error('decision request is not waiting for user input');
    }
    if (record.decisionRequestId !== request.decisionRequestId) {
      throw new Error('decision record targets another request');
    }
    if (record.commanderSignature !== this.callerAgentId) {
      throw new Error('decision record commander signature does not match the authenticated commander');
    }
    return this.store.writeDecisionRecord(record);
  }

  async adjudicateBlocked(input: AdjudicateBlockedRequest) {
    await this.initialize();
    const task = TaskV2Schema.parse(input.task);
    const adjudication = CommanderAdjudicationSchema.parse(input.adjudication);
    const stateToken = TaskStateTokenSchema.parse(input.stateToken);
    const gateReceipt = GateReceiptSchema.parse(input.gateReceipt);
    this.assertCommander('adjudicate_blocked');
    if (adjudication.commanderAgentId !== this.callerAgentId) {
      throw new Error('adjudication commander does not match the authenticated commander');
    }
    const result = adjudicateBlockedV2(task, adjudication, this.callerAgentId, {
      authority: this.authority,
      stateToken,
      gateReceipt,
      ...(input.integrationInputTasks
        ? { integrationInputTasks: input.integrationInputTasks.map((item) => TaskV2Schema.parse(item)) }
        : {}),
      ...(input.invalidateStampId ? { invalidateStampId: input.invalidateStampId } : {}),
    });
    if (!result.accepted) return result;
    if (input.invalidateStampId) {
      await this.store.invalidateStamp(
        input.invalidateStampId,
        `commander adjudication ${adjudication.adjudicationId}`,
      );
    }
    return result;
  }

  async validateStamp(stampId: string) {
    await this.initialize();
    const stamp = await this.store.readStamp(stampId);
    if (!stamp) return { valid: false, code: 'MISSING_STAMP', reason: 'stamp not found' };
    if (!this.authority.verifyStamp(stamp)) {
      return { valid: false, code: 'STAMP_SIGNATURE_INVALID', reason: 'stamp signature or current lifecycle state is invalid' };
    }
    if (stamp.status !== 'issued') {
      return { valid: false, code: 'STAMP_NOT_ISSUED', reason: `stamp status is ${stamp.status}` };
    }
    const options = { verifySignature: (candidate: Stamp) => this.authority.verifyStamp(candidate) };
    if (stamp.stampType === 'PlanStamp') {
      const constructionPlan = await this.store.readPlan(stamp.targetId);
      const integrationPlan = constructionPlan ? null : await this.store.readIntegrationPlan(stamp.targetId);
      const plan = constructionPlan ?? integrationPlan;
      return plan ? verifyPlanStamp(plan, stamp, options) : { valid: false, code: 'MISSING_PLAN', reason: 'plan not found' };
    }
    if (stamp.stampType === 'ArtifactStamp') {
      const artifact = await this.store.readArtifact(stamp.targetId);
      const planStamp = await this.store.readStamp(artifact?.planStampId ?? '');
      const plan = planStamp ? await this.store.readPlan(planStamp.targetId) : null;
      const record = plan
        ? (await this.store.listRecords()).find(
            (candidate) =>
              candidate.planId === plan.planId &&
              candidate.taskId === plan.taskId &&
              candidate.agentId === artifact?.producerAgentId &&
              candidate.attempt === artifact?.attempt,
          ) ?? null
        : null;
      if (!artifact || !plan || !record || !planStamp || planStamp.stampType !== 'PlanStamp') {
        return { valid: false, code: 'MISSING_EVIDENCE', reason: 'artifact, plan, record or PlanStamp is missing' };
      }
      return verifyArtifactStamp(artifact, plan, record, stamp, planStamp, options);
    }
    const integration = (await this.store.listIntegrations()).find(
      (candidate) => candidate.reviewStampId === stamp.stampId,
    );
    if (!integration) {
      return { valid: false, code: 'MISSING_INTEGRATION', reason: 'integration record not found' };
    }
    const plan = await this.store.readIntegrationPlan(integration.planId);
    const planStamp = await this.store.readStamp(integration.planStampId);
    const outputArtifact = await this.store.readArtifact(integration.outputArtifactId);
    if (!plan || !planStamp || planStamp.stampType !== 'PlanStamp' || !outputArtifact) {
      return { valid: false, code: 'MISSING_EVIDENCE', reason: 'integration plan, PlanStamp or output artifact is missing' };
    }
    const inputStamps: Stamp[] = [];
    const sourceEvidence: IntegrationSourceEvidence[] = [];
    for (const inputStampId of integration.inputStamps) {
      const source = await this.buildSourceEvidence(inputStampId, new Set<string>());
      if (!source) {
        return { valid: false, code: 'INPUT_STAMP_INVALID', reason: `source evidence missing for ${inputStampId}` };
      }
      inputStamps.push(source.stamp);
      sourceEvidence.push(source);
    }
    return verifyIntegrationInputs(
      {
        integration,
        plan,
        outputArtifact,
        planStamp,
        stamp,
        inputStamps,
        sourceEvidence,
      },
      options,
    );
  }

  private async buildSourceEvidence(
    stampId: string,
    visited: Set<string>,
  ): Promise<IntegrationSourceEvidence | null> {
    if (visited.has(stampId)) return null;
    visited.add(stampId);
    const stamp = await this.store.readStamp(stampId);
    if (!stamp) return null;
    if (stamp.stampType === 'PlanStamp') {
      const plan = await this.store.readPlan(stamp.targetId);
      return plan ? { stamp, plan } : null;
    }
    if (stamp.stampType === 'ArtifactStamp') {
      const artifact = await this.store.readArtifact(stamp.targetId);
      const planStamp = await this.store.readStamp(artifact?.planStampId ?? '');
      const plan = planStamp ? await this.store.readPlan(planStamp.targetId) : null;
      const record = plan
        ? (await this.store.listRecords()).find(
            (candidate) =>
              candidate.planId === plan.planId &&
              candidate.taskId === plan.taskId &&
              candidate.agentId === artifact?.producerAgentId &&
              candidate.attempt === artifact?.attempt,
          ) ?? null
        : null;
      return artifact && plan && record && planStamp && planStamp.stampType === 'PlanStamp'
        ? { stamp, artifact, plan, record, planStamp }
        : null;
    }
    const integration = (await this.store.listIntegrations()).find(
      (candidate) => candidate.reviewStampId === stamp.stampId,
    );
    if (!integration) return null;
    const integrationPlan = await this.store.readIntegrationPlan(integration.planId);
    const planStamp = await this.store.readStamp(integration.planStampId);
    const outputArtifact = await this.store.readArtifact(integration.outputArtifactId);
    if (!integrationPlan || !planStamp || planStamp.stampType !== 'PlanStamp' || !outputArtifact) {
      return null;
    }
    const inputStamps: Stamp[] = [];
    const sourceEvidence: IntegrationSourceEvidence[] = [];
    for (const inputStampId of integration.inputStamps) {
      const source = await this.buildSourceEvidence(inputStampId, visited);
      if (!source) return null;
      inputStamps.push(source.stamp);
      sourceEvidence.push(source);
    }
    return {
      stamp,
      integration,
      integrationPlan,
      outputArtifact,
      planStamp,
      inputStamps,
      sourceEvidence,
    };
  }
}

export async function createV2StateMcpServiceFromEnv(
  projectRoot: string,
  env: NodeJS.ProcessEnv,
): Promise<V2StateMcpService | undefined> {
  const organizationPath = env.AGENT_TEAM_V2_ORGANIZATION_PATH;
  const governancePlanPath = env.AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH;
  const callerAgentId = env.AGENT_TEAM_AGENT_ID;
  const authoritySecret = env.AGENT_TEAM_AUTHORITY_SECRET;
  const issuerKeyId = env.AGENT_TEAM_AUTHORITY_KEY_ID;
  if (!organizationPath && !governancePlanPath && !callerAgentId && !authoritySecret && !issuerKeyId) {
    return undefined;
  }
  if (!organizationPath || !governancePlanPath || !callerAgentId || !authoritySecret || !issuerKeyId) {
    throw new Error(
      'V2 service requires AGENT_TEAM_V2_ORGANIZATION_PATH, AGENT_TEAM_V2_GOVERNANCE_PLAN_PATH, AGENT_TEAM_AGENT_ID, AGENT_TEAM_AUTHORITY_SECRET and AGENT_TEAM_AUTHORITY_KEY_ID',
    );
  }
  const organization = OrganizationV2Schema.parse(
    JSON.parse(await readFile(resolve(organizationPath), 'utf8')) as unknown,
  );
  const governancePlan = JSON.parse(
    await readFile(resolve(governancePlanPath), 'utf8'),
  ) as V2GovernancePlan;
  return new V2StateMcpService({
    root: projectRoot,
    callerAgentId,
    organization,
    governancePlan,
    authoritySecret,
    issuerKeyId,
  });
}
