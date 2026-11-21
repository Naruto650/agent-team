import { spawn } from 'node:child_process';
import type { AgentResult, AgentRunner, AgentTask } from '@agent-team/agent-runner';

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type CommandExecutor = (
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; timeoutMs: number },
) => Promise<CommandResult>;

export interface ZCodeCliRunnerOptions {
  exe: string;
  cjs: string;
  exec?: CommandExecutor;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

interface ZCodeJsonResponse {
  sessionId?: string;
  turnId?: string;
  response?: string;
  usage?: { totalTokens?: number };
}

function buildPrompt(task: AgentTask): string {
  return [
    'You are a ZCode worker in Agent Team.',
    `Task ID: ${task.taskId}`,
    task.prompt,
    `Write scope: ${task.writeScope.join(', ')}`,
    `Acceptance: ${task.acceptance.join('; ')}`,
    'Do not ask the user questions.',
    'Do not work outside the write scope.',
    'Finish the task and report the result.',
  ].join('\n');
}

function parseJsonResponse(stdout: string): ZCodeJsonResponse {
  const start = stdout.indexOf('{');
  const end = stdout.lastIndexOf('}');
  if (start === -1 || end < start) {
    throw new Error('ZCode did not return JSON');
  }
  return JSON.parse(stdout.slice(start, end + 1)) as ZCodeJsonResponse;
}

export class ZCodeCliRunner implements AgentRunner {
  private readonly exec: CommandExecutor;
  private readonly timeoutMs: number;
  private readonly env: NodeJS.ProcessEnv;

  constructor(private readonly options: ZCodeCliRunnerOptions) {
    this.exec = options.exec ?? executeProcess;
    this.timeoutMs = options.timeoutMs ?? 180_000;
    this.env = options.env ?? process.env;
  }

  async runTask(task: AgentTask): Promise<AgentResult> {
    const args = [
      this.options.cjs,
      '-p',
      buildPrompt(task),
      '--json',
      '--no-color',
      '--cwd',
      task.cwd,
      '--mode',
      'yolo',
      '--surface',
      'terminal',
    ];

    const result = await this.exec(this.options.exe, args, {
      cwd: task.cwd,
      env: { ...this.env, ELECTRON_RUN_AS_NODE: '1' },
      timeoutMs: this.timeoutMs,
    });

    if (result.exitCode !== 0) {
      throw new Error(result.stderr.trim() || `ZCode exited with code ${result.exitCode}`);
    }

    const payload = parseJsonResponse(result.stdout);
    return {
      taskId: task.taskId,
      status: 'completed',
      summary: payload.response ?? 'ZCode completed the task',
      changedFiles: [],
      evidence: [
        ...(payload.sessionId ? [`zcode-session:${payload.sessionId}`] : []),
        ...(payload.turnId ? [`zcode-turn:${payload.turnId}`] : []),
      ],
      decisions: [],
      risks: [],
      ...(payload.sessionId ? { threadId: payload.sessionId } : {}),
    };
  }
}

function executeProcess(
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; timeoutMs: number },
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      reject(new Error(`ZCode timed out after ${options.timeoutMs}ms`));
    }, options.timeoutMs);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => { stdout += chunk; });
    child.stderr.on('data', (chunk: string) => { stderr += chunk; });
    child.on('error', (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}
