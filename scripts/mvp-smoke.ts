import { mkdtemp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { runCli } from '../packages/cli/src/commands.js';

const root = await mkdtemp(join(tmpdir(), 'agent-team-mvp-'));
const planPath = join(process.cwd(), 'examples', 'personal-site', 'plan.json');
const output: string[] = [];
const io = { cwd: root, write: (value: string) => output.push(value) };

const commands = [
  ['init', '--root', root],
  ['plan', '--root', root, '--file', planPath],
  ['approve', '--root', root],
  ['run', '--root', root, '--runner', 'fake'],
  ['verify', '--root', root],
];

for (const command of commands) {
  const code = await runCli(command, io);
  if (code !== 0) {
    throw new Error(`command failed: ${command.join(' ')}\n${output.join('\n')}`);
  }
}

const state = JSON.parse(await readFile(join(root, '.team', 'workflow.json'), 'utf8'));
const events = (await readFile(join(root, '.team', 'events.jsonl'), 'utf8'))
  .trim()
  .split(/\r?\n/)
  .map((line) => JSON.parse(line));

if (state.status !== 'done') throw new Error(`unexpected workflow status: ${state.status}`);
if (state.tasks.length !== 3 || !state.tasks.every((task: { status: string }) => task.status === 'completed')) {
  throw new Error('tasks are not all completed');
}
if (!state.integrations.some((item: { scope: string }) => item.scope === 'department')) {
  throw new Error('missing department integration');
}
if (!state.integrations.some((item: { scope: string }) => item.scope === 'project')) {
  throw new Error('missing project integration');
}
if (!events.some((event: { type: string }) => event.type === 'workflow.completed')) {
  throw new Error('missing workflow completed event');
}

process.stdout.write(`${JSON.stringify({
  root,
  status: state.status,
  tasks: state.tasks.length,
  reviews: state.reviews.length,
  integrations: state.integrations.length,
  events: events.length,
}, null, 2)}\n`);
