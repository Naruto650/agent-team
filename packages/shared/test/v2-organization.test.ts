import { describe, expect, it } from 'vitest';
import {
  AgentIdentitySchema,
  AgentRegistryV2Schema,
  BUSINESS_DEPARTMENT_IDS,
  CROSSCUT_DEPARTMENT_IDS,
  DEPARTMENT_IDS,
  FIXED_TEAM_IDS,
  OrganizationV2Schema,
  TEAM_IDS_BY_DEPARTMENT,
  type AgentIdentity,
  type BusinessDepartmentId,
  type DepartmentDefinitionV2,
  type OrganizationV2,
  type TeamId,
} from '../src/index.js';

const businessDepartments = [
  {
    departmentId: 'beautification',
    name: 'Beautification Department',
    leadAgentId: 'beautification',
    active: true,
    teams: [
      { teamId: 'beautification.ui', name: 'UI Team', leadAgentId: 'beautification.ui', active: true },
      { teamId: 'beautification.ux', name: 'UX Team', leadAgentId: 'beautification.ux', active: true },
      { teamId: 'beautification.visual', name: 'Visual Team', leadAgentId: 'beautification.visual', active: true },
    ],
  },
  {
    departmentId: 'development',
    name: 'Development Department',
    leadAgentId: 'development',
    active: true,
    teams: [
      { teamId: 'development.frontend', name: 'Frontend Team', leadAgentId: 'development.frontend', active: true },
      { teamId: 'development.backend', name: 'Backend Team', leadAgentId: 'development.backend', active: true },
      { teamId: 'development.database', name: 'Database Team', leadAgentId: 'development.database', active: true },
    ],
  },
  {
    departmentId: 'quality',
    name: 'Quality Department',
    leadAgentId: 'quality',
    active: true,
    teams: [
      { teamId: 'quality.test', name: 'Test Team', leadAgentId: 'quality.test', active: true },
      { teamId: 'quality.optimization', name: 'Optimization Team', leadAgentId: 'quality.optimization', active: true },
      { teamId: 'quality.security', name: 'Security Team', leadAgentId: 'quality.security', active: true },
    ],
  },
  {
    departmentId: 'maintenance',
    name: 'Maintenance Department',
    leadAgentId: 'maintenance',
    active: true,
    teams: [
      { teamId: 'maintenance.deployment', name: 'Deployment Team', leadAgentId: 'maintenance.deployment', active: true },
      { teamId: 'maintenance.operations', name: 'Operations Team', leadAgentId: 'maintenance.operations', active: true },
      { teamId: 'maintenance.iteration', name: 'Iteration Team', leadAgentId: 'maintenance.iteration', active: true },
    ],
  },
] satisfies DepartmentDefinitionV2[];

const crosscutDepartments = [
  { departmentId: 'review', name: 'Review Department', leadAgentId: 'review', active: true, teams: [] },
  { departmentId: 'integration', name: 'Integration Department', leadAgentId: 'integration', active: true, teams: [] },
] satisfies DepartmentDefinitionV2[];

const commander: AgentIdentity = {
  agentId: 'commander',
  level: 'commander',
  departmentId: null,
  teamId: null,
  isProduction: true,
};

function agentFor(departmentId: BusinessDepartmentId, teamId: TeamId | null): AgentIdentity {
  return {
    agentId: teamId ?? departmentId,
    level: teamId ? 'team' : 'department',
    departmentId,
    teamId,
    isProduction: true,
  };
}

const validOrganization: OrganizationV2 = {
  commanderAgentId: 'commander',
  departments: [...businessDepartments, ...crosscutDepartments],
  agents: [
    commander,
    ...businessDepartments.flatMap((department) => [
      agentFor(department.departmentId, null),
      ...department.teams.map((team) => agentFor(department.departmentId, team.teamId)),
    ]),
    {
      agentId: 'review',
      level: 'department',
      departmentId: 'review',
      teamId: null,
      isProduction: false,
    },
    {
      agentId: 'integration',
      level: 'department',
      departmentId: 'integration',
      teamId: null,
      isProduction: false,
    },
  ],
};

function cloneOrganization(): OrganizationV2 {
  return structuredClone(validOrganization);
}

describe('V2 fixed organization catalog', () => {
  it('defines exactly four business departments, two cross-cutting departments and 12 owned teams', () => {
    expect(BUSINESS_DEPARTMENT_IDS).toEqual([
      'beautification',
      'development',
      'quality',
      'maintenance',
    ]);
    expect(CROSSCUT_DEPARTMENT_IDS).toEqual(['review', 'integration']);
    expect(DEPARTMENT_IDS).toEqual([
      'beautification',
      'development',
      'quality',
      'maintenance',
      'review',
      'integration',
    ]);
    expect(FIXED_TEAM_IDS).toHaveLength(12);
    expect(new Set(FIXED_TEAM_IDS).size).toBe(12);
    expect(TEAM_IDS_BY_DEPARTMENT).toMatchObject({
      beautification: ['beautification.ui', 'beautification.ux', 'beautification.visual'],
      development: ['development.frontend', 'development.backend', 'development.database'],
      quality: ['quality.test', 'quality.optimization', 'quality.security'],
      maintenance: ['maintenance.deployment', 'maintenance.operations', 'maintenance.iteration'],
    });
  });

  it('accepts the complete fixed organization and resolves agent ownership', () => {
    const organization = OrganizationV2Schema.parse(validOrganization);
    expect(organization.agents).toHaveLength(19);
    expect(organization.departments).toHaveLength(6);
  });
});

describe('OrganizationV2Schema activation validation', () => {
  it('rejects inactive cross-cutting departments', () => {
    const organization = cloneOrganization();
    const review = organization.departments.find(
      (department) => department.departmentId === 'review',
    )!;
    review.active = false;

    expect(() => OrganizationV2Schema.parse(organization)).toThrow(
      'cross-cutting department must be active: review',
    );
  });

  it('rejects active teams under an inactive business department', () => {
    const organization = cloneOrganization();
    const development = organization.departments.find(
      (department) => department.departmentId === 'development',
    )!;
    development.active = false;

    expect(() => OrganizationV2Schema.parse(organization)).toThrow(
      'inactive department cannot contain active team: development.frontend',
    );
  });

  it('keeps inactive departments and teams in the fixed catalog', () => {
    const organization = cloneOrganization();
    const maintenance = organization.departments.find(
      (department) => department.departmentId === 'maintenance',
    )!;
    maintenance.active = false;
    maintenance.teams.forEach((team) => {
      team.active = false;
    });

    const parsed = OrganizationV2Schema.parse(organization);
    expect(parsed.departments.map((department) => department.departmentId)).toEqual(DEPARTMENT_IDS);
    expect(parsed.departments.flatMap((department) => department.teams)).toHaveLength(
      FIXED_TEAM_IDS.length,
    );

    const withoutInactiveDepartment = structuredClone(organization);
    withoutInactiveDepartment.departments = withoutInactiveDepartment.departments.filter(
      (department) => department.departmentId !== 'maintenance',
    );
    expect(() => OrganizationV2Schema.parse(withoutInactiveDepartment)).toThrow(
      'missing fixed department: maintenance',
    );

    const withoutInactiveTeam = structuredClone(organization);
    const inactiveMaintenance = withoutInactiveTeam.departments.find(
      (department) => department.departmentId === 'maintenance',
    )!;
    inactiveMaintenance.teams = inactiveMaintenance.teams.filter(
      (team) => team.teamId !== 'maintenance.operations',
    );
    expect(() => OrganizationV2Schema.parse(withoutInactiveTeam)).toThrow(
      'missing fixed team: maintenance.operations',
    );
  });

  it('accepts active and inactive teams under an active business department', () => {
    const organization = cloneOrganization();
    const development = organization.departments.find(
      (department) => department.departmentId === 'development',
    )!;
    development.active = true;
    development.teams[0]!.active = false;
    development.teams[1]!.active = true;

    const parsed = OrganizationV2Schema.parse(organization);
    const parsedDevelopment = parsed.departments.find(
      (department) => department.departmentId === 'development',
    )!;
    expect(parsedDevelopment.teams.map((team) => team.active)).toEqual([false, true, true]);
  });
});

describe('OrganizationV2Schema validation', () => {
  it('rejects duplicate departments', () => {
    const organization = cloneOrganization();
    organization.departments[1] = structuredClone(organization.departments[0]!);

    expect(() => OrganizationV2Schema.parse(organization)).toThrow('duplicate department: beautification');
  });

  it('rejects a missing fixed department', () => {
    const organization = cloneOrganization();
    organization.departments = organization.departments.filter(
      (department) => department.departmentId !== 'integration',
    );

    expect(() => OrganizationV2Schema.parse(organization)).toThrow(
      'missing fixed department: integration',
    );
  });
  it('rejects a team assigned to the wrong department', () => {
    const organization = cloneOrganization();
    const development = organization.departments.find((department) => department.departmentId === 'development')!;
    development.teams[0] = {
      teamId: 'quality.test',
      name: 'Misfiled Test Team',
      leadAgentId: 'quality.test',
      active: true,
    };

    expect(() => OrganizationV2Schema.parse(organization)).toThrow('does not belong to department: development');
  });

  it('rejects a missing commander identity', () => {
    const organization = cloneOrganization();
    organization.commanderAgentId = 'commander.missing';

    expect(() => OrganizationV2Schema.parse(organization)).toThrow('commander agent not found: commander.missing');
  });

  it('rejects an agent that is not assigned to a fixed organization position', () => {
    const organization = cloneOrganization();
    organization.agents.push({
      agentId: 'development.ghost',
      level: 'team',
      departmentId: 'development',
      teamId: 'development.frontend',
      isProduction: true,
    });

    expect(() => OrganizationV2Schema.parse(organization)).toThrow('unknown organization agent: development.ghost');
  });

  it('rejects role and ownership mismatches', () => {
    const organization = cloneOrganization();
    const quality = organization.departments.find((department) => department.departmentId === 'quality')!;
    quality.leadAgentId = 'development';

    expect(() => OrganizationV2Schema.parse(organization)).toThrow(
      'department agent ownership mismatch: development',
    );
  });
});

describe('AgentIdentitySchema and AgentRegistryV2Schema validation', () => {
  it('rejects a cross-cutting department agent marked as production', () => {
    expect(() => AgentIdentitySchema.parse({
      agentId: 'review',
      level: 'department',
      departmentId: 'review',
      teamId: null,
      isProduction: true,
    })).toThrow('cross-cutting department agents cannot be production agents');
  });

  it('rejects duplicate agent IDs in the registry', () => {
    expect(() => AgentRegistryV2Schema.parse([commander, commander])).toThrow(
      'duplicate agent ID: commander',
    );
  });

  it('rejects role and ownership mismatches in an identity', () => {
    expect(() => AgentIdentitySchema.parse({
      agentId: 'development.frontend',
      level: 'team',
      departmentId: 'development',
      teamId: 'quality.test',
      isProduction: true,
    })).toThrow('team ownership mismatch');
  });
});




