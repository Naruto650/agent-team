import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

async function json(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as Record<string, unknown>;
}

describe('AgentArts workflow contract', () => {
  it('publishes the required workflow inputs and final output wiring', async () => {
    const doc = await readFile(join(process.cwd(), 'docs/competition/agentarts-workflow-contract.md'), 'utf8');
    expect(doc).toContain('query');
    expect(doc).toContain('task_packet_json');
    expect(doc).toContain('session_id');
    expect(doc).toContain('final_output');
    expect(doc).toContain('result_integration');
    expect(doc).toContain('x-hw-agentarts-session-id');
  });

  it('keeps passed and failed review fixtures structurally different', async () => {
    const passed = await json('examples/agentarts/review-pass.json');
    const failed = await json('examples/agentarts/review-fail.json');
    expect(passed.passed).toBe(true);
    expect(failed.passed).toBe(false);
    expect(failed.rework_owner).toBe('frontend');
    expect(failed.rework_instruction).toBeTypeOf('string');
  });

  it('contains a primary task type that can drive role dispatch', async () => {
    const requirements = await json('examples/agentarts/requirements.json');
    expect(['design', 'frontend', 'backend', 'test']).toContain(requirements.primary_task_type);
    expect(Array.isArray(requirements.tasks)).toBe(true);
  });
});
