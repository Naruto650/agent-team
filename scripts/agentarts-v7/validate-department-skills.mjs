import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const REGISTRY_PATH = 'skills/agentarts-v7/departments/registry.json';

const EXPECTED_DEPARTMENTS = ['beautification', 'development', 'quality', 'maintenance'];
const EXPECTED_GATE_TOKENS = [
  '__GATE_PASS__',
  '__GATE_RETRY__',
  '__GATE_BLOCKED__',
  '__GATE_INVALID__',
];
const EXPECTED_STAMP_TYPES = ['PlanStamp', 'ArtifactStamp', 'IntegrationStamp'];
const EXPECTED_PHASES = ['plan', 'execute', 'integrate'];
const EXPECTED_TRUTH_VALUES = ['met', 'not_met', 'not_checked'];
const EXPECTED_EXECUTION_STATUSES = ['not_run', 'completed', 'failed'];
const EXPECTED_EVIDENCE_VALUES = ['provided', 'not_provided'];
const EXPECTED_REVIEW_SCOPES = [
  'departmentPlan',
  'departmentArtifact',
  'teamPlan',
  'teamArtifact',
  'departmentIntegrationPlan',
  'departmentIntegrationArtifact',
];
const SUPPORTED_TOOLS = new Set([
  'read_file',
  'glob',
  'grep',
  'write_file',
  'edit_file',
  'bash',
]);
const FRONTMATTER_FIELDS = new Set([
  'name',
  'description',
  'license',
  'allowed-tools',
  'compatibility',
]);
const REQUIRED_SECTIONS = [
  '## 适用场景',
  '## 输入契约',
  '## 输出契约',
  '## 部门规则',
  '## 可用工具',
  '## 禁止边界',
  '## 双审与印章',
  '## 失败与返工',
  '## 证据与真值',
];
const REQUIRED_BODY_TOKENS = [
  'ConstructionPlan',
  'ConstructionRecord',
  'Artifact',
  'Peer Hub',
  'execution_status',
  'not_checked',
  'not_provided',
  'DECISION:PASS',
  'failed_transport',
  'GateReceipt',
  'integrationAttempt',
  'department_artifact',
  'integrationRequest',
  'integrationOperatorId',
  'integrationRetryBudget',
  'recordHash',
  'artifactHash',
  'sourceGraphHash',
  'local-built/platform-unverified',
  '不直接面向最终用户',
  '不得自审、伪造 PASS 或伪造印章',
];
const SECRET_PATTERNS = [
  /api[_-]?key\s*[:=]\s*["']?[A-Za-z0-9_\-]{8,}/i,
  /authorization\s*:\s*bearer\s+\S+/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function normalizeNewlines(value) {
  return value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function unquote(value) {
  if (
    value.length >= 2
    && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFrontmatter(markdown, label) {
  const normalized = normalizeNewlines(markdown);
  assert(normalized.startsWith('---\n'), `${label}: missing YAML frontmatter`);
  const endIndex = normalized.indexOf('\n---\n', 4);
  assert(endIndex !== -1, `${label}: unterminated YAML frontmatter`);

  const header = normalized.slice(4, endIndex);
  const body = normalized.slice(endIndex + 5);
  const fields = new Map();
  for (const [lineIndex, line] of header.split('\n').entries()) {
    if (!line.trim()) continue;
    assert(!/^\s/.test(line), `${label}: frontmatter line ${lineIndex + 2} must not be indented`);
    const colonIndex = line.indexOf(':');
    assert(colonIndex > 0, `${label}: frontmatter line ${lineIndex + 2} must be key: value`);
    const key = line.slice(0, colonIndex).trim();
    const value = unquote(line.slice(colonIndex + 1).trim());
    assert(FRONTMATTER_FIELDS.has(key), `${label}: unsupported frontmatter field ${key}`);
    assert(!fields.has(key), `${label}: duplicate frontmatter field ${key}`);
    assert(value.length > 0, `${label}: frontmatter field ${key} must not be empty`);
    fields.set(key, value);
  }

  for (const requiredField of ['name', 'description', 'allowed-tools', 'compatibility']) {
    assert(fields.has(requiredField), `${label}: missing frontmatter field ${requiredField}`);
  }
  return { fields, body, normalized };
}

function parseToolList(value, label) {
  assert(!value.includes(','), `${label}: allowed-tools must be a space-separated string`);
  const tools = value.split(/\s+/).map((tool) => tool.trim()).filter(Boolean);
  assert(tools.length > 0, `${label}: allowed-tools must not be empty`);
  assert(new Set(tools).size === tools.length, `${label}: allowed-tools contains duplicates`);
  for (const tool of tools) {
    assert(SUPPORTED_TOOLS.has(tool), `${label}: unsupported tool ${tool}`);
  }
  return tools;
}

function assertSections(body, label) {
  let previousIndex = -1;
  for (const section of REQUIRED_SECTIONS) {
    const sectionIndex = body.indexOf(section);
    assert(sectionIndex !== -1, `${label}: missing section ${section}`);
    assert(sectionIndex > previousIndex, `${label}: section ${section} is out of order`);
    previousIndex = sectionIndex;
  }
}

function assertNoSecrets(markdown, label) {
  for (const pattern of SECRET_PATTERNS) {
    assert(!pattern.test(markdown), `${label}: possible secret material detected`);
  }
}

export function validateSkillMarkdown({ markdown, department, common, label = department.path }) {
  const { fields, body, normalized } = parseFrontmatter(markdown, label);
  assert(normalized.length <= 10 * 1024 * 1024, `${label}: skill exceeds 10 MB limit`);
  assert(fields.get('name') === department.skillName, `${label}: name must equal ${department.skillName}`);
  assert(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fields.get('name')),
    `${label}: name must be lower-case kebab-case`,
  );
  assert(fields.get('name').length <= 64, `${label}: name exceeds 64 characters`);
  assert(fields.get('description') === department.description, `${label}: description differs from registry`);
  assert(fields.get('description').length <= 1024, `${label}: description exceeds 1024 characters`);
  assert(
    fields.get('compatibility').includes('AgentArts') && fields.get('compatibility').includes('AgentTeam-V7'),
    `${label}: compatibility must identify AgentArts and AgentTeam-V7`,
  );
  const tools = parseToolList(fields.get('allowed-tools'), label);
  assert(
    JSON.stringify(tools) === JSON.stringify(department.allowedTools),
    `${label}: allowed-tools differs from registry`,
  );

  assertSections(body, label);
  for (const input of common.inputs) {
    assert(body.includes(`\`${input}\``), `${label}: missing input contract ${input}`);
  }
  for (const output of Object.values(common.outputs).flat()) {
    assert(body.includes(`\`${output}\``) || body.includes(`"${output}"`), `${label}: missing output contract ${output}`);
  }
  for (const gateToken of common.gateTokens) {
    assert(body.includes(gateToken), `${label}: missing gate token ${gateToken}`);
  }
  for (const stampType of common.stampTypes) {
    assert(body.includes(stampType), `${label}: missing stamp type ${stampType}`);
  }
  for (const field of common.gateReceipt.requiredFields) {
    assert(body.includes(field), `${label}: missing GateReceipt field ${field}`);
  }
  for (const binding of common.stampBaseFields) {
    assert(body.includes(binding), `${label}: missing stamp base field ${binding}`);
  }
  for (const binding of Object.values(common.stampBindings).flat()) {
    assert(body.includes(binding), `${label}: missing stamp binding ${binding}`);
  }
  for (const field of common.boundedStageFields) {
    assert(body.includes(field), `${label}: missing bounded stage field ${field}`);
  }
  for (const token of REQUIRED_BODY_TOKENS) {
    assert(body.includes(token), `${label}: missing contract token ${token}`);
  }
  for (const token of common.tokenEconomy.requiredBodyTokens) {
    assert(body.includes(token), `${label}: missing token-economy rule ${token}`);
  }
  for (const receiptSlot of Object.values(common.gateReceiptSlots).flat()) {
    assert(body.includes(receiptSlot), `${label}: missing GateReceipt slot ${receiptSlot}`);
  }
  assert(
    body.includes(department.reviewScopes.departmentArtifact),
    `${label}: missing department artifact review scope`,
  );
  for (const teamId of department.teamIds) {
    assert(body.includes(teamId), `${label}: missing team identity ${teamId}`);
  }
  assert(!/https?:\/\//i.test(body), `${label}: external URLs are not allowed in the skill contract`);
  assertNoSecrets(markdown, label);
  return { fields, body, normalized, tools };
}

function assertExactArray(actual, expected, message) {
  assert(Array.isArray(actual), `${message} must be an array`);
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message} must equal ${expected.join(', ')}`);
}

function validateRegistryShape(registry) {
  assert(registry && typeof registry === 'object', 'registry must be an object');
  assert(
    registry.schemaVersion === 'agentarts-v7-department-skill-registry/v1',
    'registry schemaVersion is invalid',
  );
  assert(
    registry.status === 'local-built/platform-unverified',
    'registry status must remain local-built/platform-unverified',
  );
  assert(
    /upload.*not verified/i.test(registry.truthBoundary),
    'registry truthBoundary must state that upload verification is absent',
  );
  assert(registry.sourceRefs && typeof registry.sourceRefs === 'object', 'registry sourceRefs are required');
  const common = registry.common;
  assert(common && typeof common === 'object', 'registry common contract is required');
  assertExactArray(common.phaseOrder, EXPECTED_PHASES, 'common.phaseOrder');
  assertExactArray(common.gateTokens, EXPECTED_GATE_TOKENS, 'common.gateTokens');
  assertExactArray(common.stampTypes, EXPECTED_STAMP_TYPES, 'common.stampTypes');
  assertExactArray(common.truthValues, EXPECTED_TRUTH_VALUES, 'common.truthValues');
  assertExactArray(common.executionStatuses, EXPECTED_EXECUTION_STATUSES, 'common.executionStatuses');
  assertExactArray(common.evidenceValues, EXPECTED_EVIDENCE_VALUES, 'common.evidenceValues');
  assert(common.tokenEconomy && typeof common.tokenEconomy === 'object', 'common.tokenEconomy is required');
  assert(
    common.tokenEconomy.source.includes('Ponytail')
      && common.tokenEconomy.mode === 'full-compact'
      && common.tokenEconomy.reportedBenchmark.includes('22%')
      && common.tokenEconomy.reportedBenchmark.includes('not independently measured')
      && common.tokenEconomy.cavemanMode === 'caveman_default=full'
      && common.tokenEconomy.cavemanReportedClaim.includes('75%')
      && common.tokenEconomy.cavemanReportedClaim.includes('not independently measured'),
    'common.tokenEconomy benchmark boundary is incomplete',
  );
  assertExactArray(common.tokenEconomy.requiredBodyTokens, [
    'Ponytail',
    'YAGNI',
    '复用已有',
    '最小正确产物',
    '删除优先于新增',
    '禁止复述输入',
    '安全、验收、审查分离和真值边界不得省略',
    'Caveman',
    'caveman_default=full',
    '禁止寒暄、空话、重复和过度解释',
    '技术术语与数值精确',
    'JSON 键、错误消息、结构化发现和安全告警不得压缩',
    '安全、鉴权、验收或歧义场景切到 lite',
  ], 'common.tokenEconomy.requiredBodyTokens');
  for (const input of [
    'workflow_id',
    'task_id',
    'task_scope',
    'stageId',
    'stageOrder',
    'stageKind',
    'stageAttempt',
    'stageRetryBudget',
    'predecessorStageToken',
    'nextStageToken',
    'inputHashes',
    'attempt',
    'integrationAttempt',
    'retry_budget',
    'integrationRetryBudget',
    'acceptance_criteria',
    'commander_task_packet',
    'upstream_contracts',
    'evidence_refs',
    'project_state_token',
  ]) {
    assert(common.inputs.includes(input), `common.inputs is missing ${input}`);
  }
  for (const phase of EXPECTED_PHASES) {
    assert(Array.isArray(common.outputs[phase]), `common.outputs.${phase} must be an array`);
  }
  assert(common.userChannel === 'commander_only', 'common.userChannel must be commander_only');
  assert(
    common.reviewerSeparation === 'producer_and_reviewer_must_differ',
    'common.reviewerSeparation must forbid self-review',
  );
  assert(
    common.retryOwner === 'original_responsible_agent',
    'common.retryOwner must return to the original responsible agent',
  );
  assert(common.gateReceipt && typeof common.gateReceipt === 'object', 'common.gateReceipt is required');
  assert(
    JSON.stringify(common.gateReceipt.transitionValues) === JSON.stringify([
      'approve_plan',
      'approve_artifact',
      'complete',
      'apply_review',
      'adjudicate',
      'validate_final',
    ]),
    'common.gateReceipt.transitionValues are incomplete',
  );
  for (const field of [
    'receiptId',
    'issuerKeyId',
    'signature',
    'workflowId',
    'taskId',
    'taskScope',
    'subjectType',
    'transition',
    'fromState',
    'toState',
    'attempt',
    'reviewId',
    'reviewHash',
    'stampId',
    'actorAgentId',
    'issuedAt',
  ]) {
    assert(common.gateReceipt.requiredFields.includes(field), `common.gateReceipt is missing ${field}`);
  }
  assert(
    common.gateReceipt.matchingRules.some((rule) => rule.includes('reviewHash'))
      && common.gateReceipt.matchingRules.some((rule) => rule.includes('stampId'))
      && common.gateReceipt.matchingRules.some((rule) => rule.includes('actorAgentId')),
    'common.gateReceipt matching rules are incomplete',
  );
  assert(
    common.gateReceipt.requiredIntegrationField === 'integrationAttempt',
    'common.gateReceipt.requiredIntegrationField must be integrationAttempt',
  );
  assert(
    common.gateReceipt.subjectTypeValue === 'task',
    'common.gateReceipt.subjectTypeValue must be task',
  );
  assert(Array.isArray(common.stampBaseFields), 'common.stampBaseFields is required');
  for (const field of [
    'stampId',
    'reviewId',
    'workflowId',
    'taskId',
    'taskScope',
    'decision',
    'reviewScope',
    'targetId',
    'targetHash',
    'criteriaHash',
    'reviewerAgentId',
    'producerAgentIds',
    'attempt',
    'criteriaPassed',
    'status',
    'issuedAt',
    'revokedAt',
    'invalidatedReason',
    'issuerKeyId',
    'signature',
  ]) {
    assert(common.stampBaseFields.includes(field), `common.stampBaseFields is missing ${field}`);
  }
  assert(common.stampBindings && typeof common.stampBindings === 'object', 'common.stampBindings are required');
  for (const stampType of EXPECTED_STAMP_TYPES) {
    const key = stampType.replace('Stamp', '').toLowerCase();
    assert(Array.isArray(common.stampBindings[key]), `common.stampBindings.${key} is required`);
  }
  assert(
    common.stampBindings.artifact.includes('recordHash')
      && common.stampBaseFields.includes('targetHash')
      && common.stampBindings.integration.includes('sourceHashes')
      && common.stampBindings.integration.includes('inputStampIds'),
    'common.stampBindings are incomplete',
  );
  assert(
    Array.isArray(common.boundedStageFields)
      && ['stageId', 'stageOrder', 'predecessorStageToken', 'nextStageToken'].every((field) =>
        common.boundedStageFields.includes(field)),
    'common.boundedStageFields are incomplete',
  );
  assert(
    common.integrationGate
      && common.integrationGate.operatorField === 'integrationOperatorId'
      && common.integrationGate.attemptField === 'integrationAttempt'
      && common.integrationGate.budgetField === 'integrationRetryBudget'
      && common.integrationGate.selfIntegrationForbidden === true,
    'common.integrationGate is incomplete',
  );
  assert(common.gateReceiptSlots && typeof common.gateReceiptSlots === 'object', 'common.gateReceiptSlots are required');
  assert(
    JSON.stringify(common.gateReceiptSlots) === JSON.stringify({
      plan: ['planGateReceipt'],
      execute: ['departmentArtifactGateReceipt', 'teamArtifactGateReceipts'],
      integrate: ['integrationPlanGateReceipt', 'integrationArtifactGateReceipt'],
    }),
    'common.gateReceiptSlots are incomplete',
  );
  assert(Array.isArray(registry.departments), 'registry departments must be an array');
  assert(
    JSON.stringify(registry.departments.map((department) => department.id)) === JSON.stringify(EXPECTED_DEPARTMENTS),
    'registry must define the four departments in canonical order',
  );
}

function validateDepartmentEntry(department, skillNames, skillPaths) {
  assert(/^[a-z0-9]+$/.test(department.id), `department id is invalid: ${department.id}`);
  assert(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(department.skillName),
    `department skillName is invalid: ${department.skillName}`,
  );
  assert(!skillNames.has(department.skillName), `duplicate skillName: ${department.skillName}`);
  assert(!skillPaths.has(department.path), `duplicate skill path: ${department.path}`);
  skillNames.add(department.skillName);
  skillPaths.add(department.path);
  assert(Array.isArray(department.teamIds) && department.teamIds.length === 3, `${department.id} must own three teams`);
  assert(new Set(department.teamIds).size === 3, `${department.id} teamIds must be unique`);
  assert(department.teamIds.every((teamId) => teamId.startsWith(`${department.id}.`)), `${department.id} teamIds must belong to the department`);
  assert(Array.isArray(department.responsibilities) && department.responsibilities.length === 3, `${department.id} must define three responsibilities`);
  assert(Array.isArray(department.acceptanceFocus) && department.acceptanceFocus.length === 3, `${department.id} must define three acceptance focuses`);
  assert(Array.isArray(department.allowedTools) && department.allowedTools.length > 0, `${department.id} must declare allowed tools`);
  assert(new Set(department.allowedTools).size === department.allowedTools.length, `${department.id} allowedTools must be unique`);
  assert(department.allowedTools.includes('read_file'), `${department.id} must allow read_file`);
  assert(!department.allowedTools.includes('bash'), `${department.id} must not pre-authorize bash`);
  for (const tool of department.allowedTools) {
    assert(SUPPORTED_TOOLS.has(tool), `${department.id} uses unsupported tool ${tool}`);
  }
  assert(Array.isArray(department.defaultWriteScopes) && department.defaultWriteScopes.length > 0, `${department.id} must declare write scopes`);
  assert(department.reviewScopes && typeof department.reviewScopes === 'object', `${department.id} reviewScopes are required`);
  assertExactArray(Object.keys(department.reviewScopes), EXPECTED_REVIEW_SCOPES, `${department.id}.reviewScopes`);
  for (const scope of Object.values(department.reviewScopes)) {
    assert(typeof scope === 'string' && scope.length > 0, `${department.id} review scope must not be empty`);
  }
  assert(department.status === 'local-built', `${department.id} status must remain local-built`);
  assert(department.platformState === 'not_uploaded', `${department.id} platformState must remain not_uploaded`);
  assert(department.runtimeState === 'not_invoked', `${department.id} runtimeState must remain not_invoked`);
  const pathSegments = department.path.replaceAll('\\', '/').split('/');
  assert(pathSegments.at(-2) === department.skillName, `${department.id} path must contain the skillName directory`);
  assert(pathSegments.at(-1) === 'SKILL.md', `${department.id} path must end with SKILL.md`);
}

function assertInsideRoot(root, path, label) {
  const fullPath = resolve(root, path);
  const relativePath = relative(root, fullPath);
  assert(relativePath && !relativePath.startsWith('..') && !isAbsolute(relativePath), `${label} escapes the repository root`);
  return fullPath;
}

export async function validateDepartmentSkills({ root = process.cwd() } = {}) {
  const repositoryRoot = resolve(root);
  const registryFullPath = assertInsideRoot(repositoryRoot, REGISTRY_PATH, 'registry path');
  let registry;
  try {
    registry = JSON.parse(await readFile(registryFullPath, 'utf8'));
  } catch (error) {
    throw new Error(`unable to read department skill registry: ${error.message}`);
  }
  validateRegistryShape(registry);

  for (const sourcePath of Object.values(registry.sourceRefs)) {
    const sourceFullPath = assertInsideRoot(repositoryRoot, sourcePath, `source reference ${sourcePath}`);
    const sourceStat = await stat(sourceFullPath);
    assert(sourceStat.isFile(), `source reference must be a file: ${sourcePath}`);
  }

  const manifestFullPath = assertInsideRoot(
    repositoryRoot,
    registry.sourceRefs.teamManifest,
    'team manifest path',
  );
  const teamManifest = JSON.parse(await readFile(manifestFullPath, 'utf8'));
  assert(Array.isArray(teamManifest.teams) && teamManifest.teams.length === 12, 'team manifest must contain twelve teams');
  assert(
    typeof teamManifest.truthBoundary === 'string' && teamManifest.truthBoundary.includes('platform-verified'),
    'team manifest truth boundary is missing',
  );

  const manifestTeams = new Map(teamManifest.teams.map((team) => [team.id, team]));
  const registryTeams = new Set();
  const skillNames = new Set();
  const skillPaths = new Set();
  const skills = [];

  for (const department of registry.departments) {
    validateDepartmentEntry(department, skillNames, skillPaths);
    for (const teamId of department.teamIds) {
      const team = manifestTeams.get(teamId);
      assert(team, `team manifest is missing ${teamId}`);
      assert(team.department === department.id, `${teamId} belongs to ${team.department}, not ${department.id}`);
      registryTeams.add(teamId);
    }

    const skillFullPath = assertInsideRoot(repositoryRoot, department.path, `${department.id} skill path`);
    const source = await readFile(skillFullPath, 'utf8');
    const validated = validateSkillMarkdown({
      markdown: source,
      department,
      common: registry.common,
      label: department.path,
    });
    skills.push({
      department: department.id,
      displayName: department.displayName,
      skillName: department.skillName,
      path: department.path,
      sha256: `sha256:${sha256(validated.normalized)}`,
      bytes: Buffer.byteLength(validated.normalized, 'utf8'),
      source: validated.normalized,
    });
  }

  assert(registryTeams.size === 12, 'department skills must cover all twelve canonical teams');
  for (const teamId of manifestTeams.keys()) {
    assert(registryTeams.has(teamId), `team manifest team is not covered by a department skill: ${teamId}`);
  }

  return {
    status: 'passed',
    registry,
    registryPath: REGISTRY_PATH,
    skills,
  };
}

async function main() {
  const argumentsList = process.argv.slice(2);
  const rootIndex = argumentsList.indexOf('--root');
  const root = rootIndex >= 0 && argumentsList[rootIndex + 1] ? argumentsList[rootIndex + 1] : process.cwd();
  const result = await validateDepartmentSkills({ root });
  console.log(
    JSON.stringify(
      {
        status: result.status,
        truthBoundary: 'local-only; no AgentArts upload, binding or invocation is verified',
        departments: result.skills.map((skill) => ({
          department: skill.department,
          displayName: skill.displayName,
          skillName: skill.skillName,
          sha256: skill.sha256,
          bytes: skill.bytes,
        })),
      },
      null,
      2,
    ),
  );
}

const invokedDirectly =
  process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`department skill validation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
