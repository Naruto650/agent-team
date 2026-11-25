import { z } from 'zod';
import { AgentLevelSchema } from './organization.js';

const IdentifierSchema = z.string().trim().min(1);
const TimestampSchema = z.string().trim().min(1);

export const CommunicationTargetSchema = z.discriminatedUnion('targetType', [
  z.object({
    targetType: z.literal('user'),
  }).strict(),
  z.object({
    targetType: z.literal('agent'),
    targetId: IdentifierSchema,
    targetLevel: AgentLevelSchema,
  }).strict(),
  z.object({
    targetType: z.literal('topic'),
    targetId: IdentifierSchema,
    topicLevel: AgentLevelSchema,
    participantAgentIds: z.array(IdentifierSchema).min(2),
  }).strict(),
]);

export type CommunicationTarget = z.infer<typeof CommunicationTargetSchema>;

const PeerPurposeSchema = z.enum([
  'contract_alignment',
  'design_alignment',
  'testability_alignment',
  'deployment_alignment',
  'consultation',
  'knowledge_sharing',
]);

export const ContractChangeNotificationSchema = z
  .object({
    contractId: IdentifierSchema,
    fromVersion: IdentifierSchema,
    toVersion: IdentifierSchema,
    changedByAgentId: IdentifierSchema,
    affectedTaskIds: z.array(IdentifierSchema),
    notifiedAgentIds: z.array(IdentifierSchema).min(1),
    notifiedDepartmentIds: z.array(IdentifierSchema).min(1),
    requiresCommanderApproval: z.boolean(),
  })
  .strict();

export type ContractChangeNotification = z.infer<typeof ContractChangeNotificationSchema>;

export const PeerMessageSchema = z
  .object({
    messageId: IdentifierSchema,
    communicationId: IdentifierSchema,
    senderAgentId: IdentifierSchema,
    senderLevel: AgentLevelSchema,
    target: CommunicationTargetSchema,
    purpose: PeerPurposeSchema,
    body: IdentifierSchema,
    contractChange: ContractChangeNotificationSchema.optional(),
    sentAt: TimestampSchema,
  })
  .strict()
  .superRefine((message, context) => {
    if (message.target.targetType === 'user') {
      context.addIssue({
        code: 'custom',
        path: ['target'],
        message: 'peer messages cannot target the user channel; use DecisionRequest',
      });
      return;
    }

    if (message.target.targetType === 'agent') {
      if (message.senderLevel !== message.target.targetLevel) {
        context.addIssue({
          code: 'custom',
          path: ['target', 'targetLevel'],
          message: 'peer messages require sender and target to be at the same level',
        });
      }
      return;
    }

    if (message.target.topicLevel !== message.senderLevel) {
      context.addIssue({
        code: 'custom',
        path: ['target', 'topicLevel'],
        message: 'topic level must match the sender level',
      });
    }
    if (!message.target.participantAgentIds.includes(message.senderAgentId)) {
      context.addIssue({
        code: 'custom',
        path: ['target', 'participantAgentIds'],
        message: 'topic participantAgentIds must include the sender',
      });
    }
    if (
      new Set(message.target.participantAgentIds).size !==
      message.target.participantAgentIds.length
    ) {
      context.addIssue({
        code: 'custom',
        path: ['target', 'participantAgentIds'],
        message: 'topic participantAgentIds must be unique',
      });
    }
  });

export type PeerMessage = z.infer<typeof PeerMessageSchema>;

export const PeerParticipantSchema = z
  .object({
    agentId: IdentifierSchema,
    level: AgentLevelSchema,
  })
  .strict();

export type PeerParticipant = z.infer<typeof PeerParticipantSchema>;

export const PeerCommunicationRecordSchema = z
  .object({
    communicationId: IdentifierSchema,
    workflowId: IdentifierSchema,
    level: AgentLevelSchema,
    participants: z.array(PeerParticipantSchema).min(2),
    topic: IdentifierSchema,
    messages: z.array(PeerMessageSchema).min(1),
    contractChanges: z.array(ContractChangeNotificationSchema),
    needsParentAttention: z.boolean(),
    parentDepartments: z.array(IdentifierSchema),
    parentsNotified: z.boolean(),
    status: z.enum(['open', 'resolved']),
    createdAt: TimestampSchema,
  })
  .strict()
  .superRefine((record, context) => {
    const participantIds = new Set<string>();
    record.participants.forEach((item, index) => {
      if (item.level !== record.level) {
        context.addIssue({
          code: 'custom',
          path: ['participants', index, 'level'],
          message: 'peer participants must share the same level as the communication record',
        });
      }
      if (participantIds.has(item.agentId)) {
        context.addIssue({
          code: 'custom',
          path: ['participants', index, 'agentId'],
          message: `duplicate peer participant: ${item.agentId}`,
        });
      }
      participantIds.add(item.agentId);
    });

    record.messages.forEach((message, index) => {
      if (message.senderLevel !== record.level) {
        context.addIssue({
          code: 'custom',
          path: ['messages', index, 'senderLevel'],
          message: 'peer message sender must share the same level as the communication record',
        });
      }
      if (!participantIds.has(message.senderAgentId)) {
        context.addIssue({
          code: 'custom',
          path: ['messages', index, 'senderAgentId'],
          message: 'peer message sender must be a communication participant',
        });
      }
      if (message.target.targetType === 'agent') {
        if (message.target.targetLevel !== record.level) {
          context.addIssue({
            code: 'custom',
            path: ['messages', index, 'target', 'targetLevel'],
            message: 'peer message target must share the same level as the communication record',
          });
        }
        if (!participantIds.has(message.target.targetId)) {
          context.addIssue({
            code: 'custom',
            path: ['messages', index, 'target', 'targetId'],
            message: 'peer message target must be a communication participant',
          });
        }
      } else if (message.target.targetType === 'topic') {
        if (message.target.topicLevel !== record.level) {
          context.addIssue({
            code: 'custom',
            path: ['messages', index, 'target', 'topicLevel'],
            message: 'topic level must match the communication record level',
          });
        }
        const messageParticipants = new Set(message.target.participantAgentIds);
        if (
          messageParticipants.size !== participantIds.size ||
          ![...participantIds].every((agentId) => messageParticipants.has(agentId))
        ) {
          context.addIssue({
            code: 'custom',
            path: ['messages', index, 'target', 'participantAgentIds'],
            message: 'topic participantAgentIds must exactly match communication participants',
          });
        }
      }
    });

    if (record.contractChanges.length > 0) {
      if (!record.needsParentAttention) {
        context.addIssue({
          code: 'custom',
          path: ['needsParentAttention'],
          message: 'contract changes require parent attention',
        });
      }
      if (record.parentDepartments.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['parentDepartments'],
          message: 'contract changes require at least one parent department notification',
        });
      }
      if (!record.parentsNotified) {
        context.addIssue({
          code: 'custom',
          path: ['parentsNotified'],
          message: 'contract changes require parent notification before resolution',
        });
      }
    }
  });

export type PeerCommunicationRecord = z.infer<typeof PeerCommunicationRecordSchema>;

export const EscalationOptionSchema = z
  .object({
    optionId: IdentifierSchema,
    description: IdentifierSchema,
    tradeoffs: IdentifierSchema,
  })
  .strict();

export const EscalationSchema = z
  .object({
    issueId: IdentifierSchema,
    workflowId: IdentifierSchema,
    sourceAgentId: IdentifierSchema,
    sourceLevel: AgentLevelSchema,
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    blocking: z.boolean(),
    category: z.enum([
      'requirement',
      'contract',
      'technology',
      'scope',
      'security',
      'acceptance',
      'resource',
    ]),
    question: IdentifierSchema,
    context: IdentifierSchema,
    options: z.array(EscalationOptionSchema),
    recommendedOptionId: IdentifierSchema.optional(),
    impactIfUnanswered: IdentifierSchema,
    evidence: z.array(IdentifierSchema),
    parentPath: z.array(IdentifierSchema).min(1),
    createdAt: TimestampSchema,
  })
  .strict()
  .superRefine((escalation, context) => {
    if (escalation.sourceLevel === 'commander') {
      context.addIssue({
        code: 'custom',
        path: ['sourceLevel'],
        message: 'commander cannot be an escalation source; sourceLevel must be department or team',
      });
    }
    if (
      escalation.recommendedOptionId &&
      !escalation.options.some((option) => option.optionId === escalation.recommendedOptionId)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['recommendedOptionId'],
        message: 'recommendedOptionId must refer to a provided escalation option',
      });
    }
  });

export type Escalation = z.infer<typeof EscalationSchema>;

export const DecisionQuestionSchema = z
  .object({
    questionId: IdentifierSchema,
    question: IdentifierSchema,
    context: IdentifierSchema,
    options: z.array(IdentifierSchema).min(1),
    recommendedOption: IdentifierSchema.optional(),
    affectedTaskIds: z.array(IdentifierSchema),
  })
  .strict();

export const DecisionRequestSchema = z
  .object({
    decisionRequestId: IdentifierSchema,
    workflowId: IdentifierSchema,
    originLevel: z.literal('commander'),
    commanderAgentId: IdentifierSchema,
    requestedByAgentId: IdentifierSchema,
    questions: z.array(DecisionQuestionSchema).min(1),
    blockedTasks: z.array(IdentifierSchema),
    canContinueTasks: z.array(IdentifierSchema),
    status: z.literal('waiting_for_user'),
    createdAt: TimestampSchema,
  })
  .strict()
  .superRefine((request, context) => {
    if (request.requestedByAgentId !== request.commanderAgentId) {
      context.addIssue({
        code: 'custom',
        path: ['requestedByAgentId'],
        message: 'only the commander can request a user decision',
      });
    }
  });

export type DecisionRequest = z.infer<typeof DecisionRequestSchema>;

export const DecisionRecordSchema = z
  .object({
    decisionId: IdentifierSchema,
    decisionRequestId: IdentifierSchema,
    userAnswer: IdentifierSchema,
    affectedTasks: z.array(IdentifierSchema),
    affectedContracts: z.array(IdentifierSchema),
    approvedAt: TimestampSchema,
    commanderSignature: IdentifierSchema,
  })
  .strict();

export type DecisionRecord = z.infer<typeof DecisionRecordSchema>;

export const CommanderAdjudicationSchema = z
  .object({
    adjudicationId: IdentifierSchema,
    workflowId: IdentifierSchema,
    taskId: IdentifierSchema,
    commanderAgentId: IdentifierSchema,
    blockedAfterAttempt: z.number().int().min(1),
    decision: z.enum(['return_to_plan', 'resume_execution', 'continue_integration', 'cancel']),
    nextState: z.enum(['plan_drafting', 'executing', 'integrating', 'cancelled']),
    reason: IdentifierSchema,
    conditions: z.array(IdentifierSchema),
    evidence: z.array(IdentifierSchema).min(1),
    createdAt: TimestampSchema,
  })
  .superRefine((adjudication, context) => {
    const expectedNextState = {
      return_to_plan: 'plan_drafting',
      resume_execution: 'executing',
      continue_integration: 'integrating',
      cancel: 'cancelled',
    } as const;

    if (adjudication.nextState !== expectedNextState[adjudication.decision]) {
      context.addIssue({
        code: 'custom',
        path: ['nextState'],
        message: `${adjudication.decision} requires nextState=${expectedNextState[adjudication.decision]}`,
      });
    }

    if (adjudication.decision !== 'cancel' && adjudication.conditions.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['conditions'],
        message: 'non-cancel adjudications require explicit continuation conditions',
      });
    }
  });

export type CommanderAdjudication = z.infer<typeof CommanderAdjudicationSchema>;
