import { describe, expect, it, vi } from 'vitest';
import { verifyProjectMembership } from '../src/project-guard/index.js';

const context = {
  projectId: 'p1',
  projectRoot: 'F:/workspace/project',
  anchorThreadId: 't-root',
};

describe('ProjectGuard', () => {
  it('accepts a matching project and cwd', async () => {
    const result = await verifyProjectMembership(context, {
      threadId: 't1',
      projectId: 'p1',
      cwd: 'F:/workspace/project/src',
    }, { reassignProject: vi.fn() });

    expect(result.status).toBe('verified');
  });

  it('repairs a missing project id', async () => {
    const reassignProject = vi.fn().mockResolvedValue({
      threadId: 't1',
      projectId: 'p1',
      cwd: 'F:/workspace/project/src',
    });

    const result = await verifyProjectMembership(context, {
      threadId: 't1',
      projectId: null,
      cwd: 'F:/workspace/project/src',
    }, { reassignProject });

    expect(result.status).toBe('repaired');
    expect(reassignProject).toHaveBeenCalledWith('t1', 'p1');
  });

  it('rejects a thread outside the project root', async () => {
    await expect(verifyProjectMembership(context, {
      threadId: 't1',
      projectId: 'p1',
      cwd: 'F:/other/project',
    }, { reassignProject: vi.fn() })).rejects.toThrow('outside project root');
  });

  it('fails if repair still returns a wrong project', async () => {
    await expect(verifyProjectMembership(context, {
      threadId: 't1',
      projectId: null,
      cwd: 'F:/workspace/project/src',
    }, {
      reassignProject: vi.fn().mockResolvedValue({
        threadId: 't1',
        projectId: 'p2',
        cwd: 'F:/workspace/project/src',
      }),
    })).rejects.toThrow('repair failed');
  });
});
