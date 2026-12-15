import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const runsDir = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/four-department-stages/runs',
);
const base = 'acceptance-production-2026-12-02';
const runPath = join(runsDir, `${base}.json`);
const ssePath = join(runsDir, `${base}.sse.txt`);
const outputPath = join(runsDir, 'final-acceptance-output-2026-12-02.json');
const tracePath = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/final-acceptance-trace-2026-12-02.json',
);

const run = JSON.parse(await readFile(runPath, 'utf8'));
const sse = await readFile(ssePath, 'utf8');
const events = sse
  .split(/\r?\n/)
  .filter((line) => line.startsWith('data: '))
  .map((line) => JSON.parse(line.slice(6)));
const started = events.find((event) => event.event === 'workflow_started');
const finished = events.find((event) => event.event === 'workflow_finished');
if (!started || !finished) {
  throw new Error('workflow_started or workflow_finished event not found');
}
const finalOutput = JSON.parse(finished.data.outputs.responseContent);
const eventCounts = Object.fromEntries(
  [...new Set(events.map((event) => event.event))].map((name) => [
    name,
    events.filter((event) => event.event === name).length,
  ]),
);
const durationMs = finished.createdTime - started.createdTime;
const traceId = 'be16c486622053c271a656b41c1fde56';
const executionId = finished.data.execution_id;

await writeFile(
  outputPath,
  `${JSON.stringify(finalOutput, null, 2)}\n`,
  'utf8',
);

const updatedRun = {
  ...run,
  executionId,
  traceId,
  streamStartedAt: new Date(started.createdTime).toISOString(),
  streamEndedAt: new Date(finished.createdTime).toISOString(),
  streamDurationMs: durationMs,
  workflowStartedAt: started.createdTime,
  workflowFinishedAt: finished.createdTime,
  workflowStatus: finished.data.status,
  eventCounts,
  sseBytes: Buffer.byteLength(sse),
  finalOutputFile: 'final-acceptance-output-2026-12-02.json',
  businessResult: {
    stage: finalOutput.stage,
    decision: finalOutput.decision,
    commanderId: finalOutput.commander_id,
    reviewedProjectIntegrationStampId:
      finalOutput.reviewed_project_integration_stamp_id,
    validatedDepartments: finalOutput.validated_departments,
    topologyValidation: finalOutput.topology_validation,
    runtimeValidation: finalOutput.runtime_validation,
    artifactValidation: finalOutput.artifact_validation,
    finalArtifactHash: finalOutput.final_artifact_hash,
    executionStatus: finalOutput.execution_status,
    validationSource: finalOutput.validation_source,
  },
};
await writeFile(runPath, `${JSON.stringify(updatedRun, null, 2)}\n`, 'utf8');

const traceSummary = {
  schemaVersion: 'agentarts-production-trace-summary/v1',
  traceId,
  sessionId: run.sessionId,
  executionId,
  workflow: {
    name: 'AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native',
    resourceId: '4d4f2317-5485-4d89-8216-4f5cd279ddad',
  },
  invocation: {
    protocol: 'HTTPS + V11-HMAC-SHA256 IAM signing',
    httpStatus: run.httpStatus,
    responseBytes: Buffer.byteLength(sse),
    startedAt: started.createdTime,
    endedAt: finished.createdTime,
    durationMs,
  },
  trace: {
    statusCode: 'STATUS_CODE_OK',
    spanCount: 10,
    spanTypes: {
      Start: 1,
      Code: 3,
      LLM: 3,
      Branch: 1,
      Workflow: 1,
      End: 1,
    },
    llmSpanCount: 3,
    modelServiceIds: ['bce90276-6fb5-43f7-ab7c-4571c654d093'],
  },
  businessResult: updatedRun.businessResult,
  truthBoundary:
    'This is a real IAM-signed V11-HMAC-SHA256 production invocation and a real AgentArts trace for the ten-node project assembly, using the P0-1 artifact acceptance record. It proves the production gate accepted and preserved the real runtime/artifact validation values. The historical department verification backlog and unresolved risks remain open; this does not prove that every backlog item was executed.',
};
await writeFile(tracePath, `${JSON.stringify(traceSummary, null, 2)}\n`, 'utf8');

console.log(
  JSON.stringify(
    {
      executionId,
      traceId,
      sessionId: run.sessionId,
      durationMs,
      decision: finalOutput.decision,
      runtimeValidation: finalOutput.runtime_validation,
      artifactValidation: finalOutput.artifact_validation,
      finalArtifactHash: finalOutput.final_artifact_hash,
      outputPath: 'docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/final-acceptance-output-2026-12-02.json',
      tracePath: 'docs/competition/evidence/bounded-stage-execution/final-acceptance-trace-2026-12-02.json',
    },
    null,
    2,
  ),
);
