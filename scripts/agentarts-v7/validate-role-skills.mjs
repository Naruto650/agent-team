import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ROLE_REGISTRY_PATH = 'skills/agentarts-v7/roles/registry.json';

const EXPECTED_ROLES = ['commander', 'review', 'integration'];
const EXPECTED_SECTIONS = {
  commander: [
    '## 适用场景',
    '## 输入契约',
    '## 输出契约',
    '## 角色规则',
    '## 可用工具',
    '## 禁止边界',
    '## 双审与印章',
    '## 失败与裁决',
    '## 证据与真值',
  ],
  review: [
    '## 适用场景',
    '## 输入契约',
    '## 输出契约',
    '## 审查规则',
    '## 可用工具',
    '## 禁止边界',
    '## 双审与印章',
    '## 失败与返工',
    '## 证据与真值',
  ],
  integration: [
    '## 适用场景',
    '## 输入契约',
    '## 输出契约',
    '## 整合规则',
    '## 可用工具',
    '## 禁止边界',
    '## 印章与复审',
    '## 失败与返工',
    '## 证据与真值',
  ],
};
const SUPPORTED_TOOLS = new Set([
  'read_file',
  'glob',
  'grep',
  'write_file',
  'edit_file',
]);
const FRONTMATTER_FIELDS = new Set([
  'name',
  'description',
  'license',
  'allowed-tools',
  'compatibility',
]);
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
    && ((value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'")))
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
  for (const field of ['name', 'description', 'allowed-tools', 'compatibility']) {
    assert(fields.has(field), `${label}: missing frontmatter field ${field}`);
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
  assert(tools.includes('read_file'), `${label}: role must allow read_file`);
  assert(!tools.includes('bash'), `${label}: role must not pre-authorize bash`);
  return tools;
}

function assertSections(body, sections, label) {
  let previousIndex = -1;
  for (const section of sections) {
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

export function validateRoleSkillMarkdown({ markdown, role, common, label = role.path }) {
  const { fields, body, normalized } = parseFrontmatter(markdown, label);
  assert(normalized.length <= 10 * 1024 * 1024, `${label}: skill exceeds 10 MB limit`);
  assert(fields.get('name') === role.skillName, `${label}: name must equal ${role.skillName}`);
  assert(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fields.get('name')),
    `${label}: name must be lower-case kebab-case`,
  );
  assert(fields.get('name').length <= 64, `${label}: name exceeds 64 characters`);
  assert(fields.get('description') === role.description, `${label}: description differs from registry`);
  assert(fields.get('description').length <= 1024, `${label}: description exceeds 1024 characters`);
  assert(
    fields.get('compatibility').includes('AgentArts')
      && fields.get('compatibility').includes('AgentTeam-V7'),
    `${label}: compatibility must identify AgentArts and AgentTeam-V7`,
  );
  const tools = parseToolList(fields.get('allowed-tools'), label);
  assert(
    JSON.stringify(tools) === JSON.stringify(role.allowedTools),
    `${label}: allowed-tools differs from registry`,
  );
  assertSections(body, EXPECTED_SECTIONS[role.id], label);

  for (const token of common.requiredBodyTokens) {
    assert(body.includes(token), `${label}: missing common contract token ${token}`);
  }
  for (const token of common.tokenEconomy.requiredBodyTokens) {
    assert(body.includes(token), `${label}: missing token-economy rule ${token}`);
  }
  for (const token of common.gateTokens) {
    assert(body.includes(token), `${label}: missing gate token ${token}`);
  }
  for (const token of common.stampTypes) {
    assert(body.includes(token), `${label}: missing stamp type ${token}`);
  }
  for (const token of role.requiredTokens) {
    assert(body.includes(token), `${label}: missing role contract token ${token}`);
  }
  assert(!/https?:\/\//i.test(body), `${label}: external URLs are not allowed in the skill contract`);
  assertNoSecrets(markdown, label);
  return { fields, body, normalized, tools };
}

function assertExactArray(actual, expected, message) {
  assert(Array.isArray(actual), `${message} must be an array`);
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${message} must equal ${expected.join(', ')}`,
  );
}

function validateRegistryShape(registry) {
  assert(registry && typeof registry === 'object', 'role registry must be an object');
  assert(
    registry.schemaVersion === 'agentarts-v7-role-skill-registry/v1',
    'role registry schemaVersion is invalid',
  );
  assert(
    registry.status === 'local-built/platform-unverified',
    'role registry status must remain local-built/platform-unverified',
  );
  assert(
    /upload.*not verified/i.test(registry.truthBoundary),
    'role registry truthBoundary must state that upload verification is absent',
  );
  assert(registry.sourceRefs && typeof registry.sourceRefs === 'object', 'role registry sourceRefs are required');
  assert(registry.common && typeof registry.common === 'object', 'role registry common contract is required');
  assertExactArray(registry.common.gateTokens, [
    '__GATE_PASS__',
    '__GATE_RETRY__',
    '__GATE_BLOCKED__',
    '__GATE_INVALID__',
  ], 'role common.gateTokens');
  assertExactArray(
    registry.common.stampTypes,
    ['PlanStamp', 'ArtifactStamp', 'IntegrationStamp'],
    'role common.stampTypes',
  );
  assertExactArray(registry.common.truthValues, ['met', 'not_met', 'not_checked'], 'role common.truthValues');
  assertExactArray(
    registry.common.executionStatuses,
    ['not_run', 'completed', 'failed'],
    'role common.executionStatuses',
  );
  assert(
    registry.common.tokenEconomy && typeof registry.common.tokenEconomy === 'object',
    'role common.tokenEconomy is required',
  );
  assert(
    registry.common.tokenEconomy.source.includes('Ponytail')
      && registry.common.tokenEconomy.mode === 'full-compact'
      && registry.common.tokenEconomy.reportedBenchmark.includes('22%')
      && registry.common.tokenEconomy.reportedBenchmark.includes('not independently measured')
      && registry.common.tokenEconomy.cavemanMode === 'caveman_default=full'
      && registry.common.tokenEconomy.cavemanReportedClaim.includes('75%')
      && registry.common.tokenEconomy.cavemanReportedClaim.includes('not independently measured'),
    'role common.tokenEconomy benchmark boundary is incomplete',
  );
  assertExactArray(registry.common.tokenEconomy.requiredBodyTokens, [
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
  ], 'role common.tokenEconomy.requiredBodyTokens');
  assert(
    registry.common.reviewerSeparation === 'producer_and_reviewer_must_differ',
    'reviewer separation must forbid self-review',
  );
  assert(
    registry.common.integrationSeparation === 'integration_operator_cannot_review_or_approve_own_merge',
    'integration separation must forbid self-approval',
  );
  assert(
    registry.common.commanderChannel === 'commander_only',
    'commander channel must be commander_only',
  );
  assert(Array.isArray(registry.roles), 'role registry roles must be an array');
  assertExactArray(registry.roles.map((role) => role.id), EXPECTED_ROLES, 'role registry canonical roles');
}

function validateRoleEntry(role, skillNames, skillPaths) {
  assert(EXPECTED_ROLES.includes(role.id), `role id is invalid: ${role.id}`);
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(role.skillName), `role skillName is invalid: ${role.skillName}`);
  assert(!skillNames.has(role.skillName), `duplicate role skillName: ${role.skillName}`);
  assert(!skillPaths.has(role.path), `duplicate role skill path: ${role.path}`);
  skillNames.add(role.skillName);
  skillPaths.add(role.path);
  assert(Array.isArray(role.responsibilities) && role.responsibilities.length >= 3, `${role.id} must define at least three responsibilities`);
  assert(Array.isArray(role.allowedTools) && role.allowedTools.length > 0, `${role.id} must declare allowed tools`);
  assert(new Set(role.allowedTools).size === role.allowedTools.length, `${role.id} allowedTools must be unique`);
  assert(role.allowedTools.includes('read_file'), `${role.id} must allow read_file`);
  assert(!role.allowedTools.includes('bash'), `${role.id} must not pre-authorize bash`);
  for (const tool of role.allowedTools) {
    assert(SUPPORTED_TOOLS.has(tool), `${role.id} uses unsupported tool ${tool}`);
  }
  assert(Array.isArray(role.defaultWriteScopes) && role.defaultWriteScopes.length > 0, `${role.id} must declare write scopes`);
  assert(role.reviewScopes && typeof role.reviewScopes === 'object', `${role.id} reviewScopes are required`);
  assert(Array.isArray(role.requiredTokens) && role.requiredTokens.length > 0, `${role.id} requiredTokens are required`);
  assert(role.status === 'local-built', `${role.id} status must remain local-built`);
  assert(role.platformState === 'not_uploaded', `${role.id} platformState must remain not_uploaded`);
  assert(role.runtimeState === 'not_invoked', `${role.id} runtimeState must remain not_invoked`);
  const pathSegments = role.path.replaceAll('\\', '/').split('/');
  assert(pathSegments.at(-2) === role.skillName, `${role.id} path must contain the skillName directory`);
  assert(pathSegments.at(-1) === 'SKILL.md', `${role.id} path must end with SKILL.md`);
}

function assertInsideRoot(root, path, label) {
  const fullPath = resolve(root, path);
  const relativePath = relative(root, fullPath);
  assert(relativePath && !relativePath.startsWith('..') && !isAbsolute(relativePath), `${label} escapes the repository root`);
  return fullPath;
}

export async function validateRoleSkills({ root = process.cwd() } = {}) {
  const repositoryRoot = resolve(root);
  const registryFullPath = assertInsideRoot(repositoryRoot, ROLE_REGISTRY_PATH, 'role registry path');
  let registry;
  try {
    registry = JSON.parse(await readFile(registryFullPath, 'utf8'));
  } catch (error) {
    throw new Error(`unable to read role skill registry: ${error.message}`);
  }
  validateRegistryShape(registry);

  for (const sourcePath of Object.values(registry.sourceRefs)) {
    const sourceFullPath = assertInsideRoot(repositoryRoot, sourcePath, `source reference ${sourcePath}`);
    const sourceStat = await stat(sourceFullPath);
    assert(sourceStat.isFile(), `source reference must be a file: ${sourcePath}`);
  }

  const skillNames = new Set();
  const skillPaths = new Set();
  const skills = [];
  for (const role of registry.roles) {
    validateRoleEntry(role, skillNames, skillPaths);
    const skillFullPath = assertInsideRoot(repositoryRoot, role.path, `${role.id} skill path`);
    const source = await readFile(skillFullPath, 'utf8');
    const validated = validateRoleSkillMarkdown({
      markdown: source,
      role,
      common: registry.common,
      label: role.path,
    });
    skills.push({
      role: role.id,
      displayName: role.displayName,
      skillName: role.skillName,
      path: role.path,
      sha256: `sha256:${sha256(validated.normalized)}`,
      bytes: Buffer.byteLength(validated.normalized, 'utf8'),
      source: validated.normalized,
    });
  }

  return {
    status: 'passed',
    registry,
    registryPath: ROLE_REGISTRY_PATH,
    skills,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const rootIndex = args.indexOf('--root');
  const root = rootIndex >= 0 && args[rootIndex + 1] ? args[rootIndex + 1] : process.cwd();
  const result = await validateRoleSkills({ root });
  console.log(
    JSON.stringify(
      {
        status: result.status,
        truthBoundary: 'local-only; no AgentArts upload, binding or invocation is verified',
        roles: result.skills.map((skill) => ({
          role: skill.role,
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
    console.error(`role skill validation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
