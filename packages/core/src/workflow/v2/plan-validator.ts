import {
  BUSINESS_DEPARTMENT_IDS,
  OrganizationV2Schema,
} from '@agent-team/shared';
import type {
  AgentIdentity,
  DepartmentId,
  OrganizationV2,
  TeamId,
} from '@agent-team/shared';

export type GovernanceTaskId = string;

export interface V2GovernanceTask {
  taskId: GovernanceTaskId;
  ownerAgentId: string;
  departmentId: DepartmentId | null;
  teamId: TeamId | null;
  active: boolean;
}

export interface AgentReviewArrangementV2 {
  productionAgentId: string;
  planReviewerAgentId: string;
  artifactReviewerAgentId: string;
}

export interface IntegrationArrangementV2 {
  scope: 'department' | 'project';
  targetId: string;
  taskId: string;
  integratorAgentId: string;
  planReviewerAgentId: string;
  artifactReviewerAgentId: string;
}

export interface V2GovernancePlan {
  organization: OrganizationV2;
  tasks: V2GovernanceTask[];
  reviewArrangements: AgentReviewArrangementV2[];
  integrations: IntegrationArrangementV2[];
  finalReviewerAgentId: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  reasons: string[];
}

function isRegisteredCrosscutActor(
  agentsById: ReadonlyMap<string, AgentIdentity>,
  agentId: string,
  departmentId: 'review' | 'integration',
): boolean {
  const agent = agentsById.get(agentId);
  return Boolean(
    agent &&
      agent.level === 'department' &&
      agent.departmentId === departmentId &&
      agent.teamId === null &&
      !agent.isProduction,
  );
}

function isReviewActor(
  agentsById: ReadonlyMap<string, AgentIdentity>,
  agentId: string,
): boolean {
  return isRegisteredCrosscutActor(agentsById, agentId, 'review');
}

function isIntegrationActor(
  agentsById: ReadonlyMap<string, AgentIdentity>,
  agentId: string,
): boolean {
  return isRegisteredCrosscutActor(agentsById, agentId, 'integration');
}

function isBusinessDepartment(
  organization: OrganizationV2,
  departmentId: string | null,
): boolean {
  return (
    departmentId !== null &&
    (BUSINESS_DEPARTMENT_IDS as readonly string[]).includes(departmentId) &&
    organization.departments.some(
      (department) => department.departmentId === departmentId,
    )
  );
}

export function activeProductionAgents(organization: OrganizationV2): AgentIdentity[] {
  const activeDepartmentIds = new Set(
    organization.departments
      .filter((department) => department.active)
      .map((department) => department.departmentId),
  );
  const activeTeamIds = new Set(
    organization.departments.flatMap((department) =>
      department.teams
        .filter((team) => team.active)
        .map((team) => team.teamId),
    ),
  );

  return organization.agents.filter((agent) => {
    if (!agent.isProduction) {
      return false;
    }
    if (agent.level === 'commander') {
      return true;
    }
    if (agent.departmentId === null || !activeDepartmentIds.has(agent.departmentId)) {
      return false;
    }
    if (agent.level === 'team') {
      return agent.teamId !== null && activeTeamIds.has(agent.teamId);
    }
    return true;
  });
}

export function validateV2Plan(plan: V2GovernancePlan): ValidationResult {
  const errors: string[] = [];
  const add = (message: string): void => {
    if (!errors.includes(message)) {
      errors.push(message);
    }
  };

  if (!plan || !plan.organization) {
    return {
      valid: false,
      errors: ['[organization] V2 plan requires a fixed organization'],
      reasons: ['[organization] V2 plan requires a fixed organization'],
    };
  }

  const parsedOrganization = OrganizationV2Schema.safeParse(plan.organization);
  if (!parsedOrganization.success) {
    for (const issue of parsedOrganization.error.issues) {
      add(`[organization] ${issue.message}`);
    }
  }

  const organization = plan.organization;
  const agentsById = new Map(
    organization.agents.map((agent) => [agent.agentId, agent]),
  );
  const departmentsById = new Map(
    organization.departments.map((department) => [department.departmentId, department]),
  );

  if (!Array.isArray(plan.tasks) || plan.tasks.length === 0) {
    add('[tasks] V2 plan requires at least one task assignment');
  }

  const seenTaskIds = new Set<string>();
  const activeTaskOwners = new Set<string>();
  const integrationTaskIds = new Set<string>();
  for (const task of plan.tasks ?? []) {
    if (!task.taskId.trim()) {
      add('[tasks] task id is required');
    }
    if (seenTaskIds.has(task.taskId)) {
      add(`[tasks] duplicate task id: ${task.taskId}`);
    }
    seenTaskIds.add(task.taskId);

    const owner = agentsById.get(task.ownerAgentId);
    if (!owner) {
      add(`[task:${task.taskId}] unknown owner agent: ${task.ownerAgentId}`);
      continue;
    }
    if (
      owner.departmentId !== task.departmentId ||
      owner.teamId !== task.teamId
    ) {
      add(`[task:${task.taskId}] owner ${owner.agentId} does not own the assigned department/team`);
    }
    if (!owner.isProduction) {
      add(`[task:${task.taskId}] non-production agents cannot own production tasks`);
      continue;
    }
    if (!task.active) {
      continue;
    }
    if (activeTaskOwners.has(task.ownerAgentId)) {
      add(`[task:${task.taskId}] duplicate active task owner: ${task.ownerAgentId}`);
    }
    activeTaskOwners.add(task.ownerAgentId);

    const department = task.departmentId
      ? departmentsById.get(task.departmentId)
      : undefined;
    if (task.departmentId !== null && !department) {
      add(`[task:${task.taskId}] task is assigned to an unknown department: ${task.departmentId}`);
    } else if (department && !department.active) {
      add(
        `[task:${task.taskId}] task is assigned to an inactive department: ${department.departmentId}`,
      );
    }

    if (task.teamId !== null) {
      const team = department?.teams.find((candidate) => candidate.teamId === task.teamId);
      if (!team) {
        add(`[task:${task.taskId}] task is assigned to an unknown team: ${task.teamId}`);
      } else if (!team.active) {
        add(`[task:${task.taskId}] task is assigned to an inactive team: ${team.teamId}`);
      }
    }
  }

  const activeAgents = activeProductionAgents(organization);
  const activeAgentIds = new Set(activeAgents.map((agent) => agent.agentId));
  for (const agent of activeAgents) {
    if (!activeTaskOwners.has(agent.agentId)) {
      add(`[task:${agent.agentId}] missing active task assignment`);
    }
  }
  const arrangementsByAgent = new Map<string, AgentReviewArrangementV2>();

  for (const arrangement of plan.reviewArrangements ?? []) {
    if (arrangementsByAgent.has(arrangement.productionAgentId)) {
      add(`[review] duplicate review arrangement for ${arrangement.productionAgentId}`);
      continue;
    }
    arrangementsByAgent.set(arrangement.productionAgentId, arrangement);
  }

  for (const agent of activeAgents) {
    const arrangement = arrangementsByAgent.get(agent.agentId);
    if (!arrangement) {
      add(
        `[review] missing plan+artifact review arrangement for active production agent: ${agent.agentId}`,
      );
      continue;
    }
    if (!isReviewActor(agentsById, arrangement.planReviewerAgentId)) {
      add(
        `[review:${agent.agentId}] plan reviewer must be a review actor, received ${arrangement.planReviewerAgentId}`,
      );
    }
    if (!isReviewActor(agentsById, arrangement.artifactReviewerAgentId)) {
      add(
        `[review:${agent.agentId}] artifact reviewer must be a review actor, received ${arrangement.artifactReviewerAgentId}`,
      );
    }
    if (arrangement.planReviewerAgentId === arrangement.artifactReviewerAgentId) {
      add(
        `[review:${agent.agentId}] plan and artifact reviewers must be independent review instances`,
      );
    }
    if (
      arrangement.planReviewerAgentId === agent.agentId ||
      arrangement.artifactReviewerAgentId === agent.agentId
    ) {
      add(`[review:${agent.agentId}] reviewer cannot also be the production agent`);
    }
  }

  for (const arrangement of plan.reviewArrangements ?? []) {
    if (!activeAgentIds.has(arrangement.productionAgentId)) {
      const productionAgent = agentsById.get(arrangement.productionAgentId);
      if (productionAgent?.isProduction) {
        add(
          `[review:${arrangement.productionAgentId}] inactive production agent cannot have an active review arrangement`,
        );
      } else {
        add(
          `[review:${arrangement.productionAgentId}] review arrangements must target a production agent`,
        );
      }
    }
  }

  const integrationKeys = new Set<string>();
  for (const integration of plan.integrations ?? []) {
    const key = `${integration.scope}:${integration.targetId}`;
    if (!integration.taskId?.trim()) {
      add(`[integration:${key}] integration taskId is required`);
    } else {
      if (seenTaskIds.has(integration.taskId) || integrationTaskIds.has(integration.taskId)) {
        add(`[integration:${key}] duplicate integration taskId: ${integration.taskId}`);
      }
      integrationTaskIds.add(integration.taskId);
    }
    if (integrationKeys.has(key)) {
      add(`[integration] duplicate integration arrangement: ${key}`);
    }
    integrationKeys.add(key);

    if (!isIntegrationActor(agentsById, integration.integratorAgentId)) {
      add(
        `[integration:${key}] integrator must be an integration actor, received ${integration.integratorAgentId}`,
      );
    }
    if (!isReviewActor(agentsById, integration.planReviewerAgentId)) {
      add(
        `[integration:${key}] integration plan reviewer must be a review actor`,
      );
    }
    if (!isReviewActor(agentsById, integration.artifactReviewerAgentId)) {
      add(
        `[integration:${key}] integration artifact reviewer must be a review actor`,
      );
    }
    if (integration.planReviewerAgentId === integration.artifactReviewerAgentId) {
      add(
        `[integration:${key}] integration plan and artifact reviewers must be independent`,
      );
    }
    if (
      integration.integratorAgentId === integration.planReviewerAgentId ||
      integration.integratorAgentId === integration.artifactReviewerAgentId
    ) {
      add(`[integration:${key}] integration cannot review its own output`);
    }

    if (integration.scope === 'department') {
      const department = departmentsById.get(integration.targetId as DepartmentId);
      if (!isBusinessDepartment(organization, integration.targetId)) {
        add(
          `[integration:${key}] department integration target must be a business department`,
        );
      } else if (!department?.active) {
        add(
          `[integration:${key}] inactive department cannot have an integration arrangement`,
        );
      }
    } else if (integration.targetId !== 'project') {
      add(`[integration:${key}] project integration target must be project`);
    }
  }

  for (const department of organization.departments) {
    if (
      department.active &&
      isBusinessDepartment(organization, department.departmentId) &&
      !integrationKeys.has(`department:${department.departmentId}`)
    ) {
      add(
        `[integration] missing department integration arrangement for active department: ${department.departmentId}`,
      );
    }
  }

  const projectIntegrations = plan.integrations?.filter(
    (integration) => integration.scope === 'project',
  ) ?? [];
  if (projectIntegrations.length !== 1) {
    add('[integration] exactly one project integration arrangement is required');
  }

  if (plan.finalReviewerAgentId !== organization.commanderAgentId) {
    add(
      `[final-review] final reviewer must be the commander ${organization.commanderAgentId}, received ${plan.finalReviewerAgentId}`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    reasons: [...errors],
  };
}
