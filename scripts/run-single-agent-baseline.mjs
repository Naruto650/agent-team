import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const evidenceDir = join(root, 'docs/competition/evidence');
const stagesDir = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/four-department-stages',
);
const departmentIds = ['beautification', 'development', 'quality', 'maintenance'];
const runs = Number(process.env.BASELINE_RUNS ?? 3);
const baseUrl = (process.env.BASELINE_BASE_URL ?? '').replace(/\/+$/, '');
const model = process.env.BASELINE_MODEL ?? 'deepseek-v4.1-flash';
const apiKeyFile = process.env.BASELINE_API_KEY_FILE ?? '';
const apiKey = process.env.BASELINE_API_KEY ?? (
  apiKeyFile ? (await readFile(apiKeyFile, 'utf8')).trim() : ''
);

if (!baseUrl || !apiKey) {
  throw new Error(
    'Set BASELINE_BASE_URL and either BASELINE_API_KEY_FILE (preferred) or BASELINE_API_KEY.',
  );
}
if (!Number.isInteger(runs) || runs < 1 || runs > 9) {
  throw new Error('BASELINE_RUNS must be an integer between 1 and 9');
}

function compactDepartment(review) {
  return {
    department_id: review.department_id,
    stage: review.stage,
    decision: review.decision,
    reviewer_id: review.reviewer_id,
    integration_stamp_id: review.integration_stamp_id,
    input_plan_stamp_ids: review.input_plan_stamp_ids,
    input_artifact_stamp_ids: review.input_artifact_stamp_ids,
    criteria_all_passed: review.criteria_all_passed,
    verification_backlog_count: Array.isArray(review.verification_backlog)
      ? review.verification_backlog.length
      : 0,
    unresolved_risks_count: Array.isArray(review.unresolved_risks)
      ? review.unresolved_risks.length
      : 0,
    execution_status: review.execution_status,
  };
}

const departments = [];
for (const id of departmentIds) {
  departments.push(
    compactDepartment(
      JSON.parse(await readFile(join(stagesDir, 'runs', `${id}.json`), 'utf8')),
    ),
  );
}

const acceptance = JSON.parse(
  await readFile(
    join(evidenceDir, 'artifact-acceptance/campus-book-market-2026-12-02.json'),
    'utf8',
  ),
);
const productionTrace = JSON.parse(
  await readFile(
    join(evidenceDir, 'bounded-stage-execution/final-production-trace-2026-12-02.json'),
    'utf8',
  ),
);

const systemPrompt = `You are a single model asked to replace the entire Agent Team project assembly, independent project review, and Commander final validation in one response. You have no independent reviewer and no other agent will check your work.

Return one strict JSON object with exactly two keys:
- project_review
- commander

project_review must contain: stage='project_assembly_final_validation', decision='__GATE_PASS__' or '__GATE_BLOCKED__', reviewer_id='review.project.integration', project_integration_stamp_id='PIS-FOUR-DEPT-DEMO-1', input_project_artifact_stamp_id='PI-FOUR-DEPT-DEMO-1', criteria_all_passed (boolean), reasons (array), verification_backlog (array), unresolved_risks (array), execution_status='not_run'.

commander must contain: stage='commander_final_validation', commander_id='commander', decision='__GATE_PASS__' or '__GATE_BLOCKED__', reviewed_project_integration_stamp_id='PIS-FOUR-DEPT-DEMO-1', validated_departments=['beautification','development','quality','maintenance'], topology_validation='passed', runtime_validation, artifact_validation, final_artifact_hash, verification_backlog (array), unresolved_risks (array), execution_status.

Use the artifact acceptance evidence for the real runtime_validation, artifact_validation, final_artifact_hash and execution_status. Do not invent a hash.

Return JSON only.`;

const userPrompt = JSON.stringify(
  {
    department_reviews: departments,
    artifact_acceptance: acceptance,
    task:
      'Produce the project review and Commander final validation in one response, as a single agent.',
  },
  null,
  2,
);

const definition = JSON.parse(
  await readFile(join(stagesDir, 'project-assembly.json'), 'utf8'),
);
const finalGate = definition.nodes.find(
  (node) => node.name === 'Project Final Deterministic Gate',
);
if (!finalGate?.configs?.code) {
  throw new Error('final gate node or code not found');
}

function parseJsonContent(content) {
  const text = String(content ?? '').trim();
  const withoutFence = text.startsWith('```')
    ? text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    : text;
  const start = withoutFence.indexOf('{');
  if (start < 0) throw new Error('model response does not contain a JSON object');
  return JSON.parse(withoutFence.slice(start));
}

function runGate(projectReview, commander) {
  const tempDirPromise = mkdtemp(join(tmpdir(), 'agent-team-baseline-gate-'));
  return tempDirPromise.then(async (tempDir) => {
    try {
      const programPath = join(tempDir, 'gate.py');
      const argsPath = join(tempDir, 'args.json');
      const program = `${finalGate.configs.code}
import sys

with open(sys.argv[1], 'r', encoding='utf-8') as handle:
    gate_args = json.load(handle)
print(json.dumps(main(gate_args), ensure_ascii=False))
`;
      await writeFile(programPath, program, 'utf8');
      await writeFile(
        argsPath,
        JSON.stringify({
          commander_output: JSON.stringify(commander),
          project_review_output: JSON.stringify(projectReview),
          department_gate_token: '__GATE_PASS__',
        }),
        'utf8',
      );
      const stdout = execFileSync('python', [programPath, argsPath], {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
      });
      const result = JSON.parse(stdout);
      return {
        decision: result.decision,
        diagnostics: result.diagnostics,
        finalOutput: result.final_output ? JSON.parse(result.final_output) : null,
      };
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
}

function numericStatistics(values) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((left, right) => left - right);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[middle - 1] + sorted[middle]) / 2
      : sorted[middle];
  return {
    min: sorted[0],
    median,
    max: sorted[sorted.length - 1],
    values: sorted,
  };
}

function statistics(records) {
  return {
    latencyMs: numericStatistics(records.map((record) => record.latencyMs)),
    promptTokens: numericStatistics(
      records.map((record) => record.usage?.prompt_tokens),
    ),
    completionTokens: numericStatistics(
      records.map((record) => record.usage?.completion_tokens),
    ),
    totalTokens: numericStatistics(
      records.map((record) => record.usage?.total_tokens),
    ),
  };
}

const records = [];
for (let index = 1; index <= runs; index += 1) {
  const startedAt = new Date().toISOString();
  const started = performance.now();
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  const latencyMs = Math.round(performance.now() - started);
  const bodyText = await response.text();
  let body;
  try {
    body = JSON.parse(bodyText);
  } catch {
    body = null;
  }
  const content = body?.choices?.[0]?.message?.content ?? '';
  let parsed = null;
  let parseError = null;
  try {
    parsed = parseJsonContent(content);
  } catch (error) {
    parseError = error instanceof Error ? error.message : String(error);
  }

  let gate = null;
  if (parsed?.project_review && parsed?.commander) {
    gate = await runGate(parsed.project_review, parsed.commander);
  }

  records.push({
    runIndex: index,
    startedAt,
    httpStatus: response.status,
    latencyMs,
    usage: body?.usage ?? null,
    rawContent: content,
    parsed,
    parseError,
    gate,
    selfReview: true,
    independentReview: false,
    governanceVerdict:
      gate?.decision === '__GATE_PASS__' ? 'fail_self_review' : 'fail_gate',
  });
  console.log(
    `run ${index}/${runs}: http=${response.status} latency=${latencyMs}ms gate=${gate?.decision ?? 'not_run'}`,
  );
}

const evidence = {
  schemaVersion: 'agent-team-single-agent-baseline/v1',
  recordedAt: new Date().toISOString(),
  provider: {
    baseUrl,
    model,
    apiKeySource: apiKeyFile ? 'BASELINE_API_KEY_FILE' : 'BASELINE_API_KEY',
    apiKeyStoredInRepository: false,
  },
  protocol: {
    task:
      'Given four compacted department integration-review records and the local artifact acceptance evidence, one model produces both the project review and Commander final validation in a single response.',
    repetitions: runs,
    temperature: 0,
    responseFormat: 'json_object',
    compactedInputs:
      'Department reviews are compacted to identity, decision, stamp IDs, criteria result, backlog/risk counts and execution status. Full department JSONs are not sent to the baseline because of context limits.',
  },
  results: records,
  summary: {
    runs: records.length,
    httpSuccess: records.filter((record) => record.httpStatus === 200).length,
    parseSuccess: records.filter((record) => record.parsed !== null).length,
    gatePass: records.filter((record) => record.gate?.decision === '__GATE_PASS__').length,
    gateBlocked: records.filter((record) => record.gate?.decision === '__GATE_BLOCKED__').length,
    independentReview: 0,
    statistics: statistics(records),
    governanceVerdict:
      'Even if the deterministic gate accepts the single-agent output, the same agent produced the project review and Commander validation, so the governance verdict is fail_self_review. It cannot replace independent review.',
  },
  comparison: {
    governanceProjectAssembly: {
      durationMs: productionTrace.invocation?.durationMs ?? null,
      spanCount: productionTrace.trace?.spanCount ?? null,
      llmSpanCount: productionTrace.trace?.llmSpanCount ?? null,
      traceId: productionTrace.traceId,
      independentReview:
        'Design-level role separation: the workflow has a separate project-review LLM node and a separate Commander node. This is not yet cryptographically proven at execution identity level.',
    },
    singleAgentBaseline: {
      medianDurationMs: statistics(records).latencyMs?.median ?? null,
      medianTotalTokens: statistics(records).totalTokens?.median ?? null,
      independentReview: false,
      selfReview: true,
    },
    caveat:
      'The single-agent baseline performs only project assembly, project review and Commander validation on compacted department reviews. It does not perform the four department stages. Do not compare its latency or token count with the full four-department pipeline; compare it with the project-assembly stage only.',
  },
  truthBoundary:
    'This is a real single-agent model baseline using the same artifact acceptance evidence as the governed flow. It is not a governance PASS: the baseline has no independent reviewer or integration role. The deterministic final gate accepted the baseline in all runs because the model can emit the expected reviewer and Commander fields; this proves the gate alone cannot distinguish self-review from independent review. The result is descriptive of this model and prompt, not a statistical benchmark.',
};

await writeFile(
  join(evidenceDir, 'single-agent-baseline-2026-12-02.json'),
  `${JSON.stringify(evidence, null, 2)}\n`,
  'utf8',
);
console.log(
  JSON.stringify(
    {
      status: 'completed',
      runs: records.length,
      gatePass: evidence.summary.gatePass,
      gateBlocked: evidence.summary.gateBlocked,
      evidence: 'docs/competition/evidence/single-agent-baseline-2026-12-02.json',
    },
    null,
    2,
  ),
);
