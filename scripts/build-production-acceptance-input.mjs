import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const stagesDir = join(
  root,
  'docs/competition/evidence/bounded-stage-execution/four-department-stages',
);
const acceptancePath = join(
  root,
  'docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json',
);
const outputPath = join(stagesDir, 'runs/production-acceptance-input-2026-12-02.json');
const departments = ['beautification', 'development', 'quality', 'maintenance'];

const input = {};
for (const department of departments) {
  const review = JSON.parse(
    await readFile(join(stagesDir, 'runs', `${department}.json`), 'utf8'),
  );
  input[department] = {
    stage: review.stage,
    department_id: review.department_id,
    decision: review.decision,
    reviewer_id: review.reviewer_id,
    integration_stamp_id: review.integration_stamp_id,
    input_plan_stamp_ids: review.input_plan_stamp_ids,
    input_artifact_stamp_ids: review.input_artifact_stamp_ids,
    criteria_all_passed: review.criteria_all_passed,
    verification_backlog: review.verification_backlog,
    unresolved_risks: review.unresolved_risks,
    execution_status: review.execution_status,
  };
}

const acceptance = JSON.parse(await readFile(acceptancePath, 'utf8'));
input.artifact_acceptance = {
  artifact_name: acceptance.artifact.name,
  artifact_version: acceptance.artifact.version,
  runtime_validation: acceptance.gateInputs.runtime_validation,
  artifact_validation: acceptance.gateInputs.artifact_validation,
  final_artifact_hash: acceptance.gateInputs.final_artifact_hash,
  execution_status: acceptance.gateInputs.execution_status,
  source: 'docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json',
};

await writeFile(outputPath, `${JSON.stringify(input)}\n`, 'utf8');
console.log(
  JSON.stringify(
    {
      outputPath: 'docs/competition/evidence/bounded-stage-execution/four-department-stages/runs/production-acceptance-input-2026-12-02.json',
      bytes: Buffer.byteLength(JSON.stringify(input)),
      departments,
      artifactHash: input.artifact_acceptance.final_artifact_hash,
    },
    null,
    2,
  ),
);
