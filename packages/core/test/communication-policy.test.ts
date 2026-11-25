import { describe, expect, it } from 'vitest';
import type { DecisionRequest, OrganizationV2 } from '@agent-team/shared';
import {
  assertCommanderDecisionRequest,
  assertCommunicationAllowed,
} from '../src/governance/communication-policy.js';

const departments = [
  {
    departmentId: 'beautification', name: 'Beautification', leadAgentId: 'beautification', active: true,
    teams: [
      { teamId: 'beautification.ui', name: 'UI', leadAgentId: 'beautification.ui', active: true },
      { teamId: 'beautification.ux', name: 'UX', leadAgentId: 'beautification.ux', active: true },
      { teamId: 'beautification.visual', name: 'Visual', leadAgentId: 'beautification.visual', active: true },
    ],
  },
  {
    departmentId: 'development', name: 'Development', leadAgentId: 'development', active: true,
    teams: [
      { teamId: 'development.frontend', name: 'Frontend', leadAgentId: 'development.frontend', active: true },
      { teamId: 'development.backend', name: 'Backend', leadAgentId: 'development.backend', active: true },
      { teamId: 'development.database', name: 'Database', leadAgentId: 'development.database', active: true },
    ],
  },
  {
    departmentId: 'quality', name: 'Quality', leadAgentId: 'quality', active: true,
    teams: [
      { teamId: 'quality.test', name: 'Test', leadAgentId: 'quality.test', active: true },
      { teamId: 'quality.optimization', name: 'Optimization', leadAgentId: 'quality.optimization', active: true },
      { teamId: 'quality.security', name: 'Security', leadAgentId: 'quality.security', active: true },
    ],
  },
  {
    departmentId: 'maintenance', name: 'Maintenance', leadAgentId: 'maintenance', active: true,
    teams: [
      { teamId: 'maintenance.deployment', name: 'Deployment', leadAgentId: 'maintenance.deployment', active: true },
      { teamId: 'maintenance.operations', name: 'Operations', leadAgentId: 'maintenance.operations', active: true },
      { teamId: 'maintenance.iteration', name: 'Iteration', leadAgentId: 'maintenance.iteration', active: true },
    ],
  },
] as const;

const org: OrganizationV2 = {
  commanderAgentId: 'commander',
  departments: [
    ...departments.map((department) => ({
      ...department,
      teams: department.teams.map((team) => ({ ...team })),
    })),
    { departmentId: 'review', name: 'Review', leadAgentId: 'review', active: true, teams: [] },
    { departmentId: 'integration', name: 'Integration', leadAgentId: 'integration', active: true, teams: [] },
  ],
  agents: [
    { agentId: 'commander', level: 'commander', departmentId: null, teamId: null, isProduction: true },
    ...departments.flatMap((department) => [
      {
        agentId: department.leadAgentId, level: 'department' as const,
        departmentId: department.departmentId, teamId: null, isProduction: true,
      },
      ...department.teams.map((team) => ({
        agentId: team.leadAgentId, level: 'team' as const,
        departmentId: department.departmentId, teamId: team.teamId, isProduction: true,
      })),
    ]),
    { agentId: 'review', level: 'department', departmentId: 'review', teamId: null, isProduction: false },
    { agentId: 'integration', level: 'department', departmentId: 'integration', teamId: null, isProduction: false },
  ],
};

const user = { targetType: 'user' as const };
const agent = (targetId: string, targetLevel: 'commander' | 'department' | 'team') => ({
  targetType: 'agent' as const,
  targetId,
  targetLevel,
});
const topic = { targetType: 'topic' as const, targetId: 'PEER-BOOK-API' };

describe('user communication policy', () => {
  it('allows only the commander to target the user channel', () => {
    expect(() =>
      assertCommunicationAllowed(org, 'commander', user, 'user_decision'),
    ).not.toThrow();
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', user, 'user_decision'),
    ).toThrow(/only the commander.*user/i);
    expect(() =>
      assertCommunicationAllowed(org, 'review', user, 'user_decision'),
    ).toThrow(/only the commander.*user/i);
  });
});

describe('peer and hierarchical communication policy', () => {
  it('allows same-level peer collaboration and rejects cross-level peer claims', () => {
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', agent('development.backend', 'team'), 'contract_alignment'),
    ).not.toThrow();
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', agent('development', 'department'), 'contract_alignment'),
    ).toThrow(/same level|peer/i);
  });

  it('allows owned parent-child reporting and commands without allowing cross-department jumps', () => {
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', agent('development', 'department'), 'report'),
    ).not.toThrow();
    expect(() =>
      assertCommunicationAllowed(org, 'development', agent('development.frontend', 'team'), 'command'),
    ).not.toThrow();
    expect(() =>
      assertCommunicationAllowed(org, 'development', agent('commander', 'commander'), 'report'),
    ).not.toThrow();
    expect(() =>
      assertCommunicationAllowed(org, 'development', agent('beautification.ui', 'team'), 'command'),
    ).toThrow(/owner|parent|department|hierarchy/i);
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', agent('commander', 'commander'), 'report'),
    ).toThrow(/direct|parent|hierarchy|level/i);
  });

  it('allows peer topics only for collaboration purposes', () => {
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', topic, 'consultation'),
    ).not.toThrow();
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', topic, 'scope_change'),
    ).toThrow(/approve|scope|peer/i);
  });

  it('prevents peers, reviewers and integrators from approving or changing scope', () => {
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', agent('development.backend', 'team'), 'approval'),
    ).toThrow(/approve|scope|peer/i);
    expect(() =>
      assertCommunicationAllowed(org, 'review', agent('development.frontend', 'team'), 'scope_change'),
    ).toThrow(/approve|scope/i);
    expect(() =>
      assertCommunicationAllowed(org, 'integration', agent('development', 'department'), 'approval'),
    ).toThrow(/approve|scope/i);
    expect(() =>
      assertCommunicationAllowed(org, 'commander', agent('development', 'department'), 'scope_change'),
    ).not.toThrow();
  });

  it('rejects unknown senders and spoofed target levels', () => {
    expect(() =>
      assertCommunicationAllowed(org, 'unknown-agent', agent('development', 'department'), 'report'),
    ).toThrow(/unknown sender/i);
    expect(() =>
      assertCommunicationAllowed(org, 'development.frontend', agent('development.backend', 'department'), 'consultation'),
    ).toThrow(/target level|spoof/i);
  });
});

describe('commander decision requests', () => {
  const request: DecisionRequest = {
    decisionRequestId: 'DR-001',
    workflowId: 'WF-001',
    originLevel: 'commander',
    commanderAgentId: 'commander',
    requestedByAgentId: 'commander',
    questions: [{
      questionId: 'Q-001',
      question: 'Include reading history?',
      context: 'Acceptance scope is ambiguous',
      options: ['include', 'exclude'],
      affectedTaskIds: ['T-001'],
    }],
    blockedTasks: ['T-001'],
    canContinueTasks: [],
    status: 'waiting_for_user',
    createdAt: '2026-11-25T10:00:00.000Z',
  };

  it('accepts a request authored by the organization commander', () => {
    expect(() => assertCommanderDecisionRequest(org, request)).not.toThrow();
  });

  it('rejects a non-commander or mismatched commander identity', () => {
    expect(() =>
      assertCommanderDecisionRequest(org, { ...request, requestedByAgentId: 'development' }),
    ).toThrow(/commander/i);
    expect(() =>
      assertCommanderDecisionRequest(org, {
        ...request,
        commanderAgentId: 'development',
        requestedByAgentId: 'development',
      }),
    ).toThrow(/organization commander|commander/i);
  });
});
