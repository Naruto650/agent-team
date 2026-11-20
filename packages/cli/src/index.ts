#!/usr/bin/env node
import { runCli } from './commands.js';

process.exitCode = await runCli(process.argv.slice(2), {
  cwd: process.cwd(),
  write: (value) => process.stdout.write(`${value}\n`),
});
