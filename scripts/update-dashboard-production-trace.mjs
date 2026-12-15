import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dataPath = join(root, 'apps/dashboard/data/agentarts-production-trace.json');
const tracePath = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/final-acceptance-trace-2026-12-02.json',
);
const outputPath = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/final-acceptance-output-2026-12-02.json',
);

const current = JSON.parse(await readFile(dataPath, 'utf8'));
const trace = JSON.parse(await readFile(tracePath, 'utf8'));
const output = JSON.parse(await readFile(outputPath, 'utf8'));
const chain = current.chain.map((step) =>
  step.name === 'Project Final Deterministic Gate'
    ? {
        ...step,
        note: '真实 artifact_acceptance 输入已进入最终门禁；本次 PASS 使用真实 runtime/artifact/hash 值',
      }
    : step,
);

const updated = {
  ...current,
  source: 'docs/competition/evidence/bounded-stage-execution/final-acceptance-trace-2026-12-02.json',
  workflowDefinition:
    'docs/competition/evidence/bounded-stage-execution/four-department-stages/project-assembly-glm.json',
  chainSource:
    '调用链节点顺序来自已部署的 project-assembly-glm.json；span 数量与类型来自本次真实 trace。',
  recordedAt: '2026-12-02T18:45:55+08:00',
  invocation: {
    traceId: trace.traceId,
    executionId: trace.executionId,
    sessionId: trace.sessionId,
    httpStatus: trace.invocation.httpStatus,
    responseBytes: trace.invocation.responseBytes,
    startedAt: trace.invocation.startedAt,
    endedAt: trace.invocation.endedAt,
    durationMs: trace.invocation.durationMs,
  },
  trace: {
    ...current.trace,
    statusCode: trace.trace.statusCode,
    spanCount: trace.trace.spanCount,
    spanTypes: trace.trace.spanTypes,
    llmSpanCount: trace.trace.llmSpanCount,
    modelServiceIds: trace.trace.modelServiceIds,
  },
  businessResult: {
    stage: trace.businessResult.stage,
    decision: trace.businessResult.decision,
    validatedDepartments: trace.businessResult.validatedDepartments,
    topologyValidation: trace.businessResult.topologyValidation,
    runtimeValidation: trace.businessResult.runtimeValidation,
    artifactValidation: trace.businessResult.artifactValidation,
    finalArtifactHash: trace.businessResult.finalArtifactHash,
    executionStatus: trace.businessResult.executionStatus,
    validationSource: trace.businessResult.validationSource,
  },
  chain,
  truthBoundary:
    '真实生产调用与真实 AgentArts trace；本次最终门禁使用 P0-1 artifact_acceptance 输入，返回 runtime_validation=passed、artifact_validation=passed、final_artifact_hash=sha256:9191f88...、execution_status=executed。部门历史 verification backlog 和 unresolved risks 仍保留，不代表所有 backlog 项已执行。',
};

await writeFile(dataPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
console.log(
  JSON.stringify(
    {
      dataPath: 'apps/dashboard/data/agentarts-production-trace.json',
      traceId: updated.invocation.traceId,
      executionId: updated.invocation.executionId,
      decision: updated.businessResult.decision,
      runtimeValidation: updated.businessResult.runtimeValidation,
      artifactValidation: updated.businessResult.artifactValidation,
    },
    null,
    2,
  ),
);
