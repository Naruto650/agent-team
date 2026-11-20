import path from 'node:path';
import type {
  ProjectGuardResult,
  ThreadMetadata,
  ThreadProjectRepairer,
} from './types.js';

export interface ProjectGuardContext {
  projectId: string;
  projectRoot: string;
  anchorThreadId: string;
}

export class ProjectGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProjectGuardError';
  }
}

export function isCwdInsideProject(projectRoot: string, cwd: string): boolean {
  const root = path.resolve(projectRoot);
  const target = path.resolve(cwd);
  const relative = path.relative(root, target);

  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

export async function verifyProjectMembership(
  context: ProjectGuardContext,
  metadata: ThreadMetadata,
  repairer: ThreadProjectRepairer,
): Promise<ProjectGuardResult> {
  if (!isCwdInsideProject(context.projectRoot, metadata.cwd)) {
    throw new ProjectGuardError('outside project root');
  }

  if (metadata.projectId === context.projectId) {
    return { status: 'verified', metadata };
  }

  const repaired = await repairer.reassignProject(metadata.threadId, context.projectId);

  if (repaired.projectId !== context.projectId) {
    throw new ProjectGuardError('repair failed: project id still mismatched');
  }

  if (!isCwdInsideProject(context.projectRoot, repaired.cwd)) {
    throw new ProjectGuardError('repair failed: cwd outside project root');
  }

  return { status: 'repaired', metadata: repaired };
}
