import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateDepartmentSkills } from './validate-department-skills.mjs';

const DEFAULT_OUTPUT = 'dist/agentarts-v7/department-skills';
const CRC_TABLE = new Uint32Array(256);

for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  CRC_TABLE[index] = value >>> 0;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function crc32(buffer) {
  let checksum = 0xffffffff;
  for (const byte of buffer) {
    checksum = CRC_TABLE[(checksum ^ byte) & 0xff] ^ (checksum >>> 8);
  }
  return (checksum ^ 0xffffffff) >>> 0;
}

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function zipStore(entries) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBuffer = Buffer.from(entry.name, 'utf8');
    const dataBuffer = Buffer.from(entry.data);
    const checksum = crc32(dataBuffer);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(33, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(dataBuffer.length, 18);
    localHeader.writeUInt32LE(dataBuffer.length, 22);
    localHeader.writeUInt16LE(nameBuffer.length, 26);
    localParts.push(localHeader, nameBuffer, dataBuffer);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(33, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(dataBuffer.length, 20);
    centralHeader.writeUInt32LE(dataBuffer.length, 24);
    centralHeader.writeUInt16LE(nameBuffer.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralParts.push(centralHeader, nameBuffer);

    localOffset += localHeader.length + nameBuffer.length + dataBuffer.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(localOffset, 16);
  endRecord.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, endRecord]);
}

export function assertInsideRoot(root, path, label) {
  const fullPath = resolve(root, path);
  const relativePath = relative(root, fullPath);
  assert(relativePath && !relativePath.startsWith('..') && !isAbsolute(relativePath), `${label} escapes the repository root`);
  return fullPath;
}

export async function buildDepartmentSkills({ root = process.cwd(), outputDirectory = DEFAULT_OUTPUT } = {}) {
  const repositoryRoot = resolve(root);
  const validation = await validateDepartmentSkills({ root: repositoryRoot });
  const outputFullPath = assertInsideRoot(repositoryRoot, outputDirectory, 'build output');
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
      department: skill.department,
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
    schemaVersion: 'agentarts-v7-department-skill-build/v1',
    status: 'local-built/platform-unverified',
    truthBoundary: 'ZIP creation and structural validation are local only; no AgentArts upload, binding or invocation is verified.',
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
  const argumentsList = process.argv.slice(2);
  const outputIndex = argumentsList.indexOf('--out');
  const outputDirectory =
    outputIndex >= 0 && argumentsList[outputIndex + 1] ? argumentsList[outputIndex + 1] : DEFAULT_OUTPUT;
  const result = await buildDepartmentSkills({ outputDirectory });
  console.log(
    JSON.stringify(
      {
        status: result.status,
        outputDirectory: relative(process.cwd(), result.outputDirectory).replaceAll('\\', '/'),
        manifestPath: relative(process.cwd(), result.manifestPath).replaceAll('\\', '/'),
        truthBoundary: result.manifest.truthBoundary,
        packages: result.manifest.packages.map((entry) => ({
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
    console.error(`department skill build failed: ${error.message}`);
    process.exitCode = 1;
  });
}
