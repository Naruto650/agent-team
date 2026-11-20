import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { WorkflowEvent } from '../events/event-log.js';
import type { WorkflowRecord } from '../workflow/types.js';

export class JsonProjectStore {
  readonly teamDir: string;
  readonly workflowPath: string;
  readonly eventPath: string;

  constructor(private readonly projectRoot: string) {
    this.teamDir = join(projectRoot, '.team');
    this.workflowPath = join(this.teamDir, 'workflow.json');
    this.eventPath = join(this.teamDir, 'events.jsonl');
  }

  async init(): Promise<void> {
    await mkdir(this.teamDir, { recursive: true });
    await mkdir(join(this.teamDir, 'tasks'), { recursive: true });
    await mkdir(join(this.teamDir, 'handoffs'), { recursive: true });
    await mkdir(join(this.teamDir, 'reviews'), { recursive: true });
    await mkdir(join(this.teamDir, 'integrations'), { recursive: true });
    await mkdir(join(this.teamDir, 'logs'), { recursive: true });
  }

  async readWorkflow(): Promise<WorkflowRecord | null> {
    try {
      return JSON.parse(await readFile(this.workflowPath, 'utf8')) as WorkflowRecord;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  async writeWorkflow(workflow: WorkflowRecord): Promise<void> {
    await mkdir(dirname(this.workflowPath), { recursive: true });
    const tempPath = `${this.workflowPath}.${process.pid}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(workflow, null, 2)}\n`, 'utf8');
    await rename(tempPath, this.workflowPath);
  }

  async appendEvent(event: WorkflowEvent): Promise<void> {
    await mkdir(dirname(this.eventPath), { recursive: true });
    await appendFile(this.eventPath, `${JSON.stringify(event)}\n`, 'utf8');
  }

  async readEvents(): Promise<WorkflowEvent[]> {
    try {
      const content = await readFile(this.eventPath, 'utf8');
      return content
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .map((line) => JSON.parse(line) as WorkflowEvent);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  getTaskPath(taskId: string): string {
    return join(this.teamDir, 'tasks', `${taskId}.json`);
  }

  getHandoffPath(taskId: string): string {
    return join(this.teamDir, 'handoffs', `${taskId}.json`);
  }
}
