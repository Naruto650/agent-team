import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface WorkflowEvent {
  eventId: string;
  type: string;
  ts: string;
  workflowId: string;
  payload: Record<string, unknown>;
}

export class EventLog {
  private initialized = false;

  constructor(private readonly filePath: string) {}

  async append(event: WorkflowEvent): Promise<void> {
    await this.ensureDirectory();
    await appendFile(this.filePath, `${JSON.stringify(event)}\n`, 'utf8');
  }

  async readAll(): Promise<WorkflowEvent[]> {
    let content: string;

    try {
      content = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw error;
    }

    return content
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line, index) => {
        try {
          return JSON.parse(line) as WorkflowEvent;
        } catch {
          throw new Error(`Invalid JSON in event log at line ${index + 1}`);
        }
      });
  }

  async readAfter(lastEventId?: string): Promise<WorkflowEvent[]> {
    const events = await this.readAll();

    if (!lastEventId) {
      return events;
    }

    const index = events.findIndex((event) => event.eventId === lastEventId);
    return index === -1 ? events : events.slice(index + 1);
  }

  private async ensureDirectory(): Promise<void> {
    if (this.initialized) {
      return;
    }

    await mkdir(dirname(this.filePath), { recursive: true });
    this.initialized = true;
  }
}
