export interface ThreadMetadata {
  threadId: string;
  projectId: string | null;
  cwd: string;
}

export interface ThreadProjectRepairer {
  reassignProject(threadId: string, projectId: string): Promise<ThreadMetadata>;
}

export type ProjectGuardStatus = 'verified' | 'repaired';

export interface ProjectGuardResult {
  status: ProjectGuardStatus;
  metadata: ThreadMetadata;
}
