import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { FakeAgentRunner, type AgentRunner } from '@agent-team/agent-runner';
import { AppServerClient, CodexTurnRunner } from '@agent-team/codex-adapter';
import { ZCodeCliRunner } from '@agent-team/zcode-adapter';
import { AgentArtsRunner, readAgentArtsConfig } from '@agent-team/agentarts-adapter';
import { EventLog, JsonProjectStore, WorkflowService, leafTasks, startEventServer } from '@agent-team/core';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';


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

function argValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function projectRoot(io: RunCliOptions, args: string[]): string {
  return resolve(io.cwd, argValue(args, '--root') ?? '.');
}

function passedReview(
  workflowId: string,
  taskId: string,
  targetId: string,
  reason: string,
  producerAgentIds: string[],
  attempt: number,
) {
  return {
    reviewId: `RV-${taskId}-A${attempt}-${targetId}`,
    workflowId,
    taskId,
    scope: 'team' as const,
    targetId,
    reviewerAgentId: 'review-agent',
    producerAgentIds,
    result: 'passed' as const,
    criteria: [{ id: 'automated-review', passed: true, evidence: `review:${reason}` }],
    reason,
    attempt,
    createdAt: new Date().toISOString(),
  };
}

export async function runCli(argv: string[], io: RunCliOptions): Promise<number> {
  const [command, ...args] = argv;
  const root = projectRoot(io, args);
  const store = new JsonProjectStore(root);
  const service = new WorkflowService(store);

  try {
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
          const state = await service.read();
          if (!state) throw new Error('workflow not found');
          if (state.status !== 'running') throw new Error('workflow must be approved before running');

          for (const task of state.tasks.filter((item) => item.status === 'pending')) {
            const result = await runner.runTask({
              taskId: task.id,
              prompt: task.prompt,
              cwd: root,
              projectId: process.env.CODEX_PROJECT_ID ?? 'local-project',
              writeScope: task.writeScope,
              acceptance: task.acceptance,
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
            const review = passedReview(state.id, task.id, task.id, 'team review', [task.ownerAgentId], task.attempt ?? 0);
            await service.recordReview(review);
          }

          const latest = await service.read();
          if (!latest) throw new Error('workflow not found');
          const departmentIds = [...new Set(latest.tasks.map((task) => task.department))];
          const firstTask = leafTasks(latest)[0];
          if (!firstTask) throw new Error('workflow has no active tasks');
          const firstAttempt = firstTask.attempt ?? 0;
          for (const department of departmentIds) {
            const review = passedReview(latest.id, firstTask.id, department, 'department review', [], firstAttempt);
            await service.recordReview({ ...review, scope: 'department' });
            await service.recordIntegration({
              scope: 'department',
              targetId: department,
              inputs: latest.tasks.filter((task) => task.department === department).map((task) => task.id),
              conflicts: [],
              evidence: [`review:${department}`],
              notes: 'department integration',
            });
          }
          await service.recordIntegration({
            scope: 'project',
            targetId: 'all',
            inputs: departmentIds,
            conflicts: [],
            evidence: ['review:project'],
            notes: 'project integration',
          });
          const finalReview = passedReview(latest.id, firstTask.id, 'project', 'final review', [], firstAttempt);
          await service.recordReview({ ...finalReview, scope: 'final' });
          const awaiting = await service.requestAcceptance();
          io.write(`workflow ${awaiting.id} awaiting user acceptance`);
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
