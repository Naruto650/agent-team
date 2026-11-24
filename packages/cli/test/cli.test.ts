import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { JsonProjectStore, WorkflowService } from '@agent-team/core';
import { runCli } from '../src/commands.js';

const plan = {
  goal: 'Build a personal site',
  plan: {
    title: 'Personal Site',
    summary: 'Build a one-page site',
    contracts: [],
    departments: [{ id: 'engineering', name: '工程部', tasks: ['T-1'] }],
    tasks: [{
      id: 'T-1',
      department: 'engineering',
      team: '页面队',
      type: 'frontend',
      ownerAgentId: 'frontend-agent',
      goal: 'Build homepage',
      prompt: 'Build the homepage',
      inputs: ['DESIGN.md'],
      readScope: ['src/**'],
      writeScope: ['src/**'],
      dependencies: [],
      contracts: [],
      deliverable: 'Working page',
      acceptance: ['build passes'],
      evidenceRequired: ['deterministic-regression'],
      retryBudget: 2,
      status: 'pending',
    }],
  },
};

function reviewDecision(
  workflowId: string,
  reviewId: string,
  scope: 'team' | 'department' | 'final',
  targetId: string,
) {
  return {
    reviewId,
    workflowId,
    taskId: 'T-1',
    scope,
    targetId,
    reviewerAgentId: 'review-agent',
    producerAgentIds: ['frontend-agent'],
    result: 'passed',
    criteria: [{ id: 'build', passed: true, evidence: 'deterministic-regression:vitest' }],
    reason: 'deterministic regression fixture passed',
    attempt: 0,
    createdAt: '2026-11-24T13:00:00+08:00',
  };
}

describe('agent-team CLI', () => {
  it('stops after task execution and completes only through explicit gates', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-gates-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    let state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    expect(state.status).toBe('reviewing');
    expect(state.tasks[0].handoff.evidence).toContain('deterministic-regression:build passes');
    expect(state.reviews).toEqual([]);
    expect(output.join('\n')).toContain('status reviewing');
    expect(output.join('\n')).toContain('not real AgentArts execution evidence');

    const teamReviewPath = join(root, 'review-team.json');
    await writeFile(teamReviewPath, JSON.stringify(reviewDecision(state.id, 'RV-team', 'team', 'T-1')), 'utf8');
    expect(await runCli(['review', '--root', root, '--file', teamReviewPath], io)).toBe(0);

    const departmentReviewPath = join(root, 'review-department.json');
    await writeFile(
      departmentReviewPath,
      JSON.stringify(reviewDecision(state.id, 'RV-department', 'department', 'engineering')),
      'utf8',
    );
    expect(await runCli(['review', '--root', root, '--file', departmentReviewPath], io)).toBe(0);

    expect(await runCli([
      'integrate',
      '--root', root,
      '--scope', 'department',
      '--target', 'engineering',
      '--inputs', 'T-1',
      '--evidence', 'deterministic-regression:department',
    ], io)).toBe(0);
    expect(await runCli([
      'integrate',
      '--root', root,
      '--scope', 'project',
      '--target', 'all',
      '--inputs', 'engineering',
      '--evidence', 'deterministic-regression:project',
    ], io)).toBe(0);

    const finalReviewPath = join(root, 'review-final.json');
    await writeFile(finalReviewPath, JSON.stringify(reviewDecision(state.id, 'RV-final', 'final', 'project')), 'utf8');
    expect(await runCli(['review', '--root', root, '--file', finalReviewPath], io)).toBe(0);
    expect(await runCli(['request-acceptance', '--root', root], io)).toBe(0);
    expect(await runCli([
      'accept',
      '--root', root,
      '--result', 'accepted',
      '--notes', 'demo accepted',
    ], io)).toBe(0);

    state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    expect(state.status).toBe('done');
    expect(state.reviews.map((review: { scope: string }) => review.scope))
      .toEqual(expect.arrayContaining(['team', 'department', 'final']));
  });

  it('reports competition metrics for the current workflow', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-cli-metrics-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    output.length = 0;

    expect(await runCli(['metrics', '--root', root], io)).toBe(0);
    expect(output).toHaveLength(1);
    const metrics = JSON.parse(output[0] ?? '{}') as {
      tasks: number;
      completedTasks: number;
      reviews: number;
      reworks: number;
      integrations: number;
      traceEvidence: number;
      gateCompletion: number;
      durationMs: number;
    };
    expect(metrics).toMatchObject({
      tasks: 1,
      completedTasks: 0,
      reviews: 0,
      reworks: 0,
      integrations: 0,
      traceEvidence: 0,
      gateCompletion: 0,
    });
    expect(metrics.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('returns an error when metrics has no workflow', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-cli-metrics-missing-'));
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['metrics', '--root', root], io)).toBe(1);
    expect(output.join('\n')).toContain('workflow not found');
  });

  it('executes rework tasks and leaves the next review gate explicit', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-cli-rework-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);

    const store = new JsonProjectStore(root);
    const service = new WorkflowService(store);
    const workflow = await service.read();
    if (!workflow) throw new Error('workflow not found');
    await service.completeTask('T-1', {
      taskId: 'T-1',
      status: 'completed',
      summary: 'initial work completed',
      changedFiles: ['src/pages/index.ts'],
      evidence: ['deterministic-regression:build passes'],
      decisions: [],
      risks: [],
    });
    await service.recordReview({
      reviewId: 'RV-T-1-A0-failed',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'build', passed: false, evidence: 'deterministic-regression:build failed' }],
      reason: 'deterministic regression fixture failed',
      reworkOwner: 'rework-agent',
      reworkInstruction: 'Fix routing and build',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    });

    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    const state = await service.read();
    if (!state) throw new Error('workflow not found');
    expect(state.status).toBe('reviewing');
    expect(state.tasks.find((task) => task.id === 'T-1-R1')?.status).toBe('completed');
    expect(state.reviews).toHaveLength(1);
    expect(state.reviews.some((review) => review.id === 'RV-T-1-R1-A1-T-1-R1')).toBe(false);
    expect(state.reworkRequests[0]?.reworkInstruction).toBe('Fix routing and build');
  });

  it('runs the reproducible demo through a failed review, rework and every gate', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-demo-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);
    output.length = 0;

    expect(await runCli(['demo', '--root', root], io)).toBe(0);

    const state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    expect(state.status).toBe('done');
    expect(state.tasks.some((task: { id: string; status: string }) => task.id === 'T-1-R1' && task.status === 'completed'))
      .toBe(true);
    expect(state.reviews.some((review: { result: string }) => review.result === 'failed')).toBe(true);
    expect(state.reviews.map((review: { scope: string }) => review.scope))
      .toEqual(expect.arrayContaining(['team', 'department', 'final']));
    expect(state.integrations.map((integration: { scope: string }) => integration.scope))
      .toEqual(expect.arrayContaining(['department', 'project']));
    expect(output.join('\n')).toContain('demo mode');
    expect(output.join('\n')).toContain('review');
    expect(output.join('\n')).toContain('integration department');
    expect(output.join('\n')).toContain('integration project');
    expect(output.join('\n')).toContain('awaiting user acceptance');
    expect(output.join('\n')).toContain('workflow');
    expect(output.join('\n')).toContain('not real AgentArts execution evidence');
  });

  it('rejects malformed review JSON without changing workflow state', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-invalid-review-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    const workflowPath = join(root, '.team', 'workflow.json');
    const state = JSON.parse(await readFile(workflowPath, 'utf8'));
    const before = await readFile(workflowPath, 'utf8');
    const malformed = reviewDecision(state.id, 'RV-invalid', 'team', 'T-1');
    malformed.reviewerAgentId = '';
    malformed.criteria = [{ id: 'build', passed: false, evidence: 'deterministic-regression:failed' }];
    const reviewPath = join(root, 'review-invalid.json');
    await writeFile(reviewPath, JSON.stringify(malformed), 'utf8');
    output.length = 0;

    expect(await runCli(['review', '--root', root, '--file', reviewPath], io)).toBe(1);
    expect(output.join('\n')).toContain('invalid review decision');
    expect(await readFile(workflowPath, 'utf8')).toBe(before);
  });

  it('reviews the generated rework task in the two-task competition demo', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-two-task-demo-'));
    const planPath = join(process.cwd(), 'examples', 'competition', 'demo-plan.json');
    const failedFixture = JSON.parse(await readFile(
      join(process.cwd(), 'examples', 'competition', 'review-fail-design.json'),
      'utf8',
    ));
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);
    expect(await runCli(['demo', '--root', root], io)).toBe(0);

    const state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    const rework = state.tasks.find((task: { id: string }) => task.id === 'T-1-R1');
    const failedRework = state.reworkRequests.find((decision: { taskId: string; scope: string; result: string }) =>
      decision.taskId === 'T-1' && decision.scope === 'team' && decision.result === 'failed');
    expect(rework.status).toBe('completed');
    expect(rework.ownerAgentId).toBe('design-agent');
    expect(failedRework?.reworkOwner).toBe(rework.ownerAgentId);
    expect(failedRework?.reworkOwner).toBe(failedFixture.rework_owner);
    expect(failedRework?.reworkInstruction).toBe(failedFixture.rework_instruction);
    expect(failedRework?.reworkInstruction).toContain('book-card');
    expect(state.reworkRequests.some((decision: { taskId: string; scope: string; result: string }) =>
      decision.taskId === 'T-1-R1' && decision.scope === 'team' && decision.result === 'passed'))
      .toBe(true);
    expect(state.reworkRequests.some((decision: { taskId: string; result: string }) =>
      decision.taskId === 'T-2' && decision.result === 'passed'))
      .toBe(false);
  });

  it('rejects invalid integration arguments and scope without changing state', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-invalid-integration-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    const workflowPath = join(root, '.team', 'workflow.json');
    const before = await readFile(workflowPath, 'utf8');
    expect(await runCli([
      'integrate',
      '--root', root,
      '--scope', 'department',
      '--target', 'engineering',
      '--inputs', 'T-1',
    ], io)).toBe(1);
    expect(await readFile(workflowPath, 'utf8')).toBe(before);

    expect(await runCli([
      'integrate',
      '--root', root,
      '--scope', 'team',
      '--target', 'engineering',
      '--inputs', 'T-1',
      '--evidence', 'deterministic-regression:invalid-scope',
    ], io)).toBe(1);
    expect(await readFile(workflowPath, 'utf8')).toBe(before);
  });

  it('rejects acceptance before required gates without changing state', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-early-acceptance-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'fake'], io)).toBe(0);

    const workflowPath = join(root, '.team', 'workflow.json');
    const before = await readFile(workflowPath, 'utf8');
    expect(await runCli(['request-acceptance', '--root', root], io)).toBe(1);
    expect(await readFile(workflowPath, 'utf8')).toBe(before);
    expect(await runCli([
      'accept',
      '--root', root,
      '--result', 'accepted',
      '--notes', 'too early',
    ], io)).toBe(1);
    expect(await readFile(workflowPath, 'utf8')).toBe(before);
  });

  it('rejects mutating commands on a blocked workflow without changing state', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-blocked-commands-'));
    const blockedPlan = structuredClone(plan);
    blockedPlan.plan.tasks[0]!.retryBudget = 0;
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(blockedPlan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);

    const store = new JsonProjectStore(root);
    const service = new WorkflowService(store);
    const workflow = await service.read();
    if (!workflow) throw new Error('workflow not found');
    await service.completeTask('T-1', {
      taskId: 'T-1',
      status: 'completed',
      summary: 'completed before blocked review',
      changedFiles: ['src/pages/index.ts'],
      evidence: ['deterministic-regression:build passes'],
      decisions: [],
      risks: [],
    });
    const blocked = await service.recordReview({
      reviewId: 'RV-blocked',
      workflowId: workflow.id,
      taskId: 'T-1',
      scope: 'team',
      targetId: 'T-1',
      reviewerAgentId: 'review-agent',
      producerAgentIds: ['frontend-agent'],
      result: 'failed',
      criteria: [{ id: 'build', passed: false, evidence: 'deterministic-regression:failed' }],
      reason: 'retry budget exhausted',
      reworkOwner: 'frontend-agent',
      reworkInstruction: 'Try again',
      attempt: 0,
      createdAt: '2026-11-24T13:00:00+08:00',
    });
    expect(blocked.status).toBe('blocked');

    const workflowPath = join(root, '.team', 'workflow.json');
    const before = await readFile(workflowPath, 'utf8');
    const reviewPath = join(root, 'review-blocked.json');
    await writeFile(reviewPath, JSON.stringify(reviewDecision(workflow.id, 'RV-blocked-next', 'team', 'T-1')), 'utf8');
    const commands: string[][] = [
      ['review', '--root', root, '--file', reviewPath],
      ['integrate', '--root', root, '--scope', 'department', '--target', 'engineering', '--inputs', 'T-1', '--evidence', 'deterministic-regression:blocked'],
      ['request-acceptance', '--root', root],
      ['accept', '--root', root, '--result', 'accepted', '--notes', 'blocked'],
      ['run', '--root', root, '--runner', 'fake'],
    ];
    for (const argv of commands) {
      expect(await runCli(argv, io)).toBe(1);
      expect(await readFile(workflowPath, 'utf8')).toBe(before);
    }
  });
  it('validates AgentArts configuration without exposing the API key', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-agentarts-'));
    await writeFile(join(root, 'agentarts.json'), JSON.stringify({
      baseUrl: 'https://agentarts.example.com',
      invocationPath: '/v1/agents/agent-1/invocations',
      apiKeyEnv: 'AGENTARTS_API_KEY',
      timeoutMs: 120000,
    }), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };
    const previous = process.env.AGENTARTS_API_KEY;

    try {
      delete process.env.AGENTARTS_API_KEY;
      expect(await runCli(['agentarts', 'check', '--root', root], io)).toBe(1);
      expect(output.join('\n')).toContain('AGENTARTS_API_KEY');

      process.env.AGENTARTS_API_KEY = 'secret-key';
      output.length = 0;
      expect(await runCli(['agentarts', 'check', '--root', root], io)).toBe(0);
      expect(output.join('\n')).toContain('AgentArts config valid');
      expect(output.join('\n')).not.toContain('secret-key');
    } finally {
      if (previous === undefined) delete process.env.AGENTARTS_API_KEY;
      else process.env.AGENTARTS_API_KEY = previous;
    }
  });

  it('preserves AgentArts trace metadata from a runner', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agent-team-agentarts-run-'));
    const planPath = join(root, 'plan.json');
    await writeFile(planPath, JSON.stringify(plan), 'utf8');
    const output: string[] = [];
    const io = { cwd: root, write: (value: string) => output.push(value) };
    const runner = {
      async runTask(task: { taskId: string }) {
        return {
          taskId: task.taskId,
          status: 'completed' as const,
          summary: 'implemented',
          changedFiles: ['src/index.ts'],
          evidence: ['deterministic-regression:trace'],
          decisions: [],
          risks: [],
          agentArts: {
            agentId: 'agent-1',
            runtimeId: 'runtime-1',
            traceId: 'trace-cli',
            model: 'model-1',
          },
        };
      },
    };

    expect(await runCli(['init', '--root', root], io)).toBe(0);
    expect(await runCli(['plan', '--root', root, '--file', planPath], io)).toBe(0);
    expect(await runCli(['approve', '--root', root], io)).toBe(0);
    expect(await runCli(['run', '--root', root, '--runner', 'custom'], { ...io, runner })).toBe(0);

    const state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
    expect(state.status).toBe('reviewing');
    const events = (await readFile(join(root, '.team', 'events.jsonl'), 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(events.some((event) => event.type === 'agentarts.run.completed' && event.payload.traceId === 'trace-cli')).toBe(true);
  });
});
