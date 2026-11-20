import type { AgentResult, AgentRunner, AgentTask } from '@agent-team/agent-runner';
import type { AppServerClient } from './app-server-client.js';

interface ThreadStartResult {
  thread: { id: string };
}

interface TurnItem {
  type: string;
  text?: string;
}

interface TurnRecord {
  id: string;
  status: string;
  items: TurnItem[];
}

interface TurnStartResult {
  turn: TurnRecord;
}

interface TurnCompletedParams {
  threadId: string;
  turn: TurnRecord;
}

export interface CodexTurnRunnerOptions {
  timeoutMs?: number;
}

export class CodexTurnRunner implements AgentRunner {
  constructor(
    private readonly client: AppServerClient,
    private readonly options: CodexTurnRunnerOptions = {},
  ) {}

  async runTask(task: AgentTask): Promise<AgentResult> {
    const started = await this.client.request<ThreadStartResult>('thread/start', {
      cwd: task.cwd,
      projectId: task.projectId,
      approvalPolicy: 'never',
      sandbox: 'workspace-write',
      baseInstructions: [
        'You are a team worker in Agent Team.',
        'Work only inside the assigned write scope.',
        'Do not ask the user questions.',
        'Report the completed work, evidence, and risks in the final message.',
      ].join('\n'),
    });

    const threadId = started.thread.id;
    const completion = this.client.waitForNotification(
      'turn/completed',
      (params) => (params as TurnCompletedParams).threadId === threadId,
      this.options.timeoutMs,
    ) as Promise<TurnCompletedParams>;

    const turnStart = await this.client.request<TurnStartResult>('turn/start', {
      threadId,
      input: [{ type: 'text', text: task.prompt, text_elements: [] }],
    });

    let turn = turnStart.turn;
    if (turn.status === 'inProgress') {
      turn = (await completion).turn;
    }

    const agentMessages = turn.items
      .filter((item) => item.type === 'agentMessage' && typeof item.text === 'string')
      .map((item) => item.text as string);

    return {
      taskId: task.taskId,
      status: turn.status === 'completed' ? 'completed' : 'failed',
      summary: agentMessages.at(-1) ?? `Codex turn ${turn.status}`,
      changedFiles: [],
      evidence: [`thread:${threadId}`],
      decisions: [],
      risks: turn.status === 'completed' ? [] : [`Codex turn ended with ${turn.status}`],
      threadId,
    };
  }
}


