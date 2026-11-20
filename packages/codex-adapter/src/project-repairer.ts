import type { AppServerClient } from './app-server-client.js';

export interface ThreadMetadata {
  threadId: string;
  projectId: string | null;
  cwd: string;
}

export interface ThreadProjectRepairer {
  reassignProject(threadId: string, projectId: string): Promise<ThreadMetadata>;
}

interface ThreadReadResult {
  thread: {
    id: string;
    projectId: string | null;
    cwd: string;
  };
}

export async function readThreadMetadata(
  client: AppServerClient,
  threadId: string,
): Promise<ThreadMetadata> {
  const result = await client.request<ThreadReadResult>('thread/read', {
    threadId,
    includeTurns: false,
  });

  return {
    threadId: result.thread.id,
    projectId: result.thread.projectId,
    cwd: result.thread.cwd,
  };
}

export function createCodexProjectRepairer(client: AppServerClient): ThreadProjectRepairer {
  return {
    async reassignProject(threadId, projectId) {
      await client.request('thread/metadata/update', { threadId, projectId });
      return readThreadMetadata(client, threadId);
    },
  };
}
