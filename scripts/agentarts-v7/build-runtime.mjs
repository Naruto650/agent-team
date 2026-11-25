import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export const BUSINESS_DEPARTMENTS = Object.freeze([
  { departmentId: 'beautification', workflowDepartment: 'beautification', teams: ['beautification.ui', 'beautification.ux', 'beautification.visual'] },
  { departmentId: 'development', workflowDepartment: 'development', teams: ['development.frontend', 'development.backend', 'development.database'] },
  { departmentId: 'quality', workflowDepartment: 'quality', teams: ['quality.test', 'quality.optimization', 'quality.security'] },
  { departmentId: 'maintenance', workflowDepartment: 'maintenance', teams: ['maintenance.deployment', 'maintenance.operations', 'maintenance.iteration'] },
]);

export const GATE_TOKENS = Object.freeze([
  '__GATE_PASS__',
  '__GATE_RETRY__',
  '__GATE_BLOCKED__',
  '__GATE_INVALID__',
]);

const REVIEW_WORKFLOW = 'AgentTeam-V7-Review-Control';
const INTEGRATION_WORKFLOW = 'AgentTeam-V7-Integration-Control';
const TEAM_WORKFLOW = 'AgentTeam-V7-Team';
const DEPARTMENT_WORKFLOW = 'AgentTeam-V7-Department';

function n(id, type, title, config = {}) {
  return { id, type, title, config };
}

function e(from, to, when) {
  return { from, to, ...(when ? { when } : {}) };
}

function gateBranch(prefix) {
  return [
    e(`${prefix}_gate`, `${prefix}_branch`),
    e(`${prefix}_branch`, `${prefix}_pass`, '__GATE_PASS__'),
    e(`${prefix}_branch`, `${prefix}_retry`, '__GATE_RETRY__'),
    e(`${prefix}_branch`, `${prefix}_blocked`, '__GATE_BLOCKED__'),
    e(`${prefix}_branch`, `${prefix}_invalid`, '__GATE_INVALID__'),
  ];
}

export function buildMasterWorkflow() {
  const departmentNodes = BUSINESS_DEPARTMENTS.map((department) =>
    n(`department_${department.departmentId}`, 'subworkflow', `${department.departmentId} department`, {
      workflow: DEPARTMENT_WORKFLOW,
      departmentId: department.departmentId,
      activeTeams: department.teams,
    }),
  );
  return {
    schemaVersion: 'agentarts-workflow-dsl/v1',
    workflow: { id: 'AgentTeam-V7-Master', name: 'AgentTeam-V7-Master', type: 'task' },
    hierarchy: { levels: ['commander', 'department', 'team'], businessDepartments: BUSINESS_DEPARTMENTS.map((d) => d.departmentId), crossCuttingDepartments: ['review', 'integration'] },
    userChannel: { allowedAgentId: 'commander', purpose: 'commander_decision_and_acceptance_only' },
    inputs: [
      { name: 'query', type: 'string', required: true },
      { name: 'task_packet_json', type: 'json-string', required: true },
      { name: 'session_id', type: 'string', required: true },
    ],
    nodes: [
      n('start', 'start', 'Start'),
      n('commander_plan', 'agent', 'Commander project plan', { agentId: 'commander', level: 'commander' }),
      n('commander_plan_review', 'subworkflow', 'Review commander plan', { workflow: REVIEW_WORKFLOW, reviewScope: 'commander', stage: 'plan' }),
      n('commander_plan_gate', 'code', 'Validate commander PlanStamp', { tokens: [...GATE_TOKENS] }),
      n('commander_plan_branch', 'branch', 'Commander plan disposition', { operand: 'commander_plan_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('commander_plan_pass', 'code', 'Commander plan accepted', { stampRef: 'commander_plan_review.stamp_ref', receiptRef: 'commander_plan_review.receipt_ref' }),
      n('commander_plan_retry', 'loop', 'Commander plan rework', { maxIterations: 'task.retryBudget', returnTo: 'commander_plan' }),
      n('commander_plan_blocked', 'subworkflow', 'Commander plan adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('commander_plan_invalid', 'end', 'Fail closed', { status: 'invalid' }),
      n('user_plan_approval', 'user_input', 'Commander-only user approval', { channel: 'user', actorAgentId: 'commander', decision: 'require_explicit_approval' }),
      n('department_dispatch', 'parallel', 'Dispatch active business departments', { departments: BUSINESS_DEPARTMENTS.map((d) => d.departmentId), join: 'collect_all_active_departments' }),
      ...departmentNodes,
      n('collect_all_active_departments', 'join', 'Collect departments with explicit skipped', { expectedDepartments: BUSINESS_DEPARTMENTS.map((d) => d.departmentId), inactiveOutput: 'skipped', requireAllActive: true }),
      n('project_integration_plan', 'subworkflow', 'Project integration plan', { workflow: INTEGRATION_WORKFLOW, scope: 'project', stage: 'plan' }),
      n('project_integration_execute', 'subworkflow', 'Project integration', { workflow: INTEGRATION_WORKFLOW, scope: 'project', stage: 'execute' }),
      n('project_integration_review', 'subworkflow', 'Review project integration', { workflow: REVIEW_WORKFLOW, reviewScope: 'project_integration', stage: 'integration' }),
      n('project_integration_gate', 'code', 'Validate project IntegrationStamp', { tokens: [...GATE_TOKENS] }),
      n('project_integration_branch', 'branch', 'Project integration disposition', { operand: 'project_integration_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('project_integration_pass', 'subworkflow', 'Commander final validation', { workflow: REVIEW_WORKFLOW, mode: 'commander_final_validation' }),
      n('project_integration_retry', 'loop', 'Project integration rework', { maxIterations: 'integrationRetryBudget', returnTo: 'project_integration_plan' }),
      n('project_integration_blocked', 'subworkflow', 'Commander integration adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('project_integration_invalid', 'end', 'Fail closed', { status: 'invalid' }),
      n('final_review', 'subworkflow', 'Review final delivery evidence', { workflow: REVIEW_WORKFLOW, reviewScope: 'commander', stage: 'artifact' }),
      n('final_gate', 'code', 'Validate final stamps and receipts', { tokens: [...GATE_TOKENS] }),
      n('final_branch', 'branch', 'Final validation disposition', { operand: 'final_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('user_acceptance', 'user_input', 'Commander-only user acceptance', { channel: 'user', actorAgentId: 'commander', decision: 'require_signed_acceptance' }),
      n('end', 'end', 'Delivery complete'),
    ],
    edges: [
      e('start', 'commander_plan'),
      e('commander_plan', 'commander_plan_review'),
      ...gateBranch('commander_plan'),
      e('commander_plan_pass', 'user_plan_approval'),
      e('commander_plan_retry', 'commander_plan'),
      e('user_plan_approval', 'department_dispatch'),
      ...BUSINESS_DEPARTMENTS.map((d) => e('department_dispatch', `department_${d.departmentId}`)),
      ...BUSINESS_DEPARTMENTS.map((d) => e(`department_${d.departmentId}`, 'collect_all_active_departments')),
      e('collect_all_active_departments', 'project_integration_plan'),
      e('project_integration_plan', 'project_integration_execute'),
      e('project_integration_execute', 'project_integration_review'),
      ...gateBranch('project_integration'),
      e('project_integration_pass', 'final_review'),
      e('project_integration_retry', 'project_integration_plan'),
      e('final_review', 'final_gate'),
      e('final_gate', 'final_branch'),
      e('final_branch', 'user_acceptance', '__GATE_PASS__'),
      e('final_branch', 'project_integration_retry', '__GATE_RETRY__'),
      e('final_branch', 'project_integration_blocked', '__GATE_BLOCKED__'),
      e('final_branch', 'end', '__GATE_INVALID__'),
      e('user_acceptance', 'end'),
    ],
  };
}

export function buildDepartmentWorkflow() {
  return {
    schemaVersion: 'agentarts-workflow-dsl/v1',
    workflow: { id: DEPARTMENT_WORKFLOW, name: DEPARTMENT_WORKFLOW, type: 'task' },
    inputs: [{ name: 'department_id', type: 'string', required: true }, { name: 'task_packet_json', type: 'json-string', required: true }],
    nodes: [
      n('start', 'start', 'Start'),
      n('department_plan', 'agent', 'Department agent plan', { level: 'department' }),
      n('department_plan_review', 'subworkflow', 'Review department plan', { workflow: REVIEW_WORKFLOW, reviewScope: 'department', stage: 'plan' }),
      n('department_plan_gate', 'code', 'Validate department PlanStamp', { tokens: [...GATE_TOKENS] }),
      n('department_plan_branch', 'branch', 'Department plan disposition', { operand: 'department_plan_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('department_plan_pass', 'code', 'Department plan approved', { stampRef: 'department_plan_review.stamp_ref' }),
      n('department_plan_retry', 'loop', 'Department plan rework', { maxIterations: 'task.retryBudget', returnTo: 'department_plan' }),
      n('department_plan_blocked', 'subworkflow', 'Department plan adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('department_plan_invalid', 'end', 'Fail closed'),
      n('department_execute', 'agent', 'Execute department responsibility', { level: 'department' }),
      n('department_record', 'mcp', 'Persist department construction record', { tool: 'submit_construction_record' }),
      n('department_artifact', 'agent', 'Produce department delivery manifest', { level: 'department' }),
      n('department_artifact_review', 'subworkflow', 'Review department artifact', { workflow: REVIEW_WORKFLOW, reviewScope: 'department', stage: 'artifact' }),
      n('department_artifact_gate', 'code', 'Validate department ArtifactStamp', { tokens: [...GATE_TOKENS] }),
      n('department_artifact_branch', 'branch', 'Department artifact disposition', { operand: 'department_artifact_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('department_artifact_pass', 'code', 'Department artifact approved', { stampRef: 'department_artifact_review.stamp_ref' }),
      n('department_artifact_retry', 'loop', 'Department artifact rework', { maxIterations: 'task.retryBudget', returnTo: 'department_execute' }),
      n('department_artifact_blocked', 'subworkflow', 'Department artifact adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('department_artifact_invalid', 'end', 'Fail closed'),
      n('team_dispatch', 'parallel', 'Dispatch active teams', { workflow: TEAM_WORKFLOW, activeTeamsExpression: 'input.activeTeams', inactiveOutput: 'skipped' }),
      n('team_join', 'join', 'Collect active teams', { requireAllActive: true, inactiveOutput: 'skipped' }),
      n('department_integration_plan', 'subworkflow', 'Department integration plan', { workflow: INTEGRATION_WORKFLOW, scope: 'department', stage: 'plan' }),
      n('department_integration_execute', 'subworkflow', 'Department integration', { workflow: INTEGRATION_WORKFLOW, scope: 'department', stage: 'execute' }),
      n('department_integration_review', 'subworkflow', 'Review department integration', { workflow: REVIEW_WORKFLOW, reviewScope: 'department_integration', stage: 'integration' }),
      n('department_integration_gate', 'code', 'Validate department IntegrationStamp', { tokens: [...GATE_TOKENS] }),
      n('department_integration_branch', 'branch', 'Department integration disposition', { operand: 'department_integration_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('department_integration_pass', 'end', 'Return stamped department'),
      n('department_integration_retry', 'loop', 'Department integration rework', { maxIterations: 'integrationRetryBudget', returnTo: 'department_integration_plan' }),
      n('department_integration_blocked', 'subworkflow', 'Department integration adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('department_integration_invalid', 'end', 'Fail closed'),
    ],
    edges: [
      e('start', 'department_plan'), e('department_plan', 'department_plan_review'),
      ...gateBranch('department_plan'), e('department_plan_pass', 'department_execute'), e('department_plan_retry', 'department_plan'),
      e('department_execute', 'department_record'), e('department_record', 'department_artifact'), e('department_artifact', 'department_artifact_review'),
      ...gateBranch('department_artifact'), e('department_artifact_pass', 'team_dispatch'), e('department_artifact_retry', 'department_execute'),
      e('team_dispatch', 'team_join'), e('team_join', 'department_integration_plan'), e('department_integration_plan', 'department_integration_execute'),
      e('department_integration_execute', 'department_integration_review'),
      ...gateBranch('department_integration'), e('department_integration_retry', 'department_integration_plan'),
    ],
  };
}

export function buildTeamWorkflow() {
  return {
    schemaVersion: 'agentarts-workflow-dsl/v1',
    workflow: { id: TEAM_WORKFLOW, name: TEAM_WORKFLOW, type: 'task' },
    inputs: [{ name: 'team_id', type: 'string', required: true }, { name: 'task_packet_json', type: 'json-string', required: true }],
    nodes: [
      n('start', 'start', 'Start'),
      n('team_plan', 'agent', 'Team agent construction plan', { level: 'team' }),
      n('team_plan_review', 'subworkflow', 'Review team plan', { workflow: REVIEW_WORKFLOW, reviewScope: 'team', stage: 'plan' }),
      n('team_plan_gate', 'code', 'Validate team PlanStamp', { tokens: [...GATE_TOKENS] }),
      n('team_plan_branch', 'branch', 'Team plan disposition', { operand: 'team_plan_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('team_plan_pass', 'code', 'Team plan approved', { stampRef: 'team_plan_review.stamp_ref' }),
      n('team_plan_retry', 'loop', 'Team plan rework', { maxIterations: 'task.retryBudget', returnTo: 'team_plan' }),
      n('team_plan_blocked', 'subworkflow', 'Team plan adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('team_plan_invalid', 'end', 'Fail closed'),
      n('team_execute', 'agent', 'Execute team responsibility', { level: 'team' }),
      n('team_record', 'mcp', 'Persist construction record', { tool: 'submit_construction_record' }),
      n('team_artifact', 'agent', 'Produce team artifact', { level: 'team' }),
      n('team_artifact_review', 'subworkflow', 'Review team artifact', { workflow: REVIEW_WORKFLOW, reviewScope: 'team', stage: 'artifact' }),
      n('team_artifact_gate', 'code', 'Validate team ArtifactStamp', { tokens: [...GATE_TOKENS] }),
      n('team_artifact_branch', 'branch', 'Team artifact disposition', { operand: 'team_artifact_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('team_artifact_pass', 'end', 'Return stamped artifact'),
      n('team_artifact_retry', 'loop', 'Team artifact rework', { maxIterations: 'task.retryBudget', returnTo: 'team_execute' }),
      n('team_artifact_blocked', 'subworkflow', 'Team artifact adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('team_artifact_invalid', 'end', 'Fail closed'),
    ],
    edges: [
      e('start', 'team_plan'), e('team_plan', 'team_plan_review'), ...gateBranch('team_plan'),
      e('team_plan_pass', 'team_execute'), e('team_plan_retry', 'team_plan'),
      e('team_execute', 'team_record'), e('team_record', 'team_artifact'), e('team_artifact', 'team_artifact_review'),
      ...gateBranch('team_artifact'), e('team_artifact_retry', 'team_execute'),
    ],
  };
}

export function buildReviewWorkflow() {
  return {
    schemaVersion: 'agentarts-workflow-dsl/v1',
    workflow: { id: REVIEW_WORKFLOW, name: REVIEW_WORKFLOW, type: 'task' },
    hierarchyLevel: 'shared-control',
    inputs: [
      { name: 'review_scope', type: 'string', required: true },
      { name: 'stage', type: 'string', required: true },
      { name: 'evidence_json', type: 'json-string', required: true },
    ],
    nodes: [
      n('start', 'start', 'Start shared review'),
      n('review_classify', 'code', 'Classify review scope', { allowedScopes: ['team', 'department', 'commander', 'department_integration', 'project_integration'] }),
      n('review_identity_gate', 'code', 'Enforce independent reviewer', { checks: ['reviewer_not_producer', 'reviewer_registered_in_review_department'] }),
      n('semantic_review', 'agent', 'Review Department semantic review', { departmentId: 'review', isProduction: false }),
      n('stamp_verify', 'mcp', 'Validate stamps, hashes and receipts', { tool: 'validate_stamp' }),
      n('review_gate', 'code', 'Emit fixed review gate token', { tokens: [...GATE_TOKENS], failClosed: true }),
      n('review_branch', 'branch', 'Review disposition', { operand: 'review_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('review_pass', 'code', 'Issue stamp and receipt', { outputs: ['stamp_ref', 'receipt_ref'] }),
      n('review_retry', 'code', 'Return to original responsibility', { outputs: ['rework_owner', 'rework_instruction', 'attempt_increment'] }),
      n('review_blocked', 'code', 'Emit commander_review', { output: 'commander_review' }),
      n('review_invalid', 'end', 'Fail closed'),
      n('review_end', 'end', 'Return review result'),
    ],
    edges: [
      e('start', 'review_classify'), e('review_classify', 'review_identity_gate'), e('review_identity_gate', 'semantic_review'),
      e('semantic_review', 'stamp_verify'), e('stamp_verify', 'review_gate'), e('review_gate', 'review_branch'),
      e('review_branch', 'review_pass', '__GATE_PASS__'), e('review_branch', 'review_retry', '__GATE_RETRY__'),
      e('review_branch', 'review_blocked', '__GATE_BLOCKED__'), e('review_branch', 'review_invalid', '__GATE_INVALID__'),
      e('review_pass', 'review_end'), e('review_retry', 'review_end'), e('review_blocked', 'review_end'),
    ],
  };
}

export function buildIntegrationWorkflow() {
  return {
    schemaVersion: 'agentarts-workflow-dsl/v1',
    workflow: { id: INTEGRATION_WORKFLOW, name: INTEGRATION_WORKFLOW, type: 'task' },
    hierarchyLevel: 'shared-control',
    inputs: [
      { name: 'scope', type: 'string', required: true },
      { name: 'source_stamps_json', type: 'json-string', required: true },
      { name: 'contracts_json', type: 'json-string', required: true },
    ],
    nodes: [
      n('start', 'start', 'Start integration'),
      n('source_graph_gate', 'code', 'Validate exact source evidence graph', { checks: ['all_input_stamps_current', 'all_source_hashes_match', 'contract_closure_matches'] }),
      n('integration_plan', 'agent', 'Integration operator plan', { departmentId: 'integration', isProduction: false }),
      n('integration_plan_review', 'subworkflow', 'Review integration plan', { workflow: REVIEW_WORKFLOW, stage: 'plan' }),
      n('integration_plan_gate', 'code', 'Validate integration PlanStamp', { tokens: [...GATE_TOKENS] }),
      n('integration_plan_branch', 'branch', 'Integration plan disposition', { operand: 'integration_plan_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('integration_plan_pass', 'code', 'Integration plan approved', { stampRef: 'integration_plan_review.stamp_ref' }),
      n('integration_plan_retry', 'loop', 'Integration plan rework', { maxIterations: 'integrationRetryBudget', returnTo: 'integration_plan' }),
      n('integration_plan_blocked', 'subworkflow', 'Integration plan adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('integration_plan_invalid', 'end', 'Fail closed'),
      n('merge_operation', 'agent', 'Semantic merge', { departmentId: 'integration', producer: 'integration_operator' }),
      n('integration_artifact', 'agent', 'Produce integration artifact', { departmentId: 'integration' }),
      n('integration_record', 'mcp', 'Persist integration record', { tool: 'record_integration' }),
      n('integration_review', 'subworkflow', 'Review integration artifact', { workflow: REVIEW_WORKFLOW, stage: 'integration' }),
      n('integration_gate', 'code', 'Validate IntegrationStamp', { tokens: [...GATE_TOKENS] }),
      n('integration_branch', 'branch', 'Integration artifact disposition', { operand: 'integration_gate.gate_token', conditions: [...GATE_TOKENS] }),
      n('integration_pass', 'end', 'Return stamped integration'),
      n('integration_retry', 'branch', 'Route integration failure owner', { failureClasses: ['merge_operation', 'source_content', 'source_contract'] }),
      n('integrator_rework', 'loop', 'Integrator rework', { maxIterations: 'integrationRetryBudget', returnTo: 'merge_operation' }),
      n('source_rework', 'code', 'Return to concrete source task', { outputs: ['source_task_id', 'source_agent_id', 'attempt_increment'] }),
      n('integration_blocked', 'subworkflow', 'Integration adjudication', { workflow: REVIEW_WORKFLOW, mode: 'commander_adjudication' }),
      n('integration_invalid', 'end', 'Fail closed'),
    ],
    edges: [
      e('start', 'source_graph_gate'), e('source_graph_gate', 'integration_plan'), e('integration_plan', 'integration_plan_review'),
      ...gateBranch('integration_plan'), e('integration_plan_pass', 'merge_operation'), e('integration_plan_retry', 'integration_plan'),
      e('merge_operation', 'integration_artifact'), e('integration_artifact', 'integration_record'), e('integration_record', 'integration_review'),
      e('integration_review', 'integration_gate'), e('integration_gate', 'integration_branch'),
      e('integration_branch', 'integration_pass', '__GATE_PASS__'), e('integration_branch', 'integration_retry', '__GATE_RETRY__'),
      e('integration_branch', 'integration_blocked', '__GATE_BLOCKED__'), e('integration_branch', 'integration_invalid', '__GATE_INVALID__'),
      e('integration_retry', 'integrator_rework', 'merge_operation'), e('integration_retry', 'source_rework', 'source_content'),
      e('integration_retry', 'source_rework', 'source_contract'), e('integrator_rework', 'merge_operation'),
    ],
  };
}

export function buildAllWorkflows() {
  return {
    master: buildMasterWorkflow(),
    department: buildDepartmentWorkflow(),
    team: buildTeamWorkflow(),
    review: buildReviewWorkflow(),
    integration: buildIntegrationWorkflow(),
  };
}

export async function writeWorkflowArtifact(name, outputFile) {
  const workflows = buildAllWorkflows();
  const workflow = workflows[name];
  if (!workflow) throw new Error(`unknown V7 workflow artifact: ${name}`);
  await mkdir(dirname(outputFile), { recursive: true });
  await writeFile(outputFile, `${JSON.stringify(workflow, null, 2)}\n`, 'utf8');
  return outputFile;
}

export async function writeWorkflowArtifacts(outputDirectory) {
  const workflows = buildAllWorkflows();
  await mkdir(outputDirectory, { recursive: true });
  const files = {};
  for (const [name, workflow] of Object.entries(workflows)) {
    const file = resolve(outputDirectory, `${name}.json`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify(workflow, null, 2)}\n`, 'utf8');
    files[name] = `${name}.json`;
  }
  const manifest = {
    schemaVersion: 'agentarts-v7-runtime-manifest/v1',
    workflows: files,
    truthBoundary: 'local-structural-artifacts-only-until-console-import-and-run',
  };
  const manifestFile = resolve(outputDirectory, 'manifest.json');
  await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return { files, manifestFile };
}
