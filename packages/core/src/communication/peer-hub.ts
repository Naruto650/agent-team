import {
  EscalationSchema,
  PeerCommunicationRecordSchema,
  PeerMessageSchema,
} from '@agent-team/shared';
import type {
  AgentIdentity,
  ContractChangeNotification,
  Escalation,
  OrganizationV2,
  PeerCommunicationRecord,
  PeerMessage,
  PeerParticipant,
} from '@agent-team/shared';
import { assertCommunicationAllowed } from '../governance/communication-policy.js';
import type { V2Store } from '../store/v2-store.js';

export interface PublishPeerMessageInput {
  workflowId: string;
  topic: string;
  message: PeerMessage;
  /**
   * Optional for direct agent targets (sender and target are inferred). Topic
   * communications must declare the peer participants explicitly.
   */
  participants?: readonly PeerParticipant[];
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function participantFor(agent: AgentIdentity): PeerParticipant {
  return { agentId: agent.agentId, level: agent.level };
}

function sameParticipantSet(
  left: readonly PeerParticipant[],
  right: readonly PeerParticipant[],
): boolean {
  const key = (participant: PeerParticipant) =>
    participant.level + ':' + participant.agentId;
  return (
    left.length === right.length &&
    new Set(left.map(key)).size === left.length &&
    left.every((participant) => right.some((candidate) => key(candidate) === key(participant)))
  );
}

function sameContractChange(
  left: ContractChangeNotification,
  right: ContractChangeNotification,
): boolean {
  return (
    left.contractId === right.contractId &&
    left.fromVersion === right.fromVersion &&
    left.toVersion === right.toVersion &&
    left.changedByAgentId === right.changedByAgentId
  );
}

/**
 * Shared same-level communication hub. Every publish is checked against the
 * organization communication policy; the user channel is never carried here.
 */
export class PeerHub {
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly store: V2Store,
    private readonly organization: OrganizationV2,
  ) {}

  async publish(input: PublishPeerMessageInput): Promise<PeerCommunicationRecord> {
    return this.enqueueMutation(() => this.publishLocked(input));
  }

  private async publishLocked(
    input: PublishPeerMessageInput,
  ): Promise<PeerCommunicationRecord> {
    const message = PeerMessageSchema.parse(input.message);
    assertCommunicationAllowed(
      this.organization,
      message.senderAgentId,
      message.target,
      message.purpose,
    );
    if (message.target.targetType === 'user') {
      throw new Error('PeerHub cannot carry user-channel messages');
    }

    const existing = await this.store.readPeerThread(message.communicationId);
    const sender = this.requireAgent(message.senderAgentId);
    if (sender.level !== message.senderLevel) {
      throw new Error(
        'peer message sender level ' + message.senderLevel + ' does not match ' + sender.agentId,
      );
    }

    const targetAgentId =
      message.target.targetType === 'agent' ? message.target.targetId : null;
    const declaredTopicParticipants =
      message.target.targetType === 'topic'
        ? message.target.participantAgentIds.map((agentId) =>
            participantFor(this.requireAgent(agentId)),
          )
        : [];
    const derivedParticipants = targetAgentId
      ? [participantFor(sender), participantFor(this.requireAgent(targetAgentId))]
      : declaredTopicParticipants;
    const requestedParticipants = input.participants
      ? input.participants.map((participant) => this.validateParticipant(participant))
      : [];
    const participants = existing?.participants ?? (
      requestedParticipants.length > 0 ? requestedParticipants : derivedParticipants
    );


    if (targetAgentId && !sameParticipantSet(participants, derivedParticipants)) {
      throw new Error('agent target participants must exactly equal sender plus target');
    }
    if (requestedParticipants.length > 0 && !sameParticipantSet(requestedParticipants, participants)) {
      throw new Error('peer participants cannot change within an existing communication thread');
    }
    if (message.target.targetType === 'topic') {
      const topicLevel = message.target.topicLevel;
      if (!sameParticipantSet(declaredTopicParticipants, participants)) {
        throw new Error('topic target participantAgentIds must exactly match peer participants');
      }
      if (participants.some((participant) => participant.level !== topicLevel)) {
        throw new Error('all topic participants must share the declared topic level');
      }
    }
    if (!participants.some((participant) => participant.agentId === sender.agentId)) {
      throw new Error('peer participants must include sender ' + sender.agentId);
    }
    if (targetAgentId && !participants.some((participant) => participant.agentId === targetAgentId)) {
      throw new Error('peer participants must include target ' + targetAgentId);
    }

    if (existing) {
      if (existing.workflowId !== input.workflowId || existing.topic !== input.topic) {
        throw new Error('peer communication ' + message.communicationId + ' workflow/topic cannot change');
      }
      if (existing.level !== message.senderLevel) {
        throw new Error('peer communication ' + message.communicationId + ' level cannot change');
      }
      const duplicate = existing.messages.find((item) => item.messageId === message.messageId);
      if (duplicate) {
        if (JSON.stringify(duplicate) !== JSON.stringify(message)) {
          throw new Error('peer message already exists with different content: ' + message.messageId);
        }
        return existing;
      }
    }

    const messages = existing ? [...existing.messages, message] : [message];
    const contractChanges = [...(existing?.contractChanges ?? [])];
    for (const peerMessage of messages) {
      const contractChange = peerMessage.contractChange;
      if (!contractChange) continue;
      if (contractChange.changedByAgentId !== peerMessage.senderAgentId) {
        throw new Error('contractChange.changedByAgentId must equal the message sender ' + peerMessage.senderAgentId);
      }
      if (!contractChanges.some((change) => sameContractChange(change, contractChange))) {
        contractChanges.push(contractChange);
      }
    }

    this.validateContractChanges(contractChanges, participants);

    const record = PeerCommunicationRecordSchema.parse({
      communicationId: message.communicationId,
      workflowId: input.workflowId,
      level: message.senderLevel,
      participants,
      topic: input.topic,
      messages,
      contractChanges,
      needsParentAttention: contractChanges.length > 0,
      parentDepartments: contractChanges.length > 0 ? this.parentDepartments(participants) : [],
      parentsNotified: contractChanges.length > 0,
      status: 'open',
      createdAt: existing?.createdAt ?? message.sentAt,
    });

    return this.store.writePeerMessage(record);
  }

  async read(communicationId: string): Promise<PeerCommunicationRecord | null> {
    return this.store.readPeerThread(communicationId);
  }

  async resolve(communicationId: string): Promise<PeerCommunicationRecord> {
    return this.enqueueMutation(() => this.resolveLocked(communicationId));
  }

  private async resolveLocked(communicationId: string): Promise<PeerCommunicationRecord> {
    const record = await this.store.readPeerThread(communicationId);
    if (!record) {
      throw new Error('peer communication not found: ' + communicationId);
    }
    if (record.status === 'resolved') {
      return record;
    }

    this.validateContractChanges(record.contractChanges, record.participants);
    const resolved = PeerCommunicationRecordSchema.parse({
      ...record,
      status: 'resolved',
    });
    return this.store.writePeerMessage(resolved);
  }

  async escalate(escalation: Escalation): Promise<Escalation> {
    return this.enqueueMutation(() => this.escalateLocked(escalation));
  }

  private async escalateLocked(escalation: Escalation): Promise<Escalation> {
    const parsed = EscalationSchema.parse(escalation);
    const source = this.requireAgent(parsed.sourceAgentId);
    if (source.level !== parsed.sourceLevel) {
      throw new Error(
        'escalation source level ' + parsed.sourceLevel + ' does not match ' + source.agentId,
      );
    }

    const expectedParentPath =
      source.level === 'team'
        ? [source.departmentId, this.organization.commanderAgentId]
        : [this.organization.commanderAgentId];
    if (!expectedParentPath[0] || parsed.parentPath[0] !== expectedParentPath[0]) {
      throw new Error(
        'escalation parent path does not follow the organization hierarchy from ' + source.agentId,
      );
    }
    if (
      source.level === 'team' &&
      parsed.parentPath.length > 1 &&
      parsed.parentPath[1] !== this.organization.commanderAgentId
    ) {
      throw new Error(
        'escalation parent path does not follow the organization hierarchy from ' + source.agentId,
      );
    }
    if (source.level !== 'team' && parsed.parentPath.length !== 1) {
      throw new Error(
        'escalation parent path does not follow the organization hierarchy from ' + source.agentId,
      );
    }

    return this.store.writeEscalation(parsed);
  }

  private enqueueMutation<T>(mutation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(() => mutation());
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private requireAgent(agentId: string): AgentIdentity {
    const agent = this.organization.agents.find((candidate) => candidate.agentId === agentId);
    if (!agent) {
      throw new Error('unknown agent: ' + agentId);
    }
    return agent;
  }

  private validateParticipant(participant: PeerParticipant): PeerParticipant {
    const agent = this.requireAgent(participant.agentId);
    if (agent.level !== participant.level) {
      throw new Error(
        'peer participant level ' + participant.level + ' does not match ' + participant.agentId,
      );
    }
    return participantFor(agent);
  }

  private parentDepartments(participants: readonly PeerParticipant[]): string[] {
    return unique(
      participants.map((participant) => {
        const agent = this.requireAgent(participant.agentId);
        if (agent.level === 'team') {
          if (!agent.departmentId) {
            throw new Error('team participant has no owning department: ' + agent.agentId);
          }
          return agent.departmentId;
        }
        return this.organization.commanderAgentId;
      }),
    );
  }

  private validateContractChanges(
    changes: readonly ContractChangeNotification[],
    participants: readonly PeerParticipant[],
  ): void {
    if (changes.length === 0) return;

    const parents = this.parentDepartments(participants);
    const participantIds = new Set(participants.map((participant) => participant.agentId));

    for (const change of changes) {
      if (!participantIds.has(change.changedByAgentId)) {
        throw new Error(
          'contract change author ' + change.changedByAgentId + ' is not a communication participant',
        );
      }
      for (const participantId of participantIds) {
        if (!change.notifiedAgentIds.includes(participantId)) {
          throw new Error(
            'contract change must notify peer participant ' + participantId + ' before resolution',
          );
        }
      }
      for (const parentDepartment of parents) {
        if (!change.notifiedDepartmentIds.includes(parentDepartment)) {
          throw new Error(
            'contract change must notify parent department ' + parentDepartment + ' before resolution',
          );
        }
      }
    }
  }
}
