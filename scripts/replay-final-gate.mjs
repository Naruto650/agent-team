import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const stagesDir = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/four-department-stages',
);
const definitionPath = join(stagesDir, 'project-assembly.json');
const acceptancePath = join(
  root,
  'docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json',
);
const outputPath = join(
  root,
  'docs/competition/evidence/artifact-acceptance/final-gate-replay-2026-12-02.json',
);

const definitionText = await readFile(definitionPath, 'utf8');
const definition = JSON.parse(definitionText);
const finalGate = definition.nodes.find(
  (node) => node.name === 'Project Final Deterministic Gate',
);
if (!finalGate?.configs?.code) {
  throw new Error('final gate node or code not found');
}

const commander = JSON.parse(
  await readFile(join(stagesDir, 'runs/project-assembly.json'), 'utf8'),
);
const acceptance = JSON.parse(await readFile(acceptancePath, 'utf8'));

const commanderInput = structuredClone(commander);
commanderInput.runtime_validation = acceptance.gateInputs.runtime_validation;
commanderInput.artifact_validation = acceptance.gateInputs.artifact_validation;
commanderInput.final_artifact_hash = acceptance.gateInputs.final_artifact_hash;
commanderInput.execution_status = acceptance.gateInputs.execution_status;

const projectReview = {
  stage: 'project_assembly_final_validation',
  decision: '__GATE_PASS__',
  reviewer_id: 'review.project.integration',
  project_integration_stamp_id: 'PIS-FOUR-DEPT-DEMO-1',
  input_project_artifact_stamp_id: 'PI-FOUR-DEPT-DEMO-1',
  department_inputs: {},
  criteria_all_passed: true,
  reasons: [],
  verification_backlog: [],
  unresolved_risks: [],
  execution_status: 'not_run',
};

const args = {
  commander_output: JSON.stringify(commanderInput),
  project_review_output: JSON.stringify(projectReview),
  department_gate_token: '__GATE_PASS__',
};

const tempDir = await mkdtemp(join(tmpdir(), 'agent-team-final-gate-'));
const programPath = join(tempDir, 'replay.py');
const argsPath = join(tempDir, 'args.json');
try {
  const program = `${finalGate.configs.code}
import sys

with open(sys.argv[1], 'r', encoding='utf-8') as handle:
    replay_args = json.load(handle)
print(json.dumps(main(replay_args), ensure_ascii=False))
`;
  await writeFile(programPath, program, 'utf8');
  await writeFile(argsPath, JSON.stringify(args), 'utf8');
  const stdout = execFileSync('python', [programPath, argsPath], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  const result = JSON.parse(stdout);
  const finalOutput = JSON.parse(result.final_output);
  if (result.decision !== '__GATE_PASS__') {
    throw new Error(`final gate replay did not pass: ${result.diagnostics}`);
  }
  if (
    finalOutput.runtime_validation !== acceptance.gateInputs.runtime_validation ||
    finalOutput.artifact_validation !== acceptance.gateInputs.artifact_validation ||
    finalOutput.final_artifact_hash !== acceptance.gateInputs.final_artifact_hash ||
    finalOutput.execution_status !== acceptance.gateInputs.execution_status
  ) {
    throw new Error('final gate replay output does not match the acceptance gate inputs');
  }

  const evidence = {
    schemaVersion: 'agent-team-final-gate-replay/v1',
    recordedAt: new Date().toISOString(),
    purpose:
      'Replay the updated deterministic final gate with real artifact acceptance values.',
    workflow: {
      name: definition.name,
      resourceId: definition.id,
      definitionFile: 'docs/competition/evidence/bounded-stage-execution/four-department-stages/project-assembly.json',
      definitionSha256: createHash('sha256').update(definitionText).digest('hex'),
      gateNode: finalGate.name,
      gateNodeId: finalGate.id,
    },
    acceptanceEvidence:
      'docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json',
    input: {
      commander: {
        stage: commanderInput.stage,
        commander_id: commanderInput.commander_id,
        decision: commanderInput.decision,
        reviewed_project_integration_stamp_id:
          commanderInput.reviewed_project_integration_stamp_id,
        validated_departments: commanderInput.validated_departments,
        topology_validation: commanderInput.topology_validation,
        runtime_validation: commanderInput.runtime_validation,
        artifact_validation: commanderInput.artifact_validation,
        final_artifact_hash: commanderInput.final_artifact_hash,
        execution_status: commanderInput.execution_status,
      },
      project_review: projectReview,
      department_gate_token: '__GATE_PASS__',
    },
    output: {
      decision: result.decision,
      diagnostics: result.diagnostics,
      final_output: finalOutput,
    },
    truthBoundary:
      'This is a local deterministic replay of the updated final gate using a real artifact hash and real local runtime/artifact validation values. It proves the gate accepts those values and preserves them. It does not prove that AgentArts deployed or executed the updated definition. The Commander input is derived from the historical design-level project assembly run; verification_backlog and unresolved_risks still describe that historical run and remain open.',
  };
  await writeFile(outputPath, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(
    JSON.stringify(
      {
        status: 'passed',
        finalArtifactHash: finalOutput.final_artifact_hash,
        definitionSha256: evidence.workflow.definitionSha256,
        evidence: 'docs/competition/evidence/artifact-acceptance/final-gate-replay-2026-12-02.json',
      },
      null,
      2,
    ),
  );
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
