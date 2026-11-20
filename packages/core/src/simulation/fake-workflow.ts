import { join } from 'node:path';
import { EventLog, type WorkflowEvent } from '../events/event-log.js';

export interface FakeWorkflowOptions {
  storeDir: string;
}

export interface FakeWorkflowResult {
  status: 'done';
  events: WorkflowEvent[];
  handoffs: number;
  reviews: number;
  integrations: number;
}

export async function runFakeWorkflow(
  options: FakeWorkflowOptions,
): Promise<FakeWorkflowResult> {
  const log = new EventLog(join(options.storeDir, '.team', 'events.jsonl'));
  const events: WorkflowEvent[] = [];
  let eventSequence = 0;

  const emit = async (type: string, payload: Record<string, unknown> = {}) => {
    const event: WorkflowEvent = {
      eventId: `EV-${String(++eventSequence).padStart(4, '0')}`,
      type,
      ts: new Date().toISOString(),
      workflowId: 'WF-1',
      payload,
    };
    events.push(event);
    await log.append(event);
  };

  await emit('workflow.created');
  await emit('workflow.intake_started');
  await emit('workflow.plan_ready');
  await emit('workflow.approved');
  await emit('workflow.started');

  for (let index = 1; index <= 3; index += 1) {
    await emit('team.handoff_submitted', { team: `team-${index}` });
  }

  await emit('review.passed', { scope: 'team-self-check' });
  await emit('review.passed', { scope: 'department' });
  await emit('integration.completed', { scope: 'department' });
  await emit('integration.completed', { scope: 'project' });
  await emit('review.passed', { scope: 'final' });
  await emit('workflow.completed');

  return {
    status: 'done',
    events,
    handoffs: 3,
    reviews: 3,
    integrations: 2,
  };
}
