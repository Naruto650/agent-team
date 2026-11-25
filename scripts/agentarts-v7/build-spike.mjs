import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const GATE_TOKENS = Object.freeze([
  '__GATE_PASS__',
  '__GATE_RETRY__',
  '__GATE_BLOCKED__',
  '__GATE_INVALID__',
]);

export function buildSpikeDsl() {
  return {
    schemaVersion: 'agentarts-workflow-dsl/v1',
    kind: 'capability-spike',
    workflow: {
      name: 'AgentTeam-V7-Capability-Spike',
      description: 'Verify Code, Loop, Variable, Subworkflow, MCP/HTTP and fixed Branch gate tokens.',
    },
    truthBoundary: {
      localBuild: 'structural-validation-only',
      consoleDraft: 'not-runtime-evidence',
      invocationRequiredForCapabilityVerification: true,
    },
    inputs: [
      { name: 'query', type: 'string', required: true },
      { name: 'task_packet_json', type: 'json-string', required: true },
      { name: 'session_id', type: 'string', required: true },
    ],
    nodes: [
      { id: 'start', type: 'start', title: 'V7 Spike Start', config: { inputs: ['query', 'task_packet_json', 'session_id'] } },
      { id: 'init_variables', type: 'variable', title: 'Initialize attempts and evidence refs', config: { attempt: 1, integrationAttempt: 1, lastStampId: null } },
      { id: 'governance_mcp', type: 'mcp', title: 'V2 governance probe', config: { tool: 'validate_stamp', required: false, fallback: 'http' } },
      { id: 'gate_code', type: 'code', title: 'Validate gate evidence', config: { outputs: [...GATE_TOKENS], failClosed: true } },
      { id: 'gate_branch', type: 'branch', title: 'Route fixed gate token', config: { operand: 'gate_code.gate_token', conditions: [...GATE_TOKENS] } },
      { id: 'review_subworkflow', type: 'subworkflow', title: 'Shared Review capability', config: { workflow: 'AgentTeam-V7-Review-Control', mode: 'probe' } },
      { id: 'bounded_rework_loop', type: 'loop', title: 'Bounded rework', config: { maxIterations: 'task.retryBudget', on: '__GATE_RETRY__', returnTo: 'review_subworkflow' } },
      { id: 'commander_review', type: 'subworkflow', title: 'Commander adjudication path', config: { workflow: 'AgentTeam-V7-Commander-Review', mode: 'probe' } },
      { id: 'archive_probe', type: 'code', title: 'Archive capability evidence', config: { include: ['node_calls', 'variables', 'loop_iterations', 'mcp_result', 'branch_token'] } },
      { id: 'end', type: 'end', title: 'Spike End', config: { outputs: ['gate_token', 'attempt', 'integrationAttempt', 'trace_ref'] } },
    ],
    edges: [
      { from: 'start', to: 'init_variables' },
      { from: 'init_variables', to: 'governance_mcp' },
      { from: 'governance_mcp', to: 'gate_code' },
      { from: 'gate_code', to: 'gate_branch' },
      { from: 'gate_branch', to: 'review_subworkflow', when: '__GATE_PASS__' },
      { from: 'gate_branch', to: 'bounded_rework_loop', when: '__GATE_RETRY__' },
      { from: 'gate_branch', to: 'commander_review', when: '__GATE_BLOCKED__' },
      { from: 'gate_branch', to: 'end', when: '__GATE_INVALID__' },
      { from: 'review_subworkflow', to: 'archive_probe', when: '__GATE_PASS__' },
      { from: 'bounded_rework_loop', to: 'review_subworkflow', when: '__GATE_RETRY__' },
      { from: 'commander_review', to: 'archive_probe', when: 'adjudication_recorded' },
      { from: 'archive_probe', to: 'end' },
    ],
  };
}

export async function writeSpikeDsl(outputPath) {
  const dsl = buildSpikeDsl();
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(dsl, null, 2)}\n`, 'utf8');
  return outputPath;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isEntrypoint) {
  const output = await writeSpikeDsl(
    resolve('docs/competition/evidence/agentarts-v7-spike-dsl.json'),
  );
  console.log(output);
}
