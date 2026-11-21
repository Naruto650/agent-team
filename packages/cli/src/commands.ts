import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { FakeAgentRunner, type AgentRunner } from '@agent-team/agent-runner';
import { AppServerClient, CodexTurnRunner } from '@agent-team/codex-adapter';
import { ZCodeCliRunner } from '@agent-team/zcode-adapter';
import { EventLog, JsonProjectStore, WorkflowService, startEventServer } from '@agent-team/core';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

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
            });
            await service.recordReview('team', task.id, 'passed', 'team self-check');
          }

          const latest = await service.read();
          const departmentIds = [...new Set(latest?.tasks.map((task) => task.department) ?? [])];
          for (const department of departmentIds) {
            await service.recordReview('department', department, 'passed', 'department review');
            await service.recordIntegration('department', department, 'department integration');
          }
          await service.recordIntegration('project', 'all', 'project integration');
          await service.recordReview('final', 'project', 'passed', 'final review');
          const done = await service.completeWorkflow();
          io.write(`workflow done ${done.id}`);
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
      default:
        throw new Error(`unknown command: ${command ?? '(none)'}`);
    }
  } catch (error) {
    io.write(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}



