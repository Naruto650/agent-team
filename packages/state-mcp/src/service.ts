import { randomUUID } from 'node:crypto';
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JsonProjectStore, WorkflowService } from '@agent-team/core';
import { isPathInWriteScope } from '@agent-team/shared';

export interface EvidenceInput {
  workflowId: string;
  taskId: string;
  kind: 'changed-files' | 'test' | 'build' | 'screenshot' | 'trace' | 'decision';
  reference: string;
  summary: string;
}

export type EvidenceRecord = EvidenceInput & {
  evidenceId: string;
  createdAt: string;
};

export class StateMcpService {
  private readonly store: JsonProjectStore;
  private readonly workflow: WorkflowService;

  constructor(root: string) {
    this.store = new JsonProjectStore(root);
    this.workflow = new WorkflowService(this.store);
  }

  checkWriteScope(files: string[], writeScope: string[]) {
    const rejected = files.filter((file) => !isPathInWriteScope(file, writeScope));
    return { allowed: rejected.length === 0, rejected };
  }

  async getTaskPacket(taskId: string) {
    const state = await this.workflow.read();
    if (!state) throw new Error('workflow not found');
    return state.tasks.find((task) => task.id === taskId) ?? null;
  }

  async submitHandoff(taskId: string, handoff: Parameters<WorkflowService['completeTask']>[1]) {
    return this.workflow.completeTask(taskId, handoff);
  }

  async recordEvidence(input: EvidenceInput): Promise<EvidenceRecord> {
    const record = {
      evidenceId: `EV-${randomUUID()}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    await this.store.init();
    await appendFile(join(this.store.teamDir, 'evidence.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
    return record;
  }

  async readEvidence(): Promise<EvidenceRecord[]> {
    try {
      const content = await readFile(join(this.store.teamDir, 'evidence.jsonl'), 'utf8');
      return content
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line) as EvidenceRecord);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
  }

  async getGateStatus() {
    const state = await this.workflow.read();
    const reviews = state?.reviews ?? [];
    const integrations = state?.integrations ?? [];
    return {
      teamReview: reviews.some((item) => item.scope === 'team' && item.result === 'passed'),
      departmentReview: reviews.some((item) => item.scope === 'department' && item.result === 'passed'),
      finalReview: reviews.some((item) => item.scope === 'final' && item.result === 'passed'),
      departmentIntegration: integrations.some(
        (item) => item.scope === 'department' && item.result === 'completed',
      ),
      projectIntegration: integrations.some(
        (item) => item.scope === 'project' && item.result === 'completed',
      ),
      accepted: Boolean(state?.acceptedAt),
    };
  }
}
