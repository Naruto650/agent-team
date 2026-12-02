import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const defaultDist = join(dirname(dirname(fileURLToPath(import.meta.url))), 'dist');

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

export async function hashArtifact(distDirectory = defaultDist) {
  const files = (await walk(distDirectory)).sort();
  const entries = [];
  let totalBytes = 0;
  for (const file of files) {
    const content = await readFile(file);
    totalBytes += content.length;
    entries.push({
      path: relative(distDirectory, file).split(sep).join('/'),
      bytes: content.length,
      sha256: sha256(content),
    });
  }
  const canonical = entries.map((entry) => `${entry.path}\0${entry.sha256}\n`).join('');
  return {
    algorithm: 'sha256',
    rootHash: sha256(Buffer.from(canonical, 'utf8')),
    fileCount: entries.length,
    totalBytes,
    files: entries,
  };
}

if (
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const result = await hashArtifact(process.argv[2] ?? defaultDist);
  console.log(JSON.stringify(result, null, 2));
}
