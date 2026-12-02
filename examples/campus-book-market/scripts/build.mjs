import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

await build({
  entryPoints: [join(root, 'src/server.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile: join(dist, 'server.mjs'),
  sourcemap: false,
  logLevel: 'silent',
});

await cp(join(root, 'public'), join(dist, 'public'), { recursive: true });
await writeFile(
  join(dist, 'build-info.json'),
  `${JSON.stringify(
    {
      name: 'campus-book-market',
      version: '0.1.0',
      entry: 'server.mjs',
      publicDir: 'public',
    },
    null,
    2,
  )}\n`,
);

console.log(`built ${dist}`);
