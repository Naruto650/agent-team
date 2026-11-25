import type {
  AgentIdentity,
  CommunicationTarget,
  DecisionRequest,
  OrganizationV2,
  PeerMessage,
} from '@agent-team/shared';

export type CommunicationPurposeV2 = PeerMessage['purpose'] | string;

const PEER_PURPOSES = new Set<PeerMessage['purpose']>([
  'contract_alignment',
  'design_alignment',
  'testability_alignment',
  'deployment_alignment',
  'consultation',
  'knowledge_sharing',
]);

const PRIVILEGED_PURPOSES = new Set([
  'approval',
  'approve',
  'approved',
  'issue_stamp',
  'issue_pass',
  'integration_approval',
  'approve_integration',
  'scope_change',
  'change_scope',
  'change_acceptance',
  'acceptance_change',
]);

function normalizePurpose(purpose: string): string {
  return purpose.trim().toLowerCase().replaceAll('-', '_').replaceAll(' ', '_');
}

function findAgent(org: OrganizationV2, agentId: string): AgentIdentity {
  const found = org.agents.find((agent) => agent.agentId === agentId);
  if (!found) {
    throw new Error(`unknown sender agent: ${agentId}`);
  }
  return found;
}

function assertNotPrivileged(sender: AgentIdentity, org: OrganizationV2, purpose: string): void {
  if (PRIVILEGED_PURPOSES.has(purpose) && sender.agentId !== org.commanderAgentId) {
    throw new Error(
      'only the commander may approve artifacts or change project scope through communications',
    );
  }
}

function isDirectHierarchyEdge(org: OrganizationV2, sender: AgentIdentity, target: AgentIdentity): boolean {
  if (sender.level === 'team' && target.level === 'department') {
    return sender.departmentId !== null && sender.departmentId === target.departmentId;
  }

  if (sender.level === 'department' && target.level === 'commander') {
    return true;
  }

  if (sender.level === 'commander' && target.level === 'department') {
    return true;
  }

  if (sender.level === 'department' && target.level === 'team') {
    return (
      sender.departmentId !== null &&
      sender.departmentId === target.departmentId &&
      target.teamId !== null
    );
  }

  if (sender.level === 'commander' && target.agentId === org.commanderAgentId) {
    return true;
  }

  return false;
}

function assertPeerPurpose(purpose: string): void {
  if (!PEER_PURPOSES.has(purpose as PeerMessage['purpose'])) {
    throw new Error(
      'same-level peers may only exchange collaboration purposes; approval and scope changes are forbidden',
    );
  }
}

/**
 * Enforces the V7 communication graph:
 * user <- commander <-> department <-> owned team, plus same-level PeerHub topics.
 */
export function assertCommunicationAllowed(
  org: OrganizationV2,
  senderId: string,
  target: CommunicationTarget,
  purposeInput: CommunicationPurposeV2,
): void {
  const sender = findAgent(org, senderId);
  const purpose = normalizePurpose(purposeInput);

  if (target.targetType === 'user') {
    throw new Error('user communication must use the commander DecisionRequest path');
  }

  assertNotPrivileged(sender, org, purpose);

  if (target.targetType === 'topic') {
    assertPeerPurpose(purpose);
    if (target.topicLevel !== sender.level) {
      throw new Error('topic level must match the sender level');
    }
    if (
      new Set(target.participantAgentIds).size !== target.participantAgentIds.length
    ) {
      throw new Error('topic participants must be unique');
    }
    if (!target.participantAgentIds.includes(sender.agentId)) {
      throw new Error('topic participants must include the sender ' + sender.agentId);
    }
    for (const participantId of target.participantAgentIds) {
      const participant = org.agents.find((agent) => agent.agentId === participantId);
      if (!participant) {
        throw new Error('unknown topic participant: ' + participantId);
      }
      if (participant.level !== target.topicLevel) {
        throw new Error('all topic participants must share topic level ' + target.topicLevel);
      }
    }
    return;
  }

  const targetAgent = org.agents.find((agent) => agent.agentId === target.targetId);
  if (!targetAgent) {
    throw new Error(`unknown communication target: ${target.targetId}`);
  }
  if (targetAgent.level !== target.targetLevel) {
    throw new Error(
      `target level ${target.targetLevel} is a spoof; ${targetAgent.agentId} is ${targetAgent.level}`,
    );
  }

  if (sender.level === targetAgent.level) {
    if (sender.agentId === targetAgent.agentId) {
      throw new Error('an agent cannot open a peer communication with itself');
    }
    assertPeerPurpose(purpose);
    return;
  }

  if (!isDirectHierarchyEdge(org, sender, targetAgent)) {
    throw new Error(
      `communication is outside the direct parent/owner hierarchy: ${sender.agentId} -> ${targetAgent.agentId}`,
    );
  }
  if (PEER_PURPOSES.has(purpose as PeerMessage['purpose'])) {
    throw new Error('peer collaboration requires sender and target to be at the same level');
  }
}

export function assertCommanderDecisionRequest(
  org: OrganizationV2,
  request: DecisionRequest,
): void {
  if (request.originLevel !== 'commander') {
    throw new Error('only the commander may originate a user decision request');
  }
  if (request.commanderAgentId !== org.commanderAgentId) {
    throw new Error(
      `decision request commander ${request.commanderAgentId} is not the organization commander ${org.commanderAgentId}`,
    );
  }
  if (request.requestedByAgentId !== org.commanderAgentId) {
    throw new Error('only the organization commander may request a user decision');
  }
  if (request.status !== 'waiting_for_user') {
    throw new Error('commander decision request must be waiting_for_user');
  }
}

