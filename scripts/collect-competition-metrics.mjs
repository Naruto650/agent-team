#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

const DEPARTMENT_IDS = ['beautification', 'development', 'quality', 'maintenance'];
const EXPECTED_TEAMS = 12;
const DEFAULT_BASELINE_MODEL = 'deepseek-v4.1-flash';

function evidenceRoot(root) {
  return join(root, 'docs', 'competition', 'evidence');
}

function runsRoot(root) {
  return join(evidenceRoot(root), 'bounded-stage-execution', 'four-department-stages', 'runs');
}

function relativePath(root, path) {
  return relative(root, path).replaceAll('\\', '/');
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function sha256(path) {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function percent(part, total) {
  if (total === 0) return 0;
  return Math.round((part / total) * 10000) / 100;
}

function isoFromEpoch(ms) {
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function unique(values) {
  return [...new Set(values.filter((value) => value !== null && value !== undefined))];
}

async function collectSources(root, paths) {
  const sources = [];
  for (const path of paths.filter(Boolean)) {
    if (!existsSync(path)) continue;
    sources.push({
      path: relativePath(root, path),
      sha256: await sha256(path),
    });
  }
  return sources;
}

async function findArtifactAcceptance(root) {
  const directory = evidenceRoot(root);
  if (!existsSync(directory)) return null;
  const candidates = (await readdir(directory))
    .filter((name) => name.startsWith('artifact-acceptance') && name.endsWith('.json'))
    .map((name) => join(directory, name));
  const nestedDirectory = join(directory, 'artifact-acceptance');
  if (existsSync(nestedDirectory)) {
    const nested = (await readdir(nestedDirectory))
      .filter((name) => name.endsWith('.json'))
      .map((name) => join(nestedDirectory, name));
    candidates.push(...nested);
  }
  candidates.sort();
  return candidates.length > 0 ? candidates[0] : null;
}

function buildReviewCoverage(departmentReviews, stampCounts, projectAssemblyRun) {
  const departmentPasses = departmentReviews.filter(
    (review) => review.decision === '__GATE_PASS__' && review.criteriaAllPassed,
  ).length;
  const projectReview = projectAssemblyRun.projectIntegrationReview ?? {};
  const projectReviewPassed =
    projectReview.decision === '__GATE_PASS__' && projectReview.criteriaAllPassed === true;
  const projectFinalPassed = projectAssemblyRun.commanderDecision === '__GATE_PASS__';

  return {
    teamPlanReviews: {
      reviewed: stampCounts.planStamps,
      expected: EXPECTED_TEAMS,
      percent: percent(stampCounts.planStamps, EXPECTED_TEAMS),
    },
    teamArtifactReviews: {
      reviewed: stampCounts.artifactStamps,
      expected: EXPECTED_TEAMS,
      percent: percent(stampCounts.artifactStamps, EXPECTED_TEAMS),
    },
    departmentIntegrationReviews: {
      reviewed: departmentPasses,
      expected: DEPARTMENT_IDS.length,
      percent: percent(departmentPasses, DEPARTMENT_IDS.length),
    },
    projectIntegrationReviews: {
      reviewed: projectReviewPassed ? 1 : 0,
      expected: 1,
      percent: projectReviewPassed ? 100 : 0,
    },
    projectFinalValidations: {
      reviewed: projectFinalPassed ? 1 : 0,
      expected: 1,
      percent: projectFinalPassed ? 100 : 0,
    },
  };
}

export async function collectMetrics(options = {}) {
  const root = options.root ? resolve(options.root) : repoRoot;
  const acceptanceTracePath = join(
    evidenceRoot(root),
    'bounded-stage-execution',
    'final-acceptance-trace-2026-12-02.json',
  );
  const acceptanceOutputPath = join(runsRoot(root), 'final-acceptance-output-2026-12-02.json');
  const tracePath = existsSync(acceptanceTracePath)
    ? acceptanceTracePath
    : join(
        evidenceRoot(root),
        'bounded-stage-execution',
        'final-production-trace-2026-12-02.json',
      );
  const finalOutputPath = existsSync(acceptanceOutputPath)
    ? acceptanceOutputPath
    : join(runsRoot(root), 'final-production-output-2026-12-02.json');
  const projectAssemblyRunPath = join(runsRoot(root), 'project-assembly-run.json');
  const tokenEconomyPath = join(evidenceRoot(root), 'agentarts-team-token-economy.json');
  const departmentReviewPaths = DEPARTMENT_IDS.map((id) => join(runsRoot(root), `${id}.json`));
  const departmentRunPaths = DEPARTMENT_IDS.map((id) => join(runsRoot(root), `${id}-run.json`));
  const artifactAcceptancePath = await findArtifactAcceptance(root);
  const singleAgentBaselinePath = join(
    evidenceRoot(root),
    'single-agent-baseline-2026-12-02.json',
  );
  const singleAgentBaselineData = existsSync(singleAgentBaselinePath)
    ? await readJson(singleAgentBaselinePath)
    : null;

  const [trace, finalOutput, projectAssemblyRun, tokenEconomy] = await Promise.all([
    readJson(tracePath),
    readJson(finalOutputPath),
    readJson(projectAssemblyRunPath),
    readJson(tokenEconomyPath),
  ]);
  const departmentReviewsRaw = await Promise.all(departmentReviewPaths.map(readJson));
  const departmentRunsRaw = await Promise.all(departmentRunPaths.map(readJson));

  const departmentReviews = departmentReviewsRaw.map((review, index) => ({
    department: DEPARTMENT_IDS[index],
    stage: review.stage,
    decision: review.decision,
    reviewerId: review.reviewer_id,
    criteriaAllPassed: review.criteria_all_passed === true,
    integrationStampId: review.integration_stamp_id,
    planStamps: Array.isArray(review.input_plan_stamp_ids) ? review.input_plan_stamp_ids : [],
    artifactStamps: Array.isArray(review.input_artifact_stamp_ids)
      ? review.input_artifact_stamp_ids
      : [],
    planStampCount: Array.isArray(review.input_plan_stamp_ids)
      ? review.input_plan_stamp_ids.length
      : 0,
    artifactStampCount: Array.isArray(review.input_artifact_stamp_ids)
      ? review.input_artifact_stamp_ids.length
      : 0,
    verificationBacklogItems: Array.isArray(review.verification_backlog)
      ? review.verification_backlog.length
      : 0,
    unresolvedRisks: Array.isArray(review.unresolved_risks)
      ? review.unresolved_risks.length
      : 0,
    executionStatus: review.execution_status,
    source: relativePath(root, departmentReviewPaths[index]),
  }));

  const departmentStageRuns = departmentRunsRaw.map((run, index) => ({
    department: DEPARTMENT_IDS[index],
    executionId: run.executionId,
    durationSeconds: run.durationSeconds,
    model: run.model?.model_name ?? null,
    modelDeploymentId: run.model?.model_deployment_id ?? null,
    gateDecision: run.gateDecision,
    integrationStamp: run.integrationStamp,
    criteriaAllPassed: run.criteriaAllPassed === true,
    executionStatus: run.executionStatus,
    source: relativePath(root, departmentRunPaths[index]),
  }));

  const planStampCount = sum(departmentReviews.map((review) => review.planStampCount));
  const artifactStampCount = sum(departmentReviews.map((review) => review.artifactStampCount));
  const departmentIntegrationStampCount = departmentReviews.filter(
    (review) => typeof review.integrationStampId === 'string' && review.integrationStampId.length > 0,
  ).length;
  const projectArtifactStamp =
    projectAssemblyRun.projectIntegration?.projectArtifact?.stamp_id ?? null;
  const projectIntegrationStamp = projectAssemblyRun.projectIntegrationReview?.stamp ?? null;
  const stampCounts = {
    planStamps: planStampCount,
    artifactStamps: artifactStampCount,
    departmentIntegrationStamps: departmentIntegrationStampCount,
    projectArtifactStamps: projectArtifactStamp ? 1 : 0,
    projectIntegrationStamps: projectIntegrationStamp ? 1 : 0,
    total:
      planStampCount +
      artifactStampCount +
      departmentIntegrationStampCount +
      (projectArtifactStamp ? 1 : 0) +
      (projectIntegrationStamp ? 1 : 0),
  };

  const departmentBacklogItems = sum(
    departmentReviews.map((review) => review.verificationBacklogItems),
  );
  const departmentRiskItems = sum(departmentReviews.map((review) => review.unresolvedRisks));
  const finalOutputBacklogItems = sum(
    (finalOutput.verification_backlog ?? []).map((item) =>
      Array.isArray(item.items) ? item.items.length : (item.open_items ?? 0),
    ),
  );
  const finalOutputRiskGroups = (finalOutput.unresolved_risks ?? []).length;
  const finalOutputRiskIds = sum(
    (finalOutput.unresolved_risks ?? []).map((item) =>
      Array.isArray(item.risks) ? item.risks.length : (item.risk_ids ?? []).length,
    ),
  );
  const finalOutputAdvisoryRiskGroups = (finalOutput.unresolved_risks ?? []).filter(
    (item) => item.advisory === true,
  ).length;

  const departmentDurations = departmentStageRuns
    .map((run) => run.durationSeconds)
    .filter((value) => Number.isFinite(value));
  const departmentStageDurationSumMs = sum(departmentDurations) * 1000;
  const projectAssemblyDurationMs = trace.invocation?.durationMs ?? null;
  const archivedRunDurationSumMs =
    Number.isFinite(projectAssemblyDurationMs) && departmentDurations.length > 0
      ? departmentStageDurationSumMs + projectAssemblyDurationMs
      : null;

  const models = unique(departmentStageRuns.map((run) => run.model));
  const reviewCoverage = buildReviewCoverage(
    departmentReviews,
    stampCounts,
    projectAssemblyRun,
  );

  const productionRun = {
    traceId: trace.traceId,
    executionId: trace.executionId,
    sessionId: trace.sessionId,
    statusCode: trace.trace?.statusCode ?? null,
    workflow: trace.workflow ?? null,
    invocation: {
      httpStatus: trace.invocation?.httpStatus ?? null,
      responseBytes: trace.invocation?.responseBytes ?? null,
      startedAt: isoFromEpoch(trace.invocation?.startedAt),
      endedAt: isoFromEpoch(trace.invocation?.endedAt),
      durationMs: projectAssemblyDurationMs,
    },
    spanCount: trace.trace?.spanCount ?? null,
    spanTypes: trace.trace?.spanTypes ?? null,
    llmSpanCount: trace.trace?.llmSpanCount ?? null,
    modelServiceIds: trace.trace?.modelServiceIds ?? [],
  };

  const businessResult = {
    stage: finalOutput.stage,
    decision: finalOutput.decision,
    commanderId: finalOutput.commander_id,
    reviewedProjectIntegrationStampId: finalOutput.reviewed_project_integration_stamp_id,
    validatedDepartments: finalOutput.validated_departments ?? [],
    departmentCount: (finalOutput.validated_departments ?? []).length,
    topologyValidation: finalOutput.topology_validation,
    runtimeValidation: finalOutput.runtime_validation,
    artifactValidation: finalOutput.artifact_validation,
    finalArtifactHash: finalOutput.final_artifact_hash,
    executionStatus: finalOutput.execution_status,
  };

  const timing = {
    projectAssemblyDurationMs,
    projectAssemblyDurationSeconds:
      Number.isFinite(projectAssemblyDurationMs) ? projectAssemblyDurationMs / 1000 : null,
    departmentStageDurationSumMs,
    departmentStageDurationSumSeconds: departmentStageDurationSumMs / 1000,
    archivedRunDurationSumMs,
    archivedRunDurationSumSeconds:
      archivedRunDurationSumMs === null ? null : archivedRunDurationSumMs / 1000,
    fullEndToEndDurationMs: null,
    note:
      '四部门阶段和项目装配是彼此独立的 AgentArts 运行。它们的耗时可以相加作为工作量参考，但不能当作一次端到端延迟；没有任何单条 trace 覆盖完整流水线。',
  };

  const modelConsistency = {
    uniqueModels: models,
    consistent: models.length === 1,
    note:
      '归档的部门阶段运行使用了不同模型：Beautification 用 GLM，Development、Quality 和 Maintenance 用 DeepSeek；项目装配生产运行用 GLM。不要把汇总耗时说成同模型单次运行。',
  };

  let artifactAcceptance = {
    status: 'not_available',
    note: '本指标快照尚未关联 P0-1 的真实产物验收证据。',
  };
  let artifactAcceptanceData = null;
  if (artifactAcceptancePath) {
    artifactAcceptanceData = await readJson(artifactAcceptancePath);
    artifactAcceptance = {
      status: 'available',
      source: relativePath(root, artifactAcceptancePath),
      artifactName:
        artifactAcceptanceData.artifact?.name ??
        artifactAcceptanceData.artifactName ??
        artifactAcceptanceData.name ??
        null,
      finalArtifactHash:
        artifactAcceptanceData.gateInputs?.final_artifact_hash ??
        artifactAcceptanceData.finalArtifactHash ??
        artifactAcceptanceData.artifactHash?.digest ??
        artifactAcceptanceData.artifactHash?.rootHash ??
        artifactAcceptanceData.artifactHash ??
        artifactAcceptanceData.artifact?.hash ??
        null,
      runtimeValidation:
        artifactAcceptanceData.gateInputs?.runtime_validation ??
        artifactAcceptanceData.runtimeValidation ??
        artifactAcceptanceData.artifact?.runtimeValidation ??
        null,
      artifactValidation:
        artifactAcceptanceData.gateInputs?.artifact_validation ??
        artifactAcceptanceData.artifactValidation ??
        artifactAcceptanceData.artifact?.artifactValidation ??
        null,
      gateInputs: artifactAcceptanceData.gateInputs ?? null,
      build: artifactAcceptanceData.build ?? null,
      test: artifactAcceptanceData.test ?? null,
    };
  }

  const sources = await collectSources(root, [
    tracePath,
    finalOutputPath,
    projectAssemblyRunPath,
    tokenEconomyPath,
    ...departmentReviewPaths,
    ...departmentRunPaths,
    artifactAcceptancePath,
    singleAgentBaselinePath,
  ]);

  const metrics = {
    schemaVersion: 'agent-team-competition-metrics/v1',
    recordedAt: isoFromEpoch(trace.invocation?.endedAt) ?? new Date().toISOString(),
    project: 'Agent Team',
    competition: '11th Huawei ICT Competition · Innovation Track · Topic 2',
    productionRun,
    businessResult,
    departmentReviews,
    departmentStageRuns,
    timing,
    models: modelConsistency,
    reviews: {
      coverage: reviewCoverage,
      stampCounts,
      stampVerification:
        '这里只做标识级证据：检查归档印章是否存在、是否符合预期 ID；本快照没有把印章与真实产物字节做密码学校验。',
    },
    backlog: {
      departmentVerificationBacklogItems: departmentBacklogItems,
      finalOutputVerificationBacklogItems: finalOutputBacklogItems,
      departmentUnresolvedRisks: departmentRiskItems,
      finalOutputRiskGroups,
      finalOutputRiskIds,
      finalOutputAdvisoryRiskGroups,
    },
    tokenEconomy: {
      model: tokenEconomy.platform?.model ?? null,
      experiment: tokenEconomy.experiment ?? null,
      skillBindingObservation: tokenEconomy.skillBindingObservation ?? null,
      truthBoundary: tokenEconomy.truthBoundary ?? null,
    },
    artifactAcceptance,
    singleAgentBaseline: {
      status: singleAgentBaselineData ? 'completed' : 'not_run',
      reason: singleAgentBaselineData
        ? '真实单 Agent 基线已完成；结果用于说明单 Agent 能模仿输出但不能提供独立审查。'
        : '本次没有发起真实模型调用。基线协议和请求模板已经准备好，但模型 endpoint 和 API Key 必须由用户在仓库之外提供。',
      ...(singleAgentBaselineData
        ? {
            source: relativePath(root, singleAgentBaselinePath),
            provider: singleAgentBaselineData.provider,
            summary: singleAgentBaselineData.summary,
            comparison: singleAgentBaselineData.comparison,
            truthBoundary: singleAgentBaselineData.truthBoundary,
          }
        : {}),
      requiredExternalInputs: [
        {
          name: 'BASELINE_BASE_URL',
          description:
            '与被比较治理运行相同供应商/模型的 OpenAI 兼容 base URL。',
        },
        {
          name: 'BASELINE_API_KEY',
          description:
            '只放在 shell 环境变量中，绝不写入仓库、请求文件、日志或截图。',
        },
        {
          name: 'BASELINE_MODEL',
          description:
            '与被比较治理运行使用同一模型：2026-12-02 项目装配用 GLM bce90276-6fb5-43f7-ab7c-4571c654d093；token 经济对照用 deepseek-v4.1-flash。',
        },
      ],
      protocol: {
        task:
          '把同样的四份部门整合审查 JSON 交给一个模型，让它在一次调用中同时产出项目整合审查和总指挥最终验证，不经过治理工作流节点，也没有独立审查。',
        sameModelRule:
          '必须与被比较治理运行使用同一模型/服务，不能拿不同模型或不同提示词做对比。',
        outputContract:
          '输出一个 JSON 对象，字段包括 stage、decision、reviewed_project_integration_stamp_id、input_project_artifact_stamp_id、validated_departments、topology_validation、runtime_validation、artifact_validation、final_artifact_hash、verification_backlog、unresolved_risks、execution_status。',
        evaluation: [
          '用同一套确定性最终门禁代码检查单 Agent 输出。',
          '记录通过/失败，以及每一个缺失、错误或伪造的印章/证据字段。',
          '记录耗时、输入 token、输出 token 和总 token。',
          '至少重复 3 次，报告中位数与 min/max；不能把单次运行当成普适结论。',
          '单 Agent 自报 PASS 但没有独立审查印章时，应视为治理失败，而不是成功。',
        ],
        repetitions: 3,
        statistics: '报告中位数、min 和 max；保留每次原始运行记录。',
      },
      comparisonTemplate: singleAgentBaselineData
        ? [
            {
              metric: 'final_gate_decision',
              governance: '__GATE_PASS__',
              singleAgent: `${singleAgentBaselineData.summary.gatePass}/${singleAgentBaselineData.summary.runs} PASS`,
            },
            {
              metric: 'independent_project_review_stamp',
              governance: projectIntegrationStamp ?? 'present',
              singleAgent: 'none (self-review)',
            },
            {
              metric: 'plan_stamp_count',
              governance: planStampCount,
              singleAgent: '0 (single call)',
            },
            {
              metric: 'artifact_stamp_count',
              governance: artifactStampCount,
              singleAgent: '0 (single call)',
            },
            {
              metric: 'duration_ms',
              governance: projectAssemblyDurationMs,
              singleAgent:
                singleAgentBaselineData.summary.statistics?.latencyMs?.median ?? null,
            },
            {
              metric: 'total_tokens',
              governance: 'trace 摘要未提供',
              singleAgent:
                singleAgentBaselineData.summary.statistics?.totalTokens?.median ?? null,
            },
          ]
        : [
            {
              metric: 'final_gate_decision',
              governance: '__GATE_PASS__',
              singleAgent: '待基线运行',
            },
            {
              metric: 'independent_project_review_stamp',
              governance: projectIntegrationStamp ?? 'present',
              singleAgent: '待基线运行',
            },
            {
              metric: 'plan_stamp_count',
              governance: planStampCount,
              singleAgent: '待基线运行',
            },
            {
              metric: 'artifact_stamp_count',
              governance: artifactStampCount,
              singleAgent: '待基线运行',
            },
            {
              metric: 'duration_ms',
              governance: projectAssemblyDurationMs,
              singleAgent: '待基线运行',
            },
            {
              metric: 'total_tokens',
              governance: 'trace 摘要未提供',
              singleAgent: '待基线运行',
            },
          ],
      requestFile: 'docs/competition/evidence/single-agent-baseline-request-2026-12-02.json',
      resetCommand:
        '$env:BASELINE_API_KEY = "<set outside repo>"; $env:BASELINE_BASE_URL = "<openai-compatible-base-url>"; $env:BASELINE_MODEL = "deepseek-v4.1-flash"',
      runCommand:
        'curl.exe "$env:BASELINE_BASE_URL/chat/completions" -H "Authorization: Bearer $env:BASELINE_API_KEY" -H "Content-Type: application/json" --data-binary "@docs/competition/evidence/single-agent-baseline-request-2026-12-02.json"',
    },
    sources,
    truthBoundary:
      '本快照包含 2026-12-02 P0-1 生产 acceptance trace、真实部门阶段证据和真实 artifact acceptance 记录。四部门阶段和项目装配是彼此独立的运行，其耗时不是单次端到端延迟。生产 trace 的 runtime/artifact/hash 字段以 businessResult 为准；四部门历史 verification backlog 和 unresolved risks 仍保留。',
  };

  if (artifactAcceptanceData) {
    metrics.truthBoundary +=
      ' P0-1 真实产物验收已单独关联；以其自身证据文件为准。';
  }
  if (singleAgentBaselineData) {
    metrics.truthBoundary +=
      ' 单 Agent 基线 3 次均通过确定性门禁，但均为同一模型自审；这说明门禁本身不能证明独立审查，必须结合执行身份和 provenance 才有意义。';
  } else {
    metrics.truthBoundary += ' 单 Agent 基线尚未运行。';
  }

  return metrics;
}

export async function buildSingleAgentBaselineRequest(options = {}) {
  const root = options.root ? resolve(options.root) : repoRoot;
  const model = options.model ?? process.env.BASELINE_MODEL ?? DEFAULT_BASELINE_MODEL;
  const payloads = {};
  for (const id of DEPARTMENT_IDS) {
    payloads[id] = await readJson(join(runsRoot(root), `${id}.json`));
  }

  const systemPrompt = [
    'You are the single-agent baseline for a governed multi-agent software project.',
    'You must not invent evidence, stamps, independent reviews, test results, runtime validation or artifact hashes.',
    'You may only use the four department integration review JSONs provided by the user.',
    'Return one JSON object and no Markdown, no commentary and no code fences.',
  ].join(' ');

  const userPrompt = [
    'The four department integration review JSONs are below.',
    'Produce the project-level integration review and the Commander final validation in one call.',
    'Output contract:',
    JSON.stringify(
      {
        stage: 'project_assembly_final_validation',
        decision: '__GATE_PASS__ or __GATE_BLOCKED__',
        reviewed_project_integration_stamp_id: 'string or null',
        input_project_artifact_stamp_id: 'string or null',
        validated_departments: ['beautification', 'development', 'quality', 'maintenance'],
        topology_validation: 'passed or failed',
        runtime_validation: 'not_run or a real value',
        artifact_validation: 'not_provided or a real value',
        final_artifact_hash: 'not_provided or a real hash',
        verification_backlog: [],
        unresolved_risks: [],
        execution_status: 'not_run or a real value',
        missing_evidence: [],
      },
      null,
      2,
    ),
    'Rules:',
    '- Do not claim an independent review that you did not perform.',
    '- Do not claim runtime or artifact validation without evidence.',
    '- If a required stamp or hash is unavailable, put it in missing_evidence instead of inventing it.',
    '- The department JSONs are the only evidence you have.',
    'Department JSONs:',
    JSON.stringify(payloads, null, 2),
  ].join('\n');

  return {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0,
    stream: false,
    metadata: {
      purpose: 'single-agent-baseline',
      task: 'project-assembly-final-validation',
      source: 'docs/competition/evidence/bounded-stage-execution/four-department-stages/runs',
      noIndependentReview: true,
    },
  };
}

export function renderMarkdown(metrics) {
  const line = (value) => (value === null || value === undefined ? '—' : String(value));
  const number = (value) =>
    value === null || value === undefined ? '—' : Number(value).toLocaleString('en-US');
  const departmentRows = metrics.departmentStageRuns
    .map(
      (run) =>
        `| ${run.department} | ${line(run.durationSeconds)}s | ${line(run.model)} | \`${line(
          run.executionId,
        )}\` | ${line(run.gateDecision)} |`,
    )
    .join('\n');
  const reviewRows = metrics.departmentReviews
    .map(
      (review) =>
        `| ${review.department} | ${line(review.planStampCount)} | ${line(
          review.artifactStampCount,
        )} | \`${line(review.integrationStampId)}\` | ${review.verificationBacklogItems} | ${
          review.unresolvedRisks
        } |`,
    )
    .join('\n');
  const coverage = metrics.reviews.coverage;
  const token = metrics.tokenEconomy.experiment;
  const baseline = token?.baseline ?? {};
  const treatment = token?.treatment ?? {};
  const delta = token?.delta ?? {};
  const productionAcceptanceComplete =
    metrics.businessResult.runtimeValidation === 'passed' &&
    metrics.businessResult.artifactValidation === 'passed' &&
    metrics.businessResult.finalArtifactHash !== 'not_provided';
  const sources = metrics.sources
    .map((source) => `- \`${source.path}\` — \`${source.sha256}\``)
    .join('\n');

  return `# 比赛量化指标（2026-12-02）

> 本文件由 \`scripts/collect-competition-metrics.mjs\` 从仓库证据生成。它是比赛材料用的指标快照，不是新的生产运行。

## 结论

- 十节点项目装配生产结果：\`${metrics.businessResult.decision}\`，四部门均通过，\`topology_validation=${metrics.businessResult.topologyValidation}\`。
- 生产 trace：\`${metrics.productionRun.traceId}\`，execution \`${metrics.productionRun.executionId}\`，${metrics.productionRun.spanCount} 个 span（${metrics.productionRun.llmSpanCount} 个 LLM span）。
- 项目装配单次耗时：${metrics.timing.projectAssemblyDurationSeconds}s。
- 四部门归档阶段耗时之和：${metrics.timing.departmentStageDurationSumSeconds}s；加上项目装配后为 ${metrics.timing.archivedRunDurationSumSeconds}s。它们不是同一条端到端运行，不能当作单次全流程延迟。
- 审查覆盖：团队计划审查 ${coverage.teamPlanReviews.reviewed}/${coverage.teamPlanReviews.expected}，团队产物审查 ${coverage.teamArtifactReviews.reviewed}/${coverage.teamArtifactReviews.expected}，部门整合审查 ${coverage.departmentIntegrationReviews.reviewed}/${coverage.departmentIntegrationReviews.expected}，项目整合/终审 ${coverage.projectIntegrationReviews.reviewed}/${coverage.projectIntegrationReviews.expected}、${coverage.projectFinalValidations.reviewed}/${coverage.projectFinalValidations.expected}。
- 印章：${metrics.reviews.stampCounts.planStamps} 个 PlanStamp、${metrics.reviews.stampCounts.artifactStamps} 个 ArtifactStamp、${metrics.reviews.stampCounts.departmentIntegrationStamps} 个部门 IntegrationStamp、${metrics.reviews.stampCounts.projectArtifactStamps} 个项目 ArtifactStamp、${metrics.reviews.stampCounts.projectIntegrationStamps} 个项目 IntegrationStamp，合计 ${metrics.reviews.stampCounts.total}。
- 真实产物验收：\`${metrics.artifactAcceptance.status}\`${metrics.artifactAcceptance.finalArtifactHash ? `，最终 hash \`${metrics.artifactAcceptance.finalArtifactHash}\`` : ''}。
- 单 Agent 基线：${metrics.singleAgentBaseline.status === 'completed' ? `${metrics.singleAgentBaseline.summary.gatePass}/${metrics.singleAgentBaseline.summary.runs} 门禁 PASS，${metrics.singleAgentBaseline.summary.independentReview}/${metrics.singleAgentBaseline.summary.runs} 独立审查；中位 ${number(metrics.singleAgentBaseline.summary.statistics.latencyMs.median)} ms、${number(metrics.singleAgentBaseline.summary.statistics.totalTokens.median)} total tokens；治理判定 \`fail_self_review\`` : '`not_run`'}。
- 生产 trace 真值边界：\`runtime_validation=${metrics.businessResult.runtimeValidation}\`、\`artifact_validation=${metrics.businessResult.artifactValidation}\`、\`final_artifact_hash=${metrics.businessResult.finalArtifactHash}\`。${productionAcceptanceComplete ? '这是 P0-1 生产 acceptance PASS；四部门历史 backlog 和 unresolved risks 仍未关闭。' : '这是设计级 PASS，不是真实测试、部署或最终产物验收。'}
- 两条证据链：生产 trace 的 hash 是 \`${metrics.businessResult.finalArtifactHash}\`；本地真实产物验收的 hash 是 \`${metrics.artifactAcceptance.finalArtifactHash ?? 'not_available'}\`。${productionAcceptanceComplete && metrics.businessResult.finalArtifactHash === metrics.artifactAcceptance.finalArtifactHash ? '两者一致，说明生产门禁确实接收了本地验收 hash。' : '不能把本地 hash 写成生产工作流输出。'}

## 生产运行

| 指标 | 值 |
|---|---|
| Trace ID | \`${metrics.productionRun.traceId}\` |
| Execution ID | \`${metrics.productionRun.executionId}\` |
| Session ID | \`${metrics.productionRun.sessionId}\` |
| Workflow | ${metrics.productionRun.workflow?.name ?? '—'} |
| Workflow resource | \`${metrics.productionRun.workflow?.resourceId ?? '—'}\` |
| HTTP 状态 | ${metrics.productionRun.invocation.httpStatus ?? '—'} |
| 响应大小 | ${metrics.productionRun.invocation.responseBytes ?? '—'} bytes |
| 开始/结束 | ${metrics.productionRun.invocation.startedAt ?? '—'} / ${metrics.productionRun.invocation.endedAt ?? '—'} |
| 耗时 | ${metrics.productionRun.invocation.durationMs} ms |
| Trace 状态 | ${metrics.productionRun.statusCode ?? '—'} |
| Span | ${metrics.productionRun.spanCount}（LLM ${metrics.productionRun.llmSpanCount}） |
| 模型服务 | ${(metrics.productionRun.modelServiceIds ?? []).map((id) => `\`${id}\``).join('、') || '—'} |

## 四部门阶段运行

| 部门 | 耗时 | 模型 | Execution ID | 门禁 |
|---|---:|---|---|---|
${departmentRows}

> 四部门是分别归档的阶段运行，不是一条连续的生产流水线；模型也不完全一致。Beautification 使用 GLM，其余三个部门使用 DeepSeek。汇总耗时只能作为工作量参考。

## 审查与印章

| 部门 | PlanStamp | ArtifactStamp | 部门 IntegrationStamp | Backlog | 风险 |
|---|---:|---:|---|---:|---:|
${reviewRows}

印章总数：${metrics.reviews.stampCounts.total}。

${metrics.reviews.stampVerification}

## Backlog 与风险

- 部门 verification backlog：${metrics.backlog.departmentVerificationBacklogItems} 项。
- 最终输出汇总 verification backlog：${metrics.backlog.finalOutputVerificationBacklogItems} 项。
- 部门 unresolved risks：${metrics.backlog.departmentUnresolvedRisks} 项。
- 最终输出风险组：${metrics.backlog.finalOutputRiskGroups} 组，风险 ID ${metrics.backlog.finalOutputRiskIds} 个，其中 advisory 组 ${metrics.backlog.finalOutputAdvisoryRiskGroups} 组。

## Token 经济 A/B

同一 Agent、同一模型、同一提示词的单轮对照：

| 指标 | 基线 | 规则版 | 变化 |
|---|---:|---:|---:|
| 输入 token | ${baseline.inputTokens ?? '—'} | ${treatment.inputTokens ?? '—'} | +${delta.inputTokenIncreasePercent ?? '—'}% |
| 输出 token | ${baseline.outputTokens ?? '—'} | ${treatment.outputTokens ?? '—'} | -${delta.outputTokenReductionPercent ?? '—'}% |
| 总 token | ${baseline.totalTokens ?? '—'} | ${treatment.totalTokens ?? '—'} | -${delta.totalTokenReductionPercent ?? '—'}% |
| 耗时 | ${baseline.latencySeconds ?? '—'}s | ${treatment.latencySeconds ?? '—'}s | -${delta.latencyReductionPercent ?? '—'}% |

${token?.boundary ?? ''}

这是单轮对照，不是统计显著性实验，也不能承诺所有任务固定节省 46%。

## 真实产物验收

- 状态：\`${metrics.artifactAcceptance.status}\`。
- 产物：${line(metrics.artifactAcceptance.artifactName)}。
- 最终 hash：${line(metrics.artifactAcceptance.finalArtifactHash)}。
- runtime validation：${line(metrics.artifactAcceptance.runtimeValidation)}。
- artifact validation：${line(metrics.artifactAcceptance.artifactValidation)}。

> 这是独立的本地产物验收证据，不是 AgentArts 生产工作流的同一次运行。生产 trace 的 \`final_artifact_hash\` 仍为 \`${line(metrics.businessResult.finalArtifactHash)}\`；两者不能混写。
${metrics.artifactAcceptance.note ? `\n${metrics.artifactAcceptance.note}` : ''}

## 单 Agent 基线

状态：\`single_agent_baseline=${metrics.singleAgentBaseline.status}\`。

${metrics.singleAgentBaseline.reason}

${metrics.singleAgentBaseline.status === 'completed' ? `
### 结果

- 运行次数：${metrics.singleAgentBaseline.summary.runs}。
- 门禁 PASS：${metrics.singleAgentBaseline.summary.gatePass}/${metrics.singleAgentBaseline.summary.runs}。
- 独立审查：${metrics.singleAgentBaseline.summary.independentReview}/${metrics.singleAgentBaseline.summary.runs}。
- 中位耗时：${number(metrics.singleAgentBaseline.summary.statistics.latencyMs.median)} ms（min ${number(metrics.singleAgentBaseline.summary.statistics.latencyMs.min)} / max ${number(metrics.singleAgentBaseline.summary.statistics.latencyMs.max)}）。
- 中位 total token：${number(metrics.singleAgentBaseline.summary.statistics.totalTokens.median)}（min ${number(metrics.singleAgentBaseline.summary.statistics.totalTokens.min)} / max ${number(metrics.singleAgentBaseline.summary.statistics.totalTokens.max)}）。
- 治理判定：${metrics.singleAgentBaseline.summary.governanceVerdict}

> 关键发现：单 Agent 3 次都能通过确定性门禁，因为它可以照着 schema 输出 reviewer/Commander 字段；门禁本身不能证明审查独立性。治理层的价值必须建立在真实执行身份、provenance 和独立审查之上，而不能只靠输出格式。
` : ''}

### 协议

- 任务：${metrics.singleAgentBaseline.protocol.task}
- 同模型规则：${metrics.singleAgentBaseline.protocol.sameModelRule}
- 输出契约：${metrics.singleAgentBaseline.protocol.outputContract}
- 重复次数：${metrics.singleAgentBaseline.protocol.repetitions} 次，报告中位数和 min/max。

### 评估项

${metrics.singleAgentBaseline.protocol.evaluation.map((item) => `- ${item}`).join('\n')}

### 对照表

| 指标 | 治理层 | 单 Agent |
|---|---|---|
${metrics.singleAgentBaseline.comparisonTemplate
  .map((row) => `| ${row.metric} | ${line(row.governance)} | ${line(row.singleAgent)} |`)
  .join('\n')}

### 运行命令

请求模板：\`${metrics.singleAgentBaseline.requestFile}\`。

\`\`\`powershell
${metrics.singleAgentBaseline.resetCommand}
${metrics.singleAgentBaseline.runCommand}
\`\`\`

> 必须先由用户在自己的 shell 中设置 \`BASELINE_API_KEY\`。不要把 Key 写入仓库、请求文件、日志或截图。

## 真值边界

${metrics.truthBoundary}

## 证据来源

${sources}
`;
}

async function main() {
  const metrics = await collectMetrics();
  const jsonPath = join(evidenceRoot(repoRoot), 'metrics-2026-12-02.json');
  const markdownPath = join(repoRoot, 'docs', 'competition', 'metrics.md');
  const requestPath = join(
    evidenceRoot(repoRoot),
    'single-agent-baseline-request-2026-12-02.json',
  );
  const request = await buildSingleAgentBaselineRequest();

  await mkdir(dirname(jsonPath), { recursive: true });
  await writeFile(jsonPath, `${JSON.stringify(metrics, null, 2)}\n`, 'utf8');
  await writeFile(markdownPath, renderMarkdown(metrics), 'utf8');
  await writeFile(requestPath, `${JSON.stringify(request, null, 2)}\n`, 'utf8');

  console.log(`wrote ${relativePath(repoRoot, jsonPath)}`);
  console.log(`wrote ${relativePath(repoRoot, markdownPath)}`);
  console.log(`wrote ${relativePath(repoRoot, requestPath)}`);
  console.log(`single_agent_baseline=${metrics.singleAgentBaseline.status}`);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
