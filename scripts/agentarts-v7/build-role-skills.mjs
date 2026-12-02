import { mkdir, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  assertInsideRoot,
  sha256,
  zipStore,
} from './build-department-skills.mjs';
import { validateRoleSkills } from './validate-role-skills.mjs';

const DEFAULT_OUTPUT = 'dist/agentarts-v7/role-skills';

export async function buildRoleSkills({
  root = process.cwd(),
  outputDirectory = DEFAULT_OUTPUT,
} = {}) {
  const repositoryRoot = resolve(root);
  const validation = await validateRoleSkills({ root: repositoryRoot });
  const outputFullPath = assertInsideRoot(repositoryRoot, outputDirectory, 'role build output');
  await mkdir(outputFullPath, { recursive: true });

  const packages = [];
  for (const skill of validation.skills) {
    const zipName = `${skill.skillName}.zip`;
    const rootDirectory = skill.skillName;
    const zipBuffer = zipStore([
      {
        name: `${rootDirectory}/SKILL.md`,
        data: skill.source,
      },
    ]);
    await writeFile(resolve(outputFullPath, zipName), zipBuffer);
    packages.push({
      role: skill.role,
      displayName: skill.displayName,
      skillName: skill.skillName,
      zipFile: zipName,
      zipSha256: `sha256:${sha256(zipBuffer)}`,
      skillSha256: skill.sha256,
      bytes: zipBuffer.length,
      rootDirectory,
      files: [`${rootDirectory}/SKILL.md`],
      platformState: 'not_uploaded',
      runtimeState: 'not_invoked',
    });
  }

  const manifest = {
    schemaVersion: 'agentarts-v7-role-skill-build/v1',
    status: 'local-built/platform-unverified',
    truthBoundary:
      'ZIP creation and structural validation are local only; no AgentArts upload, binding or invocation is verified.',
    registryPath: validation.registryPath,
    packageRoot: outputDirectory.replaceAll('\\', '/'),
    packages,
  };
  await writeFile(
    resolve(outputFullPath, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  return {
    status: 'built',
    outputDirectory: outputFullPath,
    manifestPath: resolve(outputFullPath, 'manifest.json'),
    manifest,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const outputIndex = args.indexOf('--out');
  const outputDirectory =
    outputIndex >= 0 && args[outputIndex + 1] ? args[outputIndex + 1] : DEFAULT_OUTPUT;
  const result = await buildRoleSkills({ outputDirectory });
  console.log(
    JSON.stringify(
      {
        status: result.status,
        outputDirectory: relative(process.cwd(), result.outputDirectory).replaceAll('\\', '/'),
        manifestPath: relative(process.cwd(), result.manifestPath).replaceAll('\\', '/'),
        truthBoundary: result.manifest.truthBoundary,
        packages: result.manifest.packages.map((entry) => ({
          role: entry.role,
          skillName: entry.skillName,
          zipFile: entry.zipFile,
          zipSha256: entry.zipSha256,
          bytes: entry.bytes,
        })),
      },
      null,
      2,
    ),
  );
}

const invokedDirectly =
  process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`role skill build failed: ${error.message}`);
    process.exitCode = 1;
  });
}
