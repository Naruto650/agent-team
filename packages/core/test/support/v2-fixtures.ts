import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  GateReceipt,
  IntegrationPlan,
  IntegrationRecordV2,
  IntegrationStamp,
  OrganizationV2,
  PlanStamp,
  ProjectStateToken,
  ReviewDecisionV2,
  Stamp,
  TaskStateToken,
  UserAcceptanceRecord,
} from '@agent-team/shared';
import { sha256Hex as digest } from '../../src/governance/canonical-json.js';
import { StampIssuer } from '../../src/governance/review-authority.js';
import type { V2GovernancePlan } from '../../src/workflow/v2/plan-validator.js';
export const TEST_STAMP_SECRET = 'agent-team-v7-test-only-secret-material-32';
export const TEST_STAMP_ISSUER_KEY_ID = 'agent-team-v7-test-issuer';
export const TEST_STAMP_ISSUER = new StampIssuer({
  secret: TEST_STAMP_SECRET,
  issuerKeyId: TEST_STAMP_ISSUER_KEY_ID,
});
export const TEST_GATE_OPTIONS = { authority: TEST_STAMP_ISSUER.verifier };

import type { TaskStateV2 } from '../../src/workflow/v2/state-machine.js';

const hashValue = (value: unknown): string => `sha256:${digest(value)}`;

const businessDepartmentIds = ['beautification', 'development', 'quality', 'maintenance'] as const;
const teamIdsByDepartment = {
  beautification: ['beautification.ui', 'beautification.ux', 'beautification.visual'],
  development: ['development.frontend', 'development.backend', 'development.database'],
  quality: ['quality.test', 'quality.optimization', 'quality.security'],
  maintenance: ['maintenance.deployment', 'maintenance.operations', 'maintenance.iteration'],
} as const;

export function makeOrganization(): OrganizationV2 {
  const reviewActorIds = [
    'review.commander.plan',
    'review.commander.delivery',
    ...businessDepartmentIds.flatMap((departmentId) => [
      `review.department.${departmentId}.plan`,
      `review.department.${departmentId}.artifact`,
    ]),
    ...businessDepartmentIds.flatMap((departmentId) =>
      teamIdsByDepartment[departmentId].flatMap((teamId) => [
        `review.team.${teamId}.plan`,
        `review.team.${teamId}.artifact`,
      ]),
    ),
    ...businessDepartmentIds.flatMap((departmentId) => [
      `review.integration.${departmentId}.plan`,
      `review.integration.${departmentId}.artifact`,
    ]),
    'review.integration.project.plan',
    'review.integration.project.artifact',
  ];
  const integrationActorIds = [
    'integration.project',
    ...businessDepartmentIds.map((departmentId) => `integration.department.${departmentId}`),
  ];

  return {
    commanderAgentId: 'commander',
    departments: [
      ...businessDepartmentIds.map((departmentId) => ({
        departmentId,
        name: `${departmentId} department`,
        leadAgentId: departmentId,
        active: true,
        teams: teamIdsByDepartment[departmentId].map((teamId) => ({
          teamId,
          name: `${teamId} team`,
          leadAgentId: teamId,
          active: true,
        })),
      })),
      { departmentId: 'review', name: 'review department', leadAgentId: 'review', active: true, teams: [] },
      { departmentId: 'integration', name: 'integration department', leadAgentId: 'integration', active: true, teams: [] },
    ],
    agents: [
      { agentId: 'commander', level: 'commander', departmentId: null, teamId: null, isProduction: true },
      ...businessDepartmentIds.flatMap((departmentId) => [
        {
          agentId: departmentId,
          level: 'department' as const,
          departmentId,
          teamId: null,
          isProduction: true,
        },
        ...teamIdsByDepartment[departmentId].map((teamId) => ({
          agentId: teamId,
          level: 'team' as const,
          departmentId,
          teamId,
          isProduction: true,
        })),
      ]),
      { agentId: 'review', level: 'department' as const, departmentId: 'review' as const, teamId: null, isProduction: false },
      ...reviewActorIds.map((agentId) => ({
        agentId,
        level: 'department' as const,
        departmentId: 'review' as const,
        teamId: null,
        isProduction: false,
      })),
      { agentId: 'integration', level: 'department' as const, departmentId: 'integration' as const, teamId: null, isProduction: false },
      ...integrationActorIds.map((agentId) => ({
        agentId,
        level: 'department' as const,
        departmentId: 'integration' as const,
        teamId: null,
        isProduction: false,
      })),
    ],
  };
}

export function activeProductionAgentIds(org: OrganizationV2): string[] {
  const activeDepartmentIds = new Set(
    org.departments
      .filter((department) => department.active)
      .map((department) => department.departmentId),
  );
  const activeTeamIds = new Set(
    org.departments.flatMap((department) =>
      department.teams.filter((team) => team.active).map((team) => team.teamId),
    ),
  );

  return org.agents
    .filter((agent) => agent.isProduction)
    .filter((agent) => {
      if (agent.level === 'commander') return true;
      if (!agent.departmentId || !activeDepartmentIds.has(agent.departmentId)) return false;
      if (agent.level === 'team') return Boolean(agent.teamId && activeTeamIds.has(agent.teamId));
      return true;
    })
    .map((agent) => agent.agentId);
}

export function makeGovernancePlan(organization = makeOrganization()) {
  const activeAgentIds = activeProductionAgentIds(organization);
  const activeBusinessDepartments = organization.departments.filter(
    (department) => department.active && department.departmentId !== 'review' && department.departmentId !== 'integration',
  );

  return {
    organization,
    tasks: activeAgentIds.map((agentId) => {
      const agent = organization.agents.find((candidate) => candidate.agentId === agentId);
      return {
        taskId: `T-${agentId}`,
        ownerAgentId: agentId,
        departmentId: agent?.departmentId ?? null,
        teamId: agent?.teamId ?? null,
        active: true,
      };
    }),
    reviewArrangements: activeAgentIds.map((agentId) => {
      const agent = organization.agents.find((candidate) => candidate.agentId === agentId);
      if (agent?.level === 'commander') {
        return {
          productionAgentId: agentId,
          planReviewerAgentId: 'review.commander.plan',
          artifactReviewerAgentId: 'review.commander.delivery',
        };
      }
      if (agent?.level === 'department') {
        return {
          productionAgentId: agentId,
          planReviewerAgentId: `review.department.${agentId}.plan`,
          artifactReviewerAgentId: `review.department.${agentId}.artifact`,
        };
      }
      return {
        productionAgentId: agentId,
        planReviewerAgentId: `review.team.${agentId}.plan`,
        artifactReviewerAgentId: `review.team.${agentId}.artifact`,
      };
    }),
    integrations: [
      ...activeBusinessDepartments.map((department) => ({
        scope: 'department' as const,
        targetId: department.departmentId,
        taskId: `T-INT-department-${department.departmentId}`,
        integratorAgentId: `integration.department.${department.departmentId}`,
        planReviewerAgentId: `review.integration.${department.departmentId}.plan`,
        artifactReviewerAgentId: `review.integration.${department.departmentId}.artifact`,
      })),
      {
        scope: 'project' as const,
        targetId: 'project',
        taskId: 'T-INT-project',
        integratorAgentId: 'integration.project',
        planReviewerAgentId: 'review.integration.project.plan',
        artifactReviewerAgentId: 'review.integration.project.artifact',
      },
    ],
    finalReviewerAgentId: organization.commanderAgentId,
  };
}

export interface GateSnapshotFixture {
  workflowId: string;
  projectId: string;
  projectState: 'commander_final_validation' | 'awaiting_user_acceptance';
  attentionRequired?: string;
  governancePlan: V2GovernancePlan;
  organization: OrganizationV2;
  tasks: Array<{
    taskId: string;
    workflowId: string;
    agentId: string;
    scope: 'task' | 'department_integration' | 'project_integration';
    attempt: number;
    integrationAttempt?: number;
    state: TaskStateV2;
    exceptionState?: 'waiting_for_user' | 'escalated' | 'failed_transport';
  }>;
  taskStateTokens: TaskStateToken[];
  projectStateToken: ProjectStateToken;
  plans: ConstructionPlan[];
  records: ConstructionRecord[];
  artifacts: Artifact[];
  stamps: Stamp[];
  reviews: ReviewDecisionV2[];
  integrationPlans: IntegrationPlan[];
  integrations: IntegrationRecordV2[];
  skippedDepartments: string[];
  skippedTeams: string[];
  finalReview: ReviewDecisionV2;
  finalReviewReceipt: GateReceipt;
  userAcceptance: UserAcceptanceRecord;
}

function issuedAt(): string {
  return '2026-11-25T10:00:00.000Z';
}

export function makeCompleteGateSnapshot(): GateSnapshotFixture {
  const organization = makeOrganization();
  const governancePlan = makeGovernancePlan(organization);
  const activeAgentIds = activeProductionAgentIds(organization);
  const plans: ConstructionPlan[] = [];
  const records: ConstructionRecord[] = [];
  const artifacts: Artifact[] = [];
  const stamps: Stamp[] = [];
  const reviews: ReviewDecisionV2[] = [];
  const integrationPlans: IntegrationPlan[] = [];
  const tasks: GateSnapshotFixture['tasks'] = [];
  const artifactByAgent = new Map<string, Artifact>();
  const artifactStampByAgent = new Map<string, ArtifactStamp>();

  for (const agentId of activeAgentIds) {
    const agent = organization.agents.find((candidate) => candidate.agentId === agentId);
    if (!agent) throw new Error(`missing fixture agent ${agentId}`);
    const arrangement = governancePlan.reviewArrangements.find(
      (candidate) => candidate.productionAgentId === agentId,
    );
    if (!arrangement) throw new Error(`missing fixture arrangement ${agentId}`);

    const taskId = `T-${agentId}`;
    const criteria = [{ criterionId: 'deliverable', description: 'Deliverable evidence is complete', passed: true, evidence: 'plan reviewed' }];
    const criteriaHash = hashValue(criteria);
    const plan: ConstructionPlan = {
      planId: `PLAN-${agentId}-A1`,
      taskId,
      workflowId: 'WF-V2-001',
      level: agent.level,
      department: agent.departmentId,
      team: agent.teamId,
      agentId,
      attempt: 1,
      goal: `Deliver ${agentId} responsibility`,
      inputs: ['PROJECT-BRIEF-v1'],
      readScope: [`scope/${agentId}`],
      writeScope: [`scope/${agentId}`],
      dependencies: [],
      contracts: ['PROJECT-BRIEF-v1'],
      steps: [{ stepId: 'S1', description: 'Complete responsibility', expectedFiles: [`${agentId}.txt`] }],
      expectedFiles: [`${agentId}.txt`],
      acceptanceMap: { deliverable: ['test evidence'] },
      criteria,
      evidencePlan: ['test evidence'],
      risks: [],
      criteriaHash,
      retryBudget: 2,
    };
    const planHash = hashValue(plan);
    const planStamp = TEST_STAMP_ISSUER.signStamp({
      stampId: `PS-${agentId}-A1`,
      workflowId: plan.workflowId,
      stampType: 'PlanStamp',
      targetType: 'plan',
      targetId: plan.planId,
      targetHash: planHash,
      planHash,
      recordHash: null,
      criteriaHash,
      reviewId: `R-PLAN-${agentId}-A1`,
      taskId,
      taskScope: 'task',
      decision: 'PASS',
      reviewScope:
        agent.level === 'commander'
          ? 'commander'
          : agent.level === 'department'
            ? 'department'
            : 'team',
      reviewerAgentId: arrangement.planReviewerAgentId,
      producerAgentIds: [agentId],
      attempt: 1,
      criteriaPassed: true,
      status: 'issued',
      issuedAt: issuedAt(),
      revokedAt: null,
      invalidatedReason: null,
    }) as PlanStamp;
    const planReview: ReviewDecisionV2 = {
      reviewId: planStamp.reviewId,
      workflowId: plan.workflowId,
      taskId,
      stage: 'plan',
      targetType: 'plan',
      targetId: plan.planId,
      reviewerAgentId: arrangement.planReviewerAgentId,
      producerAgentIds: [agentId],
      taskScope: 'task',
      reviewScope:
        agent.level === 'commander'
          ? 'commander'
          : agent.level === 'department'
            ? 'department'
            : 'team',
      result: 'PASS',
      criteria,
      criteriaHash,
      reason: 'Plan is within scope',
      attempt: 1,
      createdAt: issuedAt(),
    };
    const record: ConstructionRecord = {
      recordId: `REC-${agentId}-A1`,
      planId: plan.planId,
      taskId,
      agentId,
      attempt: 1,
      status: 'completed',
      summary: `Completed ${agentId} responsibility`,
      changedFiles: [`${agentId}.txt`],
      commands: ['pnpm vitest run'],
      evidence: ['test evidence'],
      acceptanceResults: [{ criterionId: 'deliverable', passed: true, evidence: 'test evidence' }],
      deviations: [],
      decisions: [],
      risks: [],
    };
    const content = { agentId, output: `${agentId} complete` };
    const artifact: Artifact = {
      artifactId: `ART-${agentId}-A1`,
      taskId,
      producerAgentId: agentId,
      level: agent.level,
      department: agent.departmentId,
      team: agent.teamId,
      attempt: 1,
      contentHash: hashValue(content),
      planHash,
      recordHash: hashValue(record),
      criteriaHash,
      planStampId: planStamp.stampId,
      planRef: `plans/${agentId}-A1.md`,
      recordRef: `records/${agentId}-A1.md`,
      content,
    };
    const artifactStamp = TEST_STAMP_ISSUER.signStamp({
      stampId: `AS-${agentId}-A1`,
      workflowId: plan.workflowId,
      stampType: 'ArtifactStamp',
      targetType: 'artifact',
      targetId: artifact.artifactId,
      targetHash: artifact.contentHash,
      planHash: artifact.planHash,
      recordHash: artifact.recordHash,
      criteriaHash: artifact.criteriaHash,
      planStampId: planStamp.stampId,
      reviewId: `R-ARTIFACT-${agentId}-A1`,
      taskId,
      taskScope: 'task',
      decision: 'PASS',
      reviewScope:
        agent.level === 'commander'
          ? 'commander'
          : agent.level === 'department'
            ? 'department'
            : 'team',
      reviewerAgentId: arrangement.artifactReviewerAgentId,
      producerAgentIds: [agentId],
      attempt: 1,
      criteriaPassed: true,
      status: 'issued',
      issuedAt: issuedAt(),
      revokedAt: null,
      invalidatedReason: null,
    }) as ArtifactStamp;
    const artifactReview: ReviewDecisionV2 = {
      reviewId: artifactStamp.reviewId,
      workflowId: plan.workflowId,
      taskId,
      stage: 'artifact',
      targetType: 'artifact',
      targetId: artifact.artifactId,
      reviewerAgentId: arrangement.artifactReviewerAgentId,
      producerAgentIds: [agentId],
      taskScope: 'task',
      reviewScope:
        agent.level === 'commander'
          ? 'commander'
          : agent.level === 'department'
            ? 'department'
            : 'team',
      result: 'PASS',
      criteria,
      criteriaHash,
      reason: 'Artifact and evidence satisfy acceptance',
      attempt: 1,
      createdAt: issuedAt(),
    };

    plans.push(plan);
    records.push(record);
    artifacts.push(artifact);
    stamps.push(planStamp, artifactStamp);
    reviews.push(planReview, artifactReview);
    tasks.push({ taskId, workflowId: plan.workflowId, agentId, scope: 'task', attempt: 1, state: 'completed' });
    artifactByAgent.set(agentId, artifact);
    artifactStampByAgent.set(agentId, artifactStamp);
  }

  const integrations: IntegrationRecordV2[] = [];
  const departmentIntegrationStamps: IntegrationStamp[] = [];

  function addIntegration(
    scope: 'department' | 'project',
    targetId: string,
    sourceStamps: Stamp[],
    arrangement: {
      taskId: string;
      integratorAgentId: string;
      planReviewerAgentId: string;
      artifactReviewerAgentId: string;
    },
  ): IntegrationStamp {
    const integrationId = `INT-${scope}-${targetId}`;
    const taskId = arrangement.taskId;
    const integrationAttempt = 1;
    const taskAttempt = 1;
    const planId = `IPLAN-${integrationId}-A1`;
    const outputArtifactId = `${integrationId}-ART`;
    const inputStamps = sourceStamps.map((stamp) => stamp.stampId);
    const sourceHashes = sourceStamps.map((stamp) => stamp.targetHash);
    const criteria = [{ criterionId: 'integration-complete', description: 'Integrated output is complete and consistent', passed: true, evidence: 'integration plan reviewed' }];
    const criteriaHash = hashValue(criteria);
    const contractIds = ['PROJECT-BRIEF-v1'];
    const contractVersionHashes = [hashValue('PROJECT-BRIEF-v1@1')];
    const integrationPlan: IntegrationPlan = {
      planId,
      integrationId,
      taskId,
      workflowId: 'WF-V2-001',
      scope,
      targetId,
      taskAttempt,
      attempt: integrationAttempt,
      agentId: arrangement.integratorAgentId,
      objective: `Integrate ${targetId} sources`,
      inputStampIds: inputStamps,
      sourceHashes,
      criteria,
      criteriaHash,
      contractIds,
      contractVersionHashes,
      createdAt: issuedAt(),
    };
    const planHash = hashValue(integrationPlan);
    const planStampId = `IPS-${integrationId}-A1`;
    const planReviewId = `R-INT-PLAN-${integrationId}-A1`;
    const integrationStampId = `IS-${integrationId}`;
    const artifactReviewId = `R-INT-ARTIFACT-${integrationId}-A1`;
    const reviewScope = scope === 'department' ? 'department_integration' : 'project_integration';
    const planStamp = TEST_STAMP_ISSUER.signStamp({
      stampId: planStampId,
      workflowId: integrationPlan.workflowId,
      stampType: 'PlanStamp',
      targetType: 'plan',
      targetId: planId,
      targetHash: planHash,
      planHash,
      recordHash: null,
      criteriaHash,
      reviewId: planReviewId,
      taskId,
      taskScope: reviewScope,
      decision: 'PASS',
      reviewScope,
      reviewerAgentId: arrangement.planReviewerAgentId,
      producerAgentIds: [arrangement.integratorAgentId],
      attempt: integrationAttempt,
      criteriaPassed: true,
      status: 'issued',
      issuedAt: issuedAt(),
      revokedAt: null,
      invalidatedReason: null,
    }) as PlanStamp;
    const planReview: ReviewDecisionV2 = {
      reviewId: planReviewId,
      workflowId: integrationPlan.workflowId,
      taskId,
      stage: 'plan',
      targetType: 'plan',
      targetId: planId,
      reviewerAgentId: arrangement.planReviewerAgentId,
      producerAgentIds: [arrangement.integratorAgentId],
      taskScope: reviewScope,
      reviewScope,
      result: 'PASS',
      criteria,
      criteriaHash,
      reason: 'Integration plan is complete and bounded',
      attempt: taskAttempt,
      integrationAttempt,
      createdAt: issuedAt(),
    };    const outputContent = {
      integrationId,
      targetId,
      output: `${targetId} integrated`,
      sources: inputStamps,
    };
    const integrationHash = hashValue(outputContent);
    const integration: IntegrationRecordV2 = {
      integrationId,
      planId,
      planStampId,
      workflowId: 'WF-V2-001',
      taskId,
      scope,
      targetId,
      taskAttempt,
      integrationAttempt,
      integratorAgentId: arrangement.integratorAgentId,
      inputStamps,
      sourceHashes,
      outputArtifactId,
      reviewStampId: integrationStampId,
      status: 'completed',
      summary: `Integrated ${targetId}`,
      evidence: ['integration test evidence'],
      planHash,
      integrationHash,
      criteriaHash,
      contractIds,
      contractVersionHashes,
      createdAt: issuedAt(),
    };
    const outputArtifact: Artifact = {
      artifactId: outputArtifactId,
      taskId,
      producerAgentId: arrangement.integratorAgentId,
      level: 'department',
      department: 'integration',
      team: null,
      attempt: integrationAttempt,
      contentHash: integrationHash,
      planHash,
      recordHash: hashValue(integration),
      criteriaHash,
      planStampId,
      planRef: `integration-plans/${planId}.json`,
      recordRef: `integrations/${integrationId}.json`,
      content: outputContent,
    };
    const integrationStamp = TEST_STAMP_ISSUER.signStamp({
      stampId: integrationStampId,
      workflowId: integration.workflowId,
      stampType: 'IntegrationStamp',
      targetType: reviewScope,
      targetId: outputArtifactId,
      targetHash: integrationHash,
      planHash,
      recordHash: hashValue(integration),
      criteriaHash,
      planStampId,
      inputStampIds: inputStamps,
      sourceHashes,
      reviewId: artifactReviewId,
      taskId,
      taskScope: reviewScope,
      decision: 'PASS',
      reviewScope,
      reviewerAgentId: arrangement.artifactReviewerAgentId,
      producerAgentIds: [arrangement.integratorAgentId],
      attempt: integrationAttempt,
      criteriaPassed: true,
      status: 'issued',
      issuedAt: issuedAt(),
      revokedAt: null,
      invalidatedReason: null,
    }) as IntegrationStamp;
    const artifactReview: ReviewDecisionV2 = {
      reviewId: artifactReviewId,
      workflowId: integration.workflowId,
      taskId,
      stage: 'integration',
      targetType: reviewScope,
      targetId: outputArtifactId,
      reviewerAgentId: arrangement.artifactReviewerAgentId,
      producerAgentIds: [arrangement.integratorAgentId],
      taskScope: reviewScope,
      reviewScope,
      result: 'PASS',
      criteria,
      criteriaHash,
      reason: 'Integration output is complete and consistent',
      attempt: taskAttempt,
      integrationAttempt,
      createdAt: issuedAt(),
    };

    integrationPlans.push(integrationPlan);
    integrations.push(integration);
    artifacts.push(outputArtifact);
    stamps.push(planStamp, integrationStamp);
    reviews.push(planReview, artifactReview);
    tasks.push({
      taskId,
      workflowId: integration.workflowId,
      agentId: arrangement.integratorAgentId,
      scope: reviewScope,
      attempt: taskAttempt,
      integrationAttempt,
      state: 'integration_approved_stamped',
    });
    return integrationStamp;
  }
  for (const department of organization.departments.filter(
    (candidate) =>
      candidate.active &&
      candidate.departmentId !== 'review' &&
      candidate.departmentId !== 'integration',
  )) {
    const arrangement = governancePlan.integrations.find(
      (candidate) => candidate.scope === 'department' && candidate.targetId === department.departmentId,
    );
    if (!arrangement) throw new Error(`missing fixture department integration ${department.departmentId}`);
    const teamStamps = [department.leadAgentId, ...department.teams.filter((team) => team.active).map((team) => team.leadAgentId)]
      .map((agentId) => artifactStampByAgent.get(agentId))
      .filter((stamp): stamp is ArtifactStamp => Boolean(stamp));
    departmentIntegrationStamps.push(
      addIntegration('department', department.departmentId, teamStamps, arrangement),
    );
  }

  const projectArrangement = governancePlan.integrations.find(
    (candidate) => candidate.scope === 'project' && candidate.targetId === 'project',
  );
  if (!projectArrangement) throw new Error('missing fixture project integration');
  const projectStamp = addIntegration('project', 'project', departmentIntegrationStamps, projectArrangement);
  const projectIntegration = integrations.find((candidate) => candidate.scope === 'project');
  if (!projectIntegration) throw new Error('missing project integration record');

  const projectPlanForFinalReview = integrationPlans.find(
    (candidate) => candidate.planId === projectIntegration.planId,
  );
  if (!projectPlanForFinalReview) throw new Error('missing project integration plan for final review');

  const finalReview: ReviewDecisionV2 = {
    reviewId: 'R-FINAL-PROJECT',
    workflowId: 'WF-V2-001',
    taskId: projectIntegration.taskId,
    stage: 'integration',
    targetType: 'project_integration',
    targetId: projectStamp.targetId,
    reviewerAgentId: organization.commanderAgentId,
    producerAgentIds: [projectArrangement.integratorAgentId],
    taskScope: 'project_integration',
    reviewScope: 'project_integration',
    result: 'PASS',
    criteria: projectPlanForFinalReview.criteria.map((criterion) => ({
      ...criterion,
      passed: true,
      evidence: criterion.evidence ?? 'project integration evidence',
    })),
    criteriaHash: projectPlanForFinalReview.criteriaHash,
    reason: 'Commander verified all stamps and delivery evidence',
    attempt: projectIntegration.integrationAttempt,
    integrationAttempt: projectIntegration.integrationAttempt,
    createdAt: issuedAt(),
  };

  const finalReviewReceipt = TEST_STAMP_ISSUER.createGateReceipt({
    workflowId: 'WF-V2-001',
    taskId: projectIntegration.taskId,
    taskScope: 'project_integration',
    transition: 'validate_final',
    fromState: 'project_integration_reviewing',
    toState: 'commander_final_validation',
    attempt: projectIntegration.taskAttempt,
    integrationAttempt: projectIntegration.integrationAttempt,
    reviewId: finalReview.reviewId,
    reviewHash: hashValue(finalReview),
    reviewResult: 'PASS',
    actorAgentId: finalReview.reviewerAgentId,
  });

  const projectOutput = artifacts.find(
    (candidate) => candidate.artifactId === projectIntegration.outputArtifactId,
  );
  if (!projectOutput) throw new Error('missing project integration output artifact');
  const userAcceptance = TEST_STAMP_ISSUER.createUserAcceptance({
    accepted: true,
    evidence: 'user accepted delivery',
    workflowId: 'WF-V2-001',
    projectArtifactHash: projectOutput.contentHash,
    commanderAgentId: organization.commanderAgentId,
  });

  const taskStateTokens = tasks.map((task) =>
    TEST_STAMP_ISSUER.createTaskStateToken({
      workflowId: task.workflowId,
      taskId: task.taskId,
      taskScope: task.scope,
      state: task.state,
      attempt: task.attempt,
      ...(task.integrationAttempt !== undefined
        ? { integrationAttempt: task.integrationAttempt }
        : {}),
      ...(task.exceptionState ? { exceptionState: task.exceptionState } : {}),
    }),
  );
  const projectStateToken = TEST_STAMP_ISSUER.createProjectStateToken({
    workflowId: 'WF-V2-001',
    projectId: 'PROJECT-V2-001',
    state: 'awaiting_user_acceptance',
  });

  return {
    workflowId: 'WF-V2-001',
    projectId: 'PROJECT-V2-001',
    projectState: 'awaiting_user_acceptance' as const,
    governancePlan,
    organization,
    tasks,
    taskStateTokens,
    projectStateToken,
    plans,
    records,
    artifacts,
    stamps,
    reviews,
    integrationPlans,
    integrations,
    skippedDepartments: [],
    skippedTeams: [],
    finalReview,
    finalReviewReceipt,
    userAcceptance,
  };
}
