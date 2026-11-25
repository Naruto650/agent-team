import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createV2StateMcpServiceFromEnv } from '@agent-team/state-mcp';

export interface V2CliIO {
  write(value: string): void;
}

function argValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

async function readJsonFile(path: string): Promise<unknown> {
  return JSON.parse(await readFile(resolve(path), 'utf8')) as unknown;
}

function requireArg(args: string[], name: string): string {
  const value = argValue(args, name);
  if (!value) throw new Error(`${name} is required`);
  return value;
}

async function serviceFor(root: string, env: NodeJS.ProcessEnv) {
  const service = await createV2StateMcpServiceFromEnv(root, env);
  if (!service) {
    throw new Error('V2 identity is not configured; set AGENT_TEAM_AGENT_ID and V2 authority/organization paths');
  }
  return service;
}

export async function runV2CliCommand(
  command: string | undefined,
  args: string[],
  root: string,
  io: V2CliIO,
  env: NodeJS.ProcessEnv = process.env,
): Promise<number | undefined> {
  let result: unknown;
  switch (command) {
    case 'plan-v2': {
      if (args[0] !== 'submit') throw new Error('usage: plan-v2 submit --file <plan.json>');
      const service = await serviceFor(root, env);
      result = await service.submitConstructionPlan(await readJsonFile(requireArg(args, '--file')));
      break;
    }
    case 'record-v2': {
      if (args[0] !== 'submit') throw new Error('usage: record-v2 submit --file <record.json>');
      const service = await serviceFor(root, env);
      result = await service.submitConstructionRecord(await readJsonFile(requireArg(args, '--file')));
      break;
    }
    case 'artifact-v2': {
      if (args[0] !== 'submit') throw new Error('usage: artifact-v2 submit --file <artifact.json>');
      const service = await serviceFor(root, env);
      result = await service.submitArtifact(await readJsonFile(requireArg(args, '--file')));
      break;
    }
    case 'stamp': {
      if (args[0] !== 'verify') throw new Error('usage: stamp verify --id <stampId>');
      const service = await serviceFor(root, env);
      result = await service.validateStamp(requireArg(args, '--id'));
      break;
    }
    case 'peer': {
      const service = await serviceFor(root, env);
      if (args[0] === 'publish') {
        result = await service.publishPeerMessage(
          (await readJsonFile(requireArg(args, '--file'))) as never,
        );
      } else if (args[0] === 'read') {
        result = await service.readPeerThread(requireArg(args, '--id'));
      } else if (args[0] === 'resolve') {
        result = await service.resolvePeerThread(requireArg(args, '--id'));
      } else {
        throw new Error('usage: peer publish|read|resolve');
      }
      break;
    }
    case 'decision': {
      const service = await serviceFor(root, env);
      if (args[0] === 'request') {
        result = await service.requestUserDecision(
          await readJsonFile(requireArg(args, '--file')),
        );
      } else if (args[0] === 'record') {
        result = await service.recordUserDecision(
          await readJsonFile(requireArg(args, '--file')),
          requireArg(args, '--request'),
        );
      } else {
        throw new Error('usage: decision request|record');
      }
      break;
    }
    case 'adjudicate': {
      if (args[0] !== 'blocked') throw new Error('usage: adjudicate blocked --file <adjudication.json>');
      const service = await serviceFor(root, env);
      result = await service.adjudicateBlocked(
        (await readJsonFile(requireArg(args, '--file'))) as never,
      );
      break;
    }
    default:
      return undefined;
  }
  io.write(JSON.stringify(result, null, 2));
  return 0;
}
