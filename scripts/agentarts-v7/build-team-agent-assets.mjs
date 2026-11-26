import { createHash, randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve('docs/competition/evidence/agentarts-agentstudio');
const TEMPLATE = resolve(ROOT, 'agent_AgentTeam-V7-Team-Visual-Design.jsonl');
const TEAM_DIR = resolve(ROOT, 'teams');
const MANIFEST = resolve(ROOT, 'team-agent-manifest.json');

const catalog = [
  {
    id: 'beautification.ui',
    displayName: 'UI队',
    department: 'beautification',
    departmentName: '美化部',
    assetName: 'AgentTeam-V7-Team-UI',
    responsibilities: ['页面视觉层级、栅格、色彩、字体和组件规范', '设计系统 token 与组件状态矩阵', '视觉可访问性和响应式一致性检查'],
    existingPlatformAgentId: null,
  },
  {
    id: 'beautification.ux',
    displayName: 'UX队',
    department: 'beautification',
    departmentName: '美化部',
    assetName: 'AgentTeam-V7-Team-UX',
    responsibilities: ['信息架构、用户流程和交互原型', '响应式、无障碍和文案结构', '可用性风险与设计验收证据'],
    existingPlatformAgentId: null,
  },
  {
    id: 'beautification.visual',
    displayName: '视觉队',
    department: 'beautification',
    departmentName: '美化部',
    assetName: 'AgentTeam-V7-Team-Visual-Design',
    responsibilities: ['品牌表达、图标、插画和动效方向', '组件视觉一致性与设计交付说明', '可供开发消费的视觉 token/contract'],
    existingPlatformAgentId: 'faba560a-2ca1-46bf-9668-25121f8fc02a',
  },
  {
    id: 'development.frontend',
    displayName: '前端队',
    department: 'development',
    departmentName: '开发部',
    assetName: 'AgentTeam-V7-Team-Frontend',
    responsibilities: ['页面结构、组件、路由、状态和交互实现', '接口对接、错误态与加载态', '前端构建与可验证交付证据'],
    existingPlatformAgentId: null,
  },
  {
    id: 'development.backend',
    displayName: '后端队',
    department: 'development',
    departmentName: '开发部',
    assetName: 'AgentTeam-V7-Team-Backend',
    responsibilities: ['API、业务逻辑、鉴权、权限和输入校验', '异步任务、日志和错误契约', '后端运行与接口验收证据'],
    existingPlatformAgentId: null,
  },
  {
    id: 'development.database',
    displayName: '数据库队',
    department: 'development',
    departmentName: '开发部',
    assetName: 'AgentTeam-V7-Team-Database',
    responsibilities: ['表结构、关系、索引、数据迁移和数据约束', '事务边界、一致性和回滚方案', '数据模型契约与迁移验证证据'],
    existingPlatformAgentId: null,
  },
  {
    id: 'quality.test',
    displayName: '测试队',
    department: 'quality',
    departmentName: '质量部',
    assetName: 'AgentTeam-V7-Team-Test',
    responsibilities: ['功能、边界、兼容性、接口和 E2E 测试设计', '自动化脚本与测试数据', '真实执行状态、覆盖范围和阻断项'],
    existingPlatformAgentId: null,
  },
  {
    id: 'quality.optimization',
    displayName: '优化队',
    department: 'quality',
    departmentName: '质量部',
    assetName: 'AgentTeam-V7-Team-Optimization',
    responsibilities: ['前端加载、包体积和后端查询优化', '缓存、并发与性能指标', '优化前后量化对比和回归风险'],
    existingPlatformAgentId: null,
  },
  {
    id: 'quality.security',
    displayName: '安全队',
    department: 'quality',
    departmentName: '质量部',
    assetName: 'AgentTeam-V7-Team-Security',
    responsibilities: ['输入安全、鉴权、加密和限流检查', '防注入、依赖漏洞与敏感信息审查', '安全发现、利用条件和修复证据'],
    existingPlatformAgentId: null,
  },
  {
    id: 'maintenance.deployment',
    displayName: '部署队',
    department: 'maintenance',
    departmentName: '维护部',
    assetName: 'AgentTeam-V7-Team-Deployment',
    responsibilities: ['构建、环境、域名、HTTPS、CDN 和发布', '备份、回滚和发布前检查', '部署清单、健康检查与发布记录'],
    existingPlatformAgentId: null,
  },
  {
    id: 'maintenance.operations',
    displayName: '运维队',
    department: 'maintenance',
    departmentName: '维护部',
    assetName: 'AgentTeam-V7-Team-Operations',
    responsibilities: ['日志、监控、告警和可用性', '故障响应、恢复流程与运行手册', '运行指标、事件记录和残余风险'],
    existingPlatformAgentId: null,
  },
  {
    id: 'maintenance.iteration',
    displayName: '迭代队',
    department: 'maintenance',
    departmentName: '维护部',
    assetName: 'AgentTeam-V7-Team-Iteration',
    responsibilities: ['用户反馈、缺陷分类和版本节奏', '后续迭代计划与优先级', '变更影响、兼容性和回滚安排'],
    existingPlatformAgentId: null,
  },
];

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function promptFor(team) {
  return [
    `你是 ${team.assetName}，${team.departmentName}${team.displayName}，独立 Agent 身份 ${team.id}。`,
    '你只接受所属部门、总指挥或审查返工派发的任务，不直接面向最终用户；需要用户决策时只能向上级提交 escalation，不得自行联系用户。',
    '同级队可经 Peer Hub 交换契约、接口、设计和风险，但同级之间不能批准、签发印章或改变范围。',
    '你必须遵循两阶段执行：phase=plan 时只提交 ConstructionPlan；收到有效 PlanStamp 后，phase=execute 才能施工并提交 ConstructionRecord 与 Artifact。',
    `方案由 review.team.${team.id}.plan 的独立审查实例审查；成品由 review.team.${team.id}.artifact 的独立审查实例审查。不得自审、伪造 PASS 或伪造印章。`,
    '审查失败时按 rework_owner 回到本队责任点修复，attempt 必须递增；返工预算由总指挥控制，超限只能上报 blocked。',
    '所有结论必须区分 met / not_met / not_checked。未真实执行的测试必须记为 execution_status=not_run；没有证据的内容必须标记 not_provided。',
    '输出合法 JSON，至少包含 agent_id, team_id, department, phase, attempt, plan_stamp_id, plan, construction_record, artifact, acceptance, evidence, risks, peer_requests, escalations, review_requests, execution_status。',
    `本队职责：${team.responsibilities.join('；')}。`,
  ].join('\n');
}

async function generateTeam(team, templateLines) {
  if (team.existingPlatformAgentId) {
    const [agent, provider, model] = structuredClone(templateLines);
    agent.dsl.name = team.assetName;
    agent.dsl.description = `${team.departmentName}${team.displayName}：${team.responsibilities.join('；')}。`;
    agent.dsl.instructions = promptFor(team);
    agent.dsl.update_time = Date.now();
    agent.resource_name = team.assetName;
    agent.metadata.name = team.assetName;
    agent.metadata.description = agent.dsl.description;
    model.parents = [agent.dsl.agent_id];
    const file = `agent_${team.assetName}.jsonl`;
    await writeFile(resolve(TEAM_DIR, file), [agent, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
    return { ...team, resourceId: agent.dsl.agent_id, file, importState: 'existing', promptHash: `sha256:${sha256(agent.dsl.instructions)}` };
  }

  const [agent, provider, model] = structuredClone(templateLines);
  const resourceId = randomUUID();
  const description = `${team.departmentName}${team.displayName}：${team.responsibilities.join('；')}。`;
  agent.resource_id = resourceId;
  agent.resource_name = team.assetName;
  agent.dsl.agent_id = resourceId;
  agent.dsl.name = team.assetName;
  agent.dsl.description = description;
  agent.dsl.instructions = promptFor(team);
  agent.dsl.create_time = Date.now();
  agent.dsl.update_time = Date.now();
  agent.metadata = { ...agent.metadata, id: resourceId, name: team.assetName, description };
  model.parents = [resourceId];
  const file = `agent_${team.assetName}.jsonl`;
  await writeFile(resolve(TEAM_DIR, file), [agent, provider, model].map((line) => JSON.stringify(line)).join('\n') + '\n', 'utf8');
  return { ...team, resourceId, file, importState: 'pending-import', promptHash: `sha256:${sha256(agent.dsl.instructions)}` };
}

async function main() {
  await mkdir(TEAM_DIR, { recursive: true });
  const templateLines = (await readFile(TEMPLATE, 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line));
  if (templateLines.length !== 3) throw new Error(`expected agent/provider/model JSONL, got ${templateLines.length} lines`);
  const teams = [];
  for (const team of catalog) teams.push(await generateTeam(team, templateLines));
  const manifest = {
    schemaVersion: 'agentarts-v7-team-agent-manifest/v1',
    generatedAt: new Date().toISOString(),
    sourceTemplate: 'agent_AgentTeam-V7-Team-Visual-Design.jsonl',
    hierarchy: { levels: ['commander', 'department', 'team'], businessDepartments: ['beautification', 'development', 'quality', 'maintenance'] },
    truthBoundary: 'Importable AgentStudio assets. A team asset is platform-verified only after its platformAgentId and submitted version are recorded.',
    teams,
  };
  await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ manifest: MANIFEST, teams: teams.length }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
