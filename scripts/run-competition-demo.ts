import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from '../packages/cli/src/commands.js';

const root = await mkdtemp(join(tmpdir(), 'agent-team-competition-demo-'));
const lines: string[] = [];
const io = { cwd: root, write: (value: string) => lines.push(value) };
const planFile = join(process.cwd(), 'examples', 'competition', 'demo-plan.json');

const steps: Array<[string[], string]> = [
  [['init', '--root', root], 'initialized'],
  [['plan', '--root', root, '--file', planFile], 'workflow'],
  [['approve', '--root', root], 'approved'],
  [['run', '--root', root, '--runner', 'fake'], 'executed'],
  [['demo', '--root', root], 'done'],
];

process.stdout.write('Deterministic regression competition demo; not real AgentArts execution evidence.\n');

for (const [argv, expected] of steps) {
  const start = lines.length;
  const code = await runCli(argv, io);
  const stepLines = lines.slice(start);
  for (const line of stepLines) process.stdout.write(`${line}\n`);
  if (code !== 0) throw new Error(stepLines.at(-1) ?? 'unknown CLI failure');
  process.stdout.write(`${expected}\n`);
}
process.stdout.write(`${root}\n`);
