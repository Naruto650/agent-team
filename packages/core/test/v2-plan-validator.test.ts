import { describe, expect, it } from 'vitest';
import { validateV2Plan } from '../src/workflow/v2/plan-validator.js';
import { makeGovernancePlan } from './support/v2-fixtures.js';

describe('validateV2Plan', () => {
  it('accepts a fixed, owned organization with all required review and integration commitments', () => {
    const result = validateV2Plan(makeGovernancePlan());

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a missing fixed department and a cross-cutting production agent', () => {
    const missingDepartment = makeGovernancePlan();
    missingDepartment.organization.departments = missingDepartment.organization.departments.filter(
      (department) => department.departmentId !== 'beautification',
    );
    expect(validateV2Plan(missingDepartment)).toMatchObject({ valid: false });
    expect(validateV2Plan(missingDepartment).errors.join('\n')).toMatch(/missing fixed department/i);

    const crosscutProduction = makeGovernancePlan();
    const reviewAgent = crosscutProduction.organization.agents.find((agent) => agent.agentId === 'review');
    if (!reviewAgent) throw new Error('fixture review agent missing');
    reviewAgent.isProduction = true;
    expect(validateV2Plan(crosscutProduction)).toMatchObject({ valid: false });
    expect(validateV2Plan(crosscutProduction).errors.join('\n')).toMatch(
      /cross-cutting department agents cannot be production agents/i,
    );
  });

  it('rejects tasks assigned to inactive departments or teams', () => {
    const plan = makeGovernancePlan();
    const development = plan.organization.departments.find(
      (department) => department.departmentId === 'development',
    );
    if (!development) throw new Error('fixture development department missing');
    development.active = false;
    development.teams.forEach((team) => {
      team.active = false;
    });

    const result = validateV2Plan(plan);

    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/inactive.*(department|team)|not active/i);
  });

  it('rejects agent ownership mismatches', () => {
    const plan = makeGovernancePlan();
    const frontend = plan.organization.agents.find(
      (agent) => agent.agentId === 'development.frontend',
    );
    if (!frontend) throw new Error('fixture frontend agent missing');
    frontend.departmentId = 'beautification';

    const result = validateV2Plan(plan);

    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/ownership|belongs to|team ownership/i);
  });

  it('requires plan and artifact review arrangements for every active production agent', () => {
    const plan = makeGovernancePlan();
    plan.reviewArrangements = plan.reviewArrangements.filter(
      (arrangement) => arrangement.productionAgentId !== 'development.frontend',
    );

    const result = validateV2Plan(plan);

    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/review arrangement.*development\.frontend/i);
  });

  it('requires review and plan/artifact reviewers to be independent review actors', () => {
    const plan = makeGovernancePlan();
    const arrangement = plan.reviewArrangements.find(
      (candidate) => candidate.productionAgentId === 'development.frontend',
    );
    if (!arrangement) throw new Error('fixture arrangement missing');
    arrangement.artifactReviewerAgentId = arrangement.planReviewerAgentId;

    const result = validateV2Plan(plan);

    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/artifact reviewer|independent|review\./i);
  });

  it('requires every active business department integration and review arrangement', () => {
    const plan = makeGovernancePlan();
    plan.integrations = plan.integrations.filter(
      (integration) => !(integration.scope === 'department' && integration.targetId === 'quality'),
    );

    const result = validateV2Plan(plan);

    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/department integration.*quality/i);
  });

  it('requires exactly one project integration review and commander final review', () => {
    const missingProject = makeGovernancePlan();
    missingProject.integrations = missingProject.integrations.filter(
      (integration) => integration.scope !== 'project',
    );
    expect(validateV2Plan(missingProject).errors.join('\n')).toMatch(/project integration/i);

    const wrongFinalReviewer = makeGovernancePlan();
    wrongFinalReviewer.finalReviewerAgentId = 'review';
    expect(validateV2Plan(wrongFinalReviewer).errors.join('\n')).toMatch(/final reviewer.*commander/i);
  });
});

describe('V2 integration execution identity validation', () => {
  it('requires a traceable task id for every department and project integration', () => {
    const missing = makeGovernancePlan();
    const arrangement = missing.integrations[0]!;
    delete (arrangement as Partial<typeof arrangement>).taskId;
    const result = validateV2Plan(missing);
    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/integration taskId/i);
  });

  it('rejects duplicate integration task ids without marking control agents as production', () => {
    const plan = makeGovernancePlan();
    plan.integrations[1]!.taskId = plan.integrations[0]!.taskId;
    const result = validateV2Plan(plan);
    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/duplicate integration taskId/i);
    expect(plan.tasks.some((task) => task.ownerAgentId.startsWith('integration.'))).toBe(false);
  });
});

describe('V2 task identity ambiguity validation', () => {
  it('rejects duplicate active task ownership deterministically', () => {
    const plan = makeGovernancePlan();
    plan.tasks.push({ ...plan.tasks[0]!, taskId: 'T-DUPLICATE-OWNER' });
    const result = validateV2Plan(plan);
    expect(result.valid).toBe(false);
    expect(result.errors.join('\n')).toMatch(/duplicate active task owner/i);
  });
});
