import { z } from 'zod';

export const BUSINESS_DEPARTMENT_IDS = [
  'beautification',
  'development',
  'quality',
  'maintenance',
] as const;

export const CROSSCUT_DEPARTMENT_IDS = ['review', 'integration'] as const;

export const DEPARTMENT_IDS = [
  ...BUSINESS_DEPARTMENT_IDS,
  ...CROSSCUT_DEPARTMENT_IDS,
] as const;

export const FIXED_TEAM_IDS = [
  'beautification.ui',
  'beautification.ux',
  'beautification.visual',
  'development.frontend',
  'development.backend',
  'development.database',
  'quality.test',
  'quality.optimization',
  'quality.security',
  'maintenance.deployment',
  'maintenance.operations',
  'maintenance.iteration',
] as const;

export type BusinessDepartmentId = (typeof BUSINESS_DEPARTMENT_IDS)[number];
export type CrosscutDepartmentId = (typeof CROSSCUT_DEPARTMENT_IDS)[number];
export type DepartmentId = (typeof DEPARTMENT_IDS)[number];
export type TeamId = (typeof FIXED_TEAM_IDS)[number];

export const BusinessDepartmentIdSchema = z.enum(BUSINESS_DEPARTMENT_IDS);
export const CrosscutDepartmentIdSchema = z.enum(CROSSCUT_DEPARTMENT_IDS);
export const DepartmentIdSchema = z.union([
  BusinessDepartmentIdSchema,
  CrosscutDepartmentIdSchema,
]);
export const TeamIdSchema = z.enum(FIXED_TEAM_IDS);

export const TEAM_IDS_BY_DEPARTMENT = {
  beautification: ['beautification.ui', 'beautification.ux', 'beautification.visual'],
  development: ['development.frontend', 'development.backend', 'development.database'],
  quality: ['quality.test', 'quality.optimization', 'quality.security'],
  maintenance: ['maintenance.deployment', 'maintenance.operations', 'maintenance.iteration'],
} as const satisfies Record<BusinessDepartmentId, readonly TeamId[]>;

export const TEAM_DEPARTMENT_BY_ID = {
  'beautification.ui': 'beautification',
  'beautification.ux': 'beautification',
  'beautification.visual': 'beautification',
  'development.frontend': 'development',
  'development.backend': 'development',
  'development.database': 'development',
  'quality.test': 'quality',
  'quality.optimization': 'quality',
  'quality.security': 'quality',
  'maintenance.deployment': 'maintenance',
  'maintenance.operations': 'maintenance',
  'maintenance.iteration': 'maintenance',
} as const satisfies Record<TeamId, BusinessDepartmentId>;

export function isBusinessDepartmentId(value: DepartmentId): value is BusinessDepartmentId {
  return (BUSINESS_DEPARTMENT_IDS as readonly string[]).includes(value);
}

export function isCrosscutDepartmentId(value: DepartmentId): value is CrosscutDepartmentId {
  return (CROSSCUT_DEPARTMENT_IDS as readonly string[]).includes(value);
}

export const AgentLevelSchema = z.enum(['commander', 'department', 'team']);
export type AgentLevel = z.infer<typeof AgentLevelSchema>;

export const AgentIdentitySchema = z
  .object({
    agentId: z.string().trim().min(1),
    level: AgentLevelSchema,
    departmentId: DepartmentIdSchema.nullable(),
    teamId: TeamIdSchema.nullable(),
    isProduction: z.boolean(),
  })
  .strict()
  .superRefine((agent, context) => {
    if (agent.level === 'commander') {
      if (agent.departmentId !== null || agent.teamId !== null) {
        context.addIssue({
          code: 'custom',
          path: ['departmentId'],
          message: 'commander agent cannot belong to a department or team',
        });
      }
      if (!agent.isProduction) {
        context.addIssue({
          code: 'custom',
          path: ['isProduction'],
          message: 'commander agent must have production responsibility',
        });
      }
      return;
    }

    if (agent.level === 'department') {
      if (agent.departmentId === null) {
        context.addIssue({
          code: 'custom',
          path: ['departmentId'],
          message: 'department agent requires a department',
        });
      }
      if (agent.teamId !== null) {
        context.addIssue({
          code: 'custom',
          path: ['teamId'],
          message: 'department agent cannot belong to a team',
        });
      }
      if (agent.departmentId !== null) {
        const isCrosscut = isCrosscutDepartmentId(agent.departmentId);
        if (isCrosscut && agent.isProduction) {
          context.addIssue({
            code: 'custom',
            path: ['isProduction'],
            message: 'cross-cutting department agents cannot be production agents',
          });
        }
        if (!isCrosscut && !agent.isProduction) {
          context.addIssue({
            code: 'custom',
            path: ['isProduction'],
            message: 'business department agents must have production responsibility',
          });
        }
      }
      return;
    }

    if (agent.departmentId === null) {
      context.addIssue({
        code: 'custom',
        path: ['departmentId'],
        message: 'team agent requires a department',
      });
    }
    if (agent.teamId === null) {
      context.addIssue({
        code: 'custom',
        path: ['teamId'],
        message: 'team agent requires a team',
      });
    }
    if (agent.departmentId !== null && agent.teamId !== null) {
      if (TEAM_DEPARTMENT_BY_ID[agent.teamId] !== agent.departmentId) {
        context.addIssue({
          code: 'custom',
          path: ['teamId'],
          message: `team ownership mismatch: ${agent.teamId} belongs to ${TEAM_DEPARTMENT_BY_ID[agent.teamId]}, not ${agent.departmentId}`,
        });
      }
      if (!agent.isProduction) {
        context.addIssue({
          code: 'custom',
          path: ['isProduction'],
          message: 'team agents must have production responsibility',
        });
      }
    }
  });

export type AgentIdentity = z.infer<typeof AgentIdentitySchema>;

export const AgentRegistryV2Schema = z.array(AgentIdentitySchema).superRefine((agents, context) => {
  const seen = new Set<string>();
  agents.forEach((agent, index) => {
    if (seen.has(agent.agentId)) {
      context.addIssue({
        code: 'custom',
        path: [index, 'agentId'],
        message: `duplicate agent ID: ${agent.agentId}`,
      });
      return;
    }
    seen.add(agent.agentId);
  });
});

export type AgentRegistryV2 = z.infer<typeof AgentRegistryV2Schema>;

export const TeamDefinitionV2Schema = z
  .object({
    teamId: TeamIdSchema,
    name: z.string().trim().min(1),
    leadAgentId: z.string().trim().min(1),
    active: z.boolean(),
  })
  .strict();

export type TeamDefinitionV2 = z.infer<typeof TeamDefinitionV2Schema>;

export const DepartmentDefinitionV2Schema = z
  .object({
    departmentId: DepartmentIdSchema,
    name: z.string().trim().min(1),
    leadAgentId: z.string().trim().min(1),
    active: z.boolean(),
    teams: z.array(TeamDefinitionV2Schema),
  })
  .strict();

export type DepartmentDefinitionV2 = z.infer<typeof DepartmentDefinitionV2Schema>;

export const OrganizationV2Schema = z
  .object({
    commanderAgentId: z.string().trim().min(1),
    departments: z.array(DepartmentDefinitionV2Schema),
    agents: AgentRegistryV2Schema,
  })
  .strict()
  .superRefine((organization, context) => {
    const departmentIds = new Set<DepartmentId>();
    organization.departments.forEach((department, departmentIndex) => {
      if (departmentIds.has(department.departmentId)) {
        context.addIssue({
          code: 'custom',
          path: ['departments', departmentIndex, 'departmentId'],
          message: `duplicate department: ${department.departmentId}`,
        });
      }
      departmentIds.add(department.departmentId);
    });

    for (const departmentId of DEPARTMENT_IDS) {
      if (!departmentIds.has(departmentId)) {
        context.addIssue({
          code: 'custom',
          path: ['departments'],
          message: `missing fixed department: ${departmentId}`,
        });
      }
    }

    organization.departments.forEach((department, departmentIndex) => {
      if (isCrosscutDepartmentId(department.departmentId)) {
        if (!department.active) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'active'],
            message: `cross-cutting department must be active: ${department.departmentId}`,
          });
        }
        if (department.teams.length > 0) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams'],
            message: `cross-cutting department cannot own teams: ${department.departmentId}`,
          });
        }
        return;
      }

      const expectedTeamIds = TEAM_IDS_BY_DEPARTMENT[department.departmentId];
      const teamIds = new Set<TeamId>();
      department.teams.forEach((team, teamIndex) => {
        if (teamIds.has(team.teamId)) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams', teamIndex, 'teamId'],
            message: `duplicate team: ${team.teamId}`,
          });
        }
        teamIds.add(team.teamId);
        if (TEAM_DEPARTMENT_BY_ID[team.teamId] !== department.departmentId) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams', teamIndex, 'teamId'],
            message: `team ${team.teamId} does not belong to department: ${department.departmentId}`,
          });
        }
        if (!department.active && team.active) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams', teamIndex, 'active'],
            message: `inactive department cannot contain active team: ${team.teamId}`,
          });
        }
      });

      for (const teamId of expectedTeamIds) {
        if (!teamIds.has(teamId)) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams'],
            message: `missing fixed team: ${teamId}`,
          });
        }
      }
    });

    const agentsById = new Map(organization.agents.map((agent) => [agent.agentId, agent]));
    const consumedAgentIds = new Set<string>();

    const commander = agentsById.get(organization.commanderAgentId);
    if (!commander) {
      context.addIssue({
        code: 'custom',
        path: ['commanderAgentId'],
        message: `commander agent not found: ${organization.commanderAgentId}`,
      });
    } else {
      consumedAgentIds.add(commander.agentId);
      if (commander.level !== 'commander') {
        context.addIssue({
          code: 'custom',
          path: ['commanderAgentId'],
          message: `commander role mismatch: ${commander.agentId}`,
        });
      }
    }

    organization.departments.forEach((department, departmentIndex) => {
      const departmentAgent = agentsById.get(department.leadAgentId);
      if (!departmentAgent) {
        context.addIssue({
          code: 'custom',
          path: ['departments', departmentIndex, 'leadAgentId'],
          message: `department agent not found: ${department.leadAgentId}`,
        });
      } else {
        consumedAgentIds.add(departmentAgent.agentId);
        if (
          departmentAgent.level !== 'department' ||
          departmentAgent.departmentId !== department.departmentId
        ) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'leadAgentId'],
            message: `department agent ownership mismatch: ${departmentAgent.agentId}`,
          });
        }
      }

      department.teams.forEach((team, teamIndex) => {
        const teamAgent = agentsById.get(team.leadAgentId);
        if (!teamAgent) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams', teamIndex, 'leadAgentId'],
            message: `team agent not found: ${team.leadAgentId}`,
          });
          return;
        }

        consumedAgentIds.add(teamAgent.agentId);
        if (
          teamAgent.level !== 'team' ||
          teamAgent.departmentId !== department.departmentId ||
          teamAgent.teamId !== team.teamId
        ) {
          context.addIssue({
            code: 'custom',
            path: ['departments', departmentIndex, 'teams', teamIndex, 'leadAgentId'],
            message: `team agent ownership mismatch: ${teamAgent.agentId}`,
          });
        }
      });
    });

    organization.agents.forEach((agent, agentIndex) => {
      const crosscutActor =
        agent.level === 'department' &&
        agent.teamId === null &&
        !agent.isProduction &&
        agent.departmentId !== null &&
        isCrosscutDepartmentId(agent.departmentId);
      if (!consumedAgentIds.has(agent.agentId) && !crosscutActor) {
        context.addIssue({
          code: 'custom',
          path: ['agents', agentIndex, 'agentId'],
          message: `unknown organization agent: ${agent.agentId}`,
        });
      }
    });
  });

export type OrganizationV2 = z.infer<typeof OrganizationV2Schema>;
