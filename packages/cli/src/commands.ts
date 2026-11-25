import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { FakeAgentRunner, type AgentRunner } from '@agent-team/agent-runner';
import { AppServerClient, CodexTurnRunner } from '@agent-team/codex-adapter';
import { ZCodeCliRunner } from '@agent-team/zcode-adapter';
import { AgentArtsRunner, readAgentArtsConfig } from '@agent-team/agentarts-adapter';
import {
  EventLog,
  JsonProjectStore,
  WorkflowService,
  calculateCompetitionMetrics,
  leafTasks,
  startEventServer,
  type WorkflowRecord,
  type WorkflowTask,
} from '@agent-team/core';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { runV2CliCommand } from './v2-commands.js';

function openDashboardWindow(url: string): boolean {
  const candidates = [
    process.env.EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ].filter((value): value is string => Boolean(value));
  const executable = candidates.find((candidate) => existsSync(candidate));
  if (!executable) return false;

  const child = spawn(executable, [`--app=${url}`, '--window-size=1440,960'], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  return true;
}

export interface CliIO {
  cwd: string;
  write(value: string): void;
}

export interface RunCliOptions extends CliIO {
  runner?: AgentRunner;
}

type ReviewDecisionInput = Parameters<WorkflowService['recordReview']>[0];
type ReviewScope = ReviewDecisionInput['scope'];

interface DemoReviewFixture {
  reviewId?: string;
  result: 'passed' | 'failed';
  criteria: Array<{ id: string; passed: boolean; evidence: string }>;
  reworkOwner?: string;
  reworkInstruction?: string;
}

const DEMO_REVIEW_TIMESTAMP = '2026-11-24T13:00:00+08:00';
const DETERMINISTIC_PREFIX = 'deterministic-regression:';

function argValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function projectRoot(io: RunCliOptions, args: string[]): string {
  return resolve(io.cwd, argValue(args, '--root') ?? '.');
}

function splitCsv(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

async function executePendingTasks(
  service: WorkflowService,
  runner: AgentRunner,
  root: string,
): Promise<WorkflowRecord> {
  const state = await service.read();
  if (!state) throw new Error('workflow not found');
  if (state.status !== 'running' && state.status !== 'reviewing') {
    throw new Error(`workflow status ${state.status} cannot execute tasks`);
  }

  for (const task of state.tasks.filter((item) => item.status === 'pending')) {
    const result = await runner.runTask({
      taskId: task.id,
      workflowId: state.id,
      ownerAgentId: task.ownerAgentId,
      prompt: task.prompt,
      cwd: root,
      projectId: process.env.CODEX_PROJECT_ID ?? 'local-project',
      writeScope: task.writeScope,
      acceptance: task.acceptance,
      contracts: task.contracts,
      evidenceRequirements: task.evidenceRequired,
    });
    await service.completeTask(task.id, {
      taskId: result.taskId,
      status: result.status,
      summary: result.summary,
      changedFiles: result.changedFiles,
      evidence: result.evidence,
      decisions: result.decisions,
      risks: result.risks,
      ...(result.agentArts ? { agentArts: result.agentArts } : {}),
    });
  }

  const latest = await service.read();
  if (!latest) throw new Error('workflow not found');
  if (latest.tasks.some((task) => task.status === 'pending')) {
    throw new Error('pending tasks remain after execution');
  }
  if (latest.tasks.some((task) => !task.handoff)) {
    throw new Error('every executed task must have a handoff');
  }
  return latest;
}

function parseDemoReviewFixture(value: unknown, filename: string): DemoReviewFixture {
  if (!value || typeof value !== 'object') {
    throw new Error(`${filename} must contain an object`);
  }
  const record = value as Record<string, unknown>;
  if (typeof record.passed !== 'boolean') {
    throw new Error(`${filename} requires a boolean passed field`);
  }
  if (!Array.isArray(record.criteria) || record.criteria.length === 0) {
    throw new Error(`${filename} requires non-empty criteria`);
  }

  const criteria = record.criteria.map((criterion, index) => {
    if (!criterion || typeof criterion !== 'object') {
      throw new Error(`${filename} criterion ${index + 1} must be an object`);
    }
    const item = criterion as Record<string, unknown>;
    if (typeof item.id !== 'string' || typeof item.passed !== 'boolean' || typeof item.evidence !== 'string') {
      throw new Error(`${filename} criterion ${index + 1} requires id, passed and evidence`);
    }
    return { id: item.id, passed: item.passed, evidence: item.evidence };
  });

  return {
    ...(typeof record.review_id === 'string' ? { reviewId: record.review_id } : {}),
    result: record.passed ? 'passed' : 'failed',
    criteria,
    ...(typeof record.rework_owner === 'string' ? { reworkOwner: record.rework_owner } : {}),
    ...(typeof record.rework_instruction === 'string' ? { reworkInstruction: record.rework_instruction } : {}),
  };
}

async function loadDemoReviewFixture(
  filename: string,
  fallback: DemoReviewFixture,
  directory: 'agentarts' | 'competition' = 'agentarts',
): Promise<{ fixture: DemoReviewFixture; fromFile: boolean }> {
  const path = join(process.cwd(), 'examples', directory, filename);
  try {
    return {
      fixture: parseDemoReviewFixture(JSON.parse(await readFile(path, 'utf8')), path),
      fromFile: true,
    };
  } catch (error) {
    if (error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { fixture: fallback, fromFile: false };
    }
    throw error;
  }
}

function deterministicEvidence(value: string): string {
  return value.startsWith(DETERMINISTIC_PREFIX) ? value : `${DETERMINISTIC_PREFIX}${value}`;
}

function demoReview(
  workflow: WorkflowRecord,
  task: WorkflowTask,
  fixture: DemoReviewFixture,
  reviewId: string,
  scope: ReviewScope,
  targetId: string,
  reason: string,
): ReviewDecisionInput {
  return {
    reviewId,
    workflowId: workflow.id,
    taskId: task.id,
    scope,
    targetId,
    reviewerAgentId: 'deterministic-review-agent',
    producerAgentIds: [task.ownerAgentId],
    result: fixture.result,
    criteria: fixture.criteria.map((criterion) => ({
      id: criterion.id,
      passed: criterion.passed,
      evidence: deterministicEvidence(criterion.evidence),
    })),
    reason,
    ...(fixture.result === 'failed'
      ? {
          reworkOwner: fixture.reworkOwner ?? task.ownerAgentId,
          reworkInstruction: fixture.reworkInstruction ?? 'Fix the deterministic regression fixture failure.',
        }
      : {}),
    attempt: task.attempt ?? 0,
    createdAt: DEMO_REVIEW_TIMESTAMP,
  };
}

export async function runCli(argv: string[], io: RunCliOptions): Promise<number> {
  const [command, ...args] = argv;
  const root = projectRoot(io, args);
  const store = new JsonProjectStore(root);
  const service = new WorkflowService(store);

  try {
    const v2ExitCode = await runV2CliCommand(command, args, root, io);
    if (v2ExitCode !== undefined) return v2ExitCode;
    switch (command) {
      case 'init': {
        await store.init();
        io.write(`initialized ${join(root, '.team')}`);
        return 0;
      }
      case 'plan': {
        const file = argValue(args, '--file');
        if (!file) throw new Error('--file is required');
        const payload = JSON.parse(await readFile(resolve(io.cwd, file), 'utf8')) as {
          goal: string;
          plan: Parameters<WorkflowService['createWorkflow']>[1];
        };
        const workflow = await service.createWorkflow(payload.goal, payload.plan);
        io.write(`workflow ${workflow.id} created with status ${workflow.status}`);
        return 0;
      }
      case 'approve': {
        const workflow = await service.approveWorkflow();
        io.write(`workflow ${workflow.id} approved with status ${workflow.status}`);
        return 0;
      }
      case 'run': {
        const runnerName = argValue(args, '--runner') ?? 'fake';
        let client: AppServerClient | undefined;
        let runner: AgentRunner;

        if (io.runner) {
          runner = io.runner;
        } else if (runnerName === 'fake') {
          runner = new FakeAgentRunner();
        } else if (runnerName === 'codex') {
          const projectId = process.env.CODEX_PROJECT_ID;
          if (!projectId) throw new Error('CODEX_PROJECT_ID is required for the codex runner');
          client = new AppServerClient({ command: 'codex', args: ['app-server', '--listen', 'stdio://'] });
          await client.start();
          runner = new CodexTurnRunner(client);
        } else if (runnerName === 'agentarts') {
          const config = await readAgentArtsConfig(root);
          if (!process.env[config.apiKeyEnv]) {
            throw new Error(`${config.apiKeyEnv} is required for the agentarts runner`);
          }
          runner = new AgentArtsRunner(config);
        } else if (runnerName === 'zcode') {
          const exe = process.env.ZCODE_EXE;
          const cjs = process.env.ZCODE_CJS;
          if (!exe || !cjs) {
            throw new Error('ZCODE_EXE and ZCODE_CJS are required for the zcode runner');
          }
          runner = new ZCodeCliRunner({ exe, cjs });
        } else {
          throw new Error(`unknown runner: ${runnerName}`);
        }

        try {
          const workflow = await executePendingTasks(service, runner, root);
          io.write(`workflow ${workflow.id} status ${workflow.status}`);
          if (runnerName === 'fake' && !io.runner) {
            io.write('deterministic regression evidence only; not real AgentArts execution evidence');
          }
          return 0;
        } finally {
          if (client) {
            await Promise.race([
              client.close(),
              new Promise<void>((resolveClose) => setTimeout(resolveClose, 1_500)),
            ]);
          }
        }
      }
      case 'review': {
        const file = argValue(args, '--file');
        if (!file) throw new Error('--file is required');
        const decision = JSON.parse(await readFile(resolve(io.cwd, file), 'utf8')) as ReviewDecisionInput;
        const workflow = await service.recordReview(decision);
        io.write(`review ${decision.reviewId} recorded; status ${workflow.status}`);
        return 0;
      }
      case 'integrate': {
        const scope = argValue(args, '--scope');
        const target = argValue(args, '--target');
        const inputs = argValue(args, '--inputs');
        const evidence = argValue(args, '--evidence');
        if (!scope || !target || !inputs || !evidence) {
          throw new Error('--scope, --target, --inputs and --evidence are required');
        }
        if (scope !== 'department' && scope !== 'project') {
          throw new Error('--scope must be department or project');
        }
        const integrationInputs = splitCsv(inputs);
        const integrationEvidence = splitCsv(evidence);
        if (integrationInputs.length === 0 || integrationEvidence.length === 0) {
          throw new Error('--inputs and --evidence must contain at least one value');
        }
        const workflow = await service.recordIntegration({
          scope,
          targetId: target,
          inputs: integrationInputs,
          conflicts: [],
          evidence: integrationEvidence,
          notes: `integration ${scope}:${target}`,
        });
        io.write(`integration ${scope}:${target} recorded; status ${workflow.status}`);
        return 0;
      }
      case 'request-acceptance': {
        const workflow = await service.requestAcceptance();
        io.write(`workflow ${workflow.id} awaiting user acceptance`);
        return 0;
      }
      case 'accept': {
        const result = argValue(args, '--result');
        const notes = argValue(args, '--notes');
        if (result !== 'accepted' && result !== 'rejected') {
          throw new Error('--result must be accepted or rejected');
        }
        if (!notes) throw new Error('--notes is required');
        const workflow = await service.acceptWorkflow(result, notes);
        io.write(`workflow ${workflow.id} ${workflow.status}`);
        return 0;
      }
      case 'demo': {
        io.write('demo mode: deterministic regression evidence only; not real AgentArts execution evidence');
        let workflow = await service.read();
        if (!workflow) throw new Error('workflow not found');
        if (workflow.status === 'done') {
          io.write(`workflow ${workflow.id} already done`);
          return 0;
        }

        if (workflow.status === 'running') {
          workflow = await executePendingTasks(service, new FakeAgentRunner(), root);
          io.write(`run ${workflow.id} executed; status ${workflow.status}`);
        }
        if (workflow.status !== 'reviewing') {
          throw new Error(`demo requires a reviewing workflow, received ${workflow.status}`);
        }

        let activeTask = leafTasks(workflow)[0];
        if (!activeTask) throw new Error('workflow has no active tasks');
        const failed = await loadDemoReviewFixture('review-fail-design.json', {
          reviewId: 'RV-DEMO-TEAM-FAIL',
          result: 'failed',
          criteria: [{
            id: 'deterministic-regression',
            passed: false,
            evidence: 'fixture review intentionally fails before rework',
          }],
          reworkOwner: activeTask.ownerAgentId,
          reworkInstruction: 'Fix the deterministic regression fixture failure.',
        }, 'competition');
        if (!failed.fromFile) {
          io.write('review-fail-design.json not found; using deterministic inline fixture');
        }

        const failedTaskId = activeTask.id;
        const failedAttempt = activeTask.attempt ?? 0;
        const failedDecision = demoReview(
          workflow,
          activeTask,
          failed.fixture,
          failed.fixture.reviewId ?? 'RV-DEMO-TEAM-FAIL',
          'team',
          activeTask.id,
          'deterministic regression fixture failed before rework',
        );
        workflow = await service.recordReview(failedDecision);
        io.write(`review ${failedDecision.reviewId} failed; status ${workflow.status}`);
        if (workflow.status === 'blocked') throw new Error('demo retry budget exhausted');

        const reworkTaskId = workflow.tasks.find((task) =>
          task.reworkOf === failedTaskId && task.attempt === failedAttempt + 1)?.id;
        if (!reworkTaskId) throw new Error('failed review did not create a rework task');

        workflow = await executePendingTasks(service, new FakeAgentRunner(), root);
        io.write(`rework executed; status ${workflow.status}`);

        const reviewedTask = workflow.tasks.find((task) => task.id === reworkTaskId && task.status === 'completed');
        if (!reviewedTask) throw new Error(`rework task ${reworkTaskId} was not completed`);
        activeTask = reviewedTask;
        const passed = await loadDemoReviewFixture('review-pass.json', {
          reviewId: 'RV-DEMO-TEAM-PASS',
          result: 'passed',
          criteria: [{
            id: 'deterministic-regression',
            passed: true,
            evidence: 'fixture review passes after rework',
          }],
        });
        if (!passed.fromFile) {
          io.write('review-pass.json not found; using deterministic inline fixture');
        }

        const teamDecision = demoReview(
          workflow,
          activeTask,
          passed.fixture,
          passed.fixture.reviewId ?? 'RV-DEMO-TEAM-PASS',
          'team',
          activeTask.id,
          'deterministic regression fixture passed after rework',
        );
        workflow = await service.recordReview(teamDecision);
        io.write(`review ${teamDecision.reviewId} passed; status ${workflow.status}`);

        const departmentDecision = demoReview(
          workflow,
          activeTask,
          passed.fixture,
          'RV-DEMO-DEPARTMENT-PASS',
          'department',
          activeTask.department,
          'deterministic regression department review passed',
        );
        workflow = await service.recordReview(departmentDecision);
        io.write(`review ${departmentDecision.reviewId} passed; status ${workflow.status}`);

        for (const department of workflow.plan.departments) {
          workflow = await service.recordIntegration({
            scope: 'department',
            targetId: department.id,
            inputs: workflow.tasks.filter((task) => task.department === department.id).map((task) => task.id),
            conflicts: [],
            evidence: [`${DETERMINISTIC_PREFIX}department:${department.id}`],
            notes: `deterministic regression integration department:${department.id}`,
          });
          io.write(`integration department:${department.id} recorded; status ${workflow.status}`);
        }

        const departmentIds = workflow.plan.departments.map((department) => department.id);
        workflow = await service.recordIntegration({
          scope: 'project',
          targetId: 'all',
          inputs: departmentIds,
          conflicts: [],
          evidence: [`${DETERMINISTIC_PREFIX}project:all`],
          notes: 'deterministic regression integration project:all',
        });
        io.write(`integration project:all recorded; status ${workflow.status}`);

        const finalDecision = demoReview(
          workflow,
          activeTask,
          passed.fixture,
          'RV-DEMO-FINAL-PASS',
          'final',
          'project',
          'deterministic regression final review passed',
        );
        workflow = await service.recordReview(finalDecision);
        io.write(`review ${finalDecision.reviewId} passed; status ${workflow.status}`);

        workflow = await service.requestAcceptance();
        io.write(`workflow ${workflow.id} awaiting user acceptance`);
        workflow = await service.acceptWorkflow('accepted', 'deterministic competition demo accepted');
        io.write(`workflow ${workflow.id} ${workflow.status}`);
        return 0;
      }
      case 'agentarts': {
        if (args[0] !== 'check') throw new Error('unknown agentarts command');
        const config = await readAgentArtsConfig(root);
        const apiKey = process.env[config.apiKeyEnv];
        if (!apiKey) throw new Error(`${config.apiKeyEnv} is required`);
        io.write(`AgentArts config valid for ${config.baseUrl}${config.invocationPath}`);
        return 0;
      }
      case 'status': {
        const state = await service.read();
        if (!state) throw new Error('workflow not found');
        io.write(JSON.stringify(state, null, 2));
        return 0;
      }
      case 'metrics': {
        const workflow = await service.read();
        if (!workflow) throw new Error('workflow not found');
        io.write(JSON.stringify(calculateCompetitionMetrics(workflow), null, 2));
        return 0;
      }
      case 'verify': {
        const state = await service.read();
        if (!state || state.status !== 'done') throw new Error('workflow is not done');
        io.write('workflow verified');
        return 0;
      }
      case 'dashboard': {
        const state = await service.read();
        if (!state) throw new Error('workflow not found');
        const token = randomBytes(18).toString('hex');
        const dashboardDir = fileURLToPath(new URL('../../../apps/dashboard', import.meta.url));
        const server = await startEventServer({
          eventLog: new EventLog(store.eventPath),
          token,
          dashboardDir,
          snapshotProvider: async () => {
            const current = await service.read();
            return {
              workflow: current,
              tasks: current?.tasks ?? [],
              events: await store.readEvents(),
            };
          },
        });
        const dashboardUrl = `${server.url}/dashboard?workflowId=${encodeURIComponent(state.id)}&token=${token}`;
        io.write(`dashboard ${dashboardUrl}`);
        if (!args.includes('--no-open')) {
          const opened = openDashboardWindow(dashboardUrl);
          io.write(opened ? 'dashboard window opened' : 'open the URL above in a browser');
        }
        io.write('press Ctrl+C to stop the dashboard');
        await new Promise<void>((resolveClose) => {
          process.once('SIGINT', () => resolveClose());
        });
        await server.close();
        return 0;
      }
      default:
        throw new Error(`unknown command: ${command ?? '(none)'}`);
    }
  } catch (error) {
    io.write(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}
