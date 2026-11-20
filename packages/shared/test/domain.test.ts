import { describe, expect, it } from 'vitest';
import {
  ProjectContextSchema,
  ThreadRecordSchema,
  TaskPacketSchema,
} from '../src/domain.js';

describe('domain schemas', () => {
  it('accepts a valid project context', () => {
    expect(ProjectContextSchema.parse({
      projectId: 'p1',
      projectRoot: 'F:/workspace/project',
      anchorThreadId: 't-root',
    }).projectId).toBe('p1');
  });

  it('rejects a thread without projectId', () => {
    expect(() => ThreadRecordSchema.parse({
      threadId: 't-child',
      parentThreadId: 't-root',
      cwd: 'F:/workspace/project',
      projectId: null,
      role: 'team',
      status: 'active',
    })).toThrow();
  });

  it('requires an explicit acceptance list', () => {
    expect(() => TaskPacketSchema.parse({
      taskId: 'T-1',
      goal: 'do work',
      writeScope: ['src/**'],
    })).toThrow();
  });
});

