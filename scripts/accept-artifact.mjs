import { spawn, spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashArtifact } from '../examples/campus-book-market/scripts/hash-artifact.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const exampleDir = join(root, 'examples/campus-book-market');
const evidenceDir = join(root, 'docs/competition/evidence/artifact-acceptance');
const recordedAt = new Date().toISOString();

function run(command, args, options = {}) {
  const started = performance.now();
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    shell: options.shell ?? false,
    env: { ...process.env, ...(options.env ?? {}) },
  });
  const durationMs = Math.round(performance.now() - started);
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed with exit ${result.status}\n${result.stdout}\n${result.stderr}`,
    );
  }
  return {
    durationMs,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

async function waitForServer(child) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => {
      reject(new Error(`server startup timed out; output: ${buffer}`));
    }, 15_000);

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      const match = /campus-book-market listening on (http:\/\/127\.0\.0\.1:\d+)/.exec(buffer);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.stderr.on('data', (chunk) => {
      buffer += chunk.toString();
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited with ${code}; output: ${buffer}`));
    });
  });
}

async function runtimeCheck(name, action) {
  const started = performance.now();
  try {
    const detail = await action();
    return {
      name,
      status: 'passed',
      durationMs: Math.round(performance.now() - started),
      ...detail,
    };
  } catch (error) {
    return {
      name,
      status: 'failed',
      durationMs: Math.round(performance.now() - started),
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

const build = run(process.execPath, [join(exampleDir, 'scripts/build.mjs')]);
const test = run(
  'pnpm',
  ['exec', 'vitest', 'run', '--config', 'examples/campus-book-market/vitest.config.ts'],
  { shell: process.platform === 'win32' },
);
const testFiles = /Test Files\s+(\d+) passed/.exec(test.stdout)?.[1] ?? '0';
const testCount = /Tests\s+(\d+) passed/.exec(test.stdout)?.[1] ?? '0';

const artifactHash = await hashArtifact(join(exampleDir, 'dist'));

const server = spawn(process.execPath, [join(exampleDir, 'dist/server.mjs')], {
  cwd: exampleDir,
  env: { ...process.env, PORT: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let baseUrl;
const runtimeChecks = [];
try {
  baseUrl = await waitForServer(server);

  runtimeChecks.push(
    await runtimeCheck('GET /health', async () => {
      const response = await fetch(`${baseUrl}/health`);
      const body = await response.json();
      if (response.status !== 200 || body.status !== 'ok') {
        throw new Error(`unexpected health response: ${response.status} ${JSON.stringify(body)}`);
      }
      return { httpStatus: response.status, body };
    }),
  );

  runtimeChecks.push(
    await runtimeCheck('GET / static storefront', async () => {
      const response = await fetch(`${baseUrl}/`);
      const text = await response.text();
      if (response.status !== 200 || !text.includes('校园二手书交易平台')) {
        throw new Error(`unexpected storefront response: ${response.status}`);
      }
      return { httpStatus: response.status, bytes: Buffer.byteLength(text) };
    }),
  );

  runtimeChecks.push(
    await runtimeCheck('POST /api/books', async () => {
      const response = await fetch(`${baseUrl}/api/books`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: '深入理解计算机系统',
          author: 'Randal E. Bryant',
          priceCents: 4800,
          seller: '图书馆三楼',
          condition: 'good',
        }),
      });
      const body = await response.json();
      if (response.status !== 201 || body.book?.id !== 'book-1') {
        throw new Error(`unexpected create response: ${response.status} ${JSON.stringify(body)}`);
      }
      return { httpStatus: response.status, bookId: body.book.id };
    }),
  );

  runtimeChecks.push(
    await runtimeCheck('GET /api/books?q=计算机', async () => {
      const response = await fetch(`${baseUrl}/api/books?q=${encodeURIComponent('计算机')}`);
      const body = await response.json();
      if (response.status !== 200 || body.items?.length !== 1) {
        throw new Error(`unexpected list response: ${response.status} ${JSON.stringify(body)}`);
      }
      return { httpStatus: response.status, itemCount: body.items.length };
    }),
  );

  runtimeChecks.push(
    await runtimeCheck('POST /api/orders', async () => {
      const response = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ bookId: 'book-1', buyer: '验收同学' }),
      });
      const body = await response.json();
      if (response.status !== 201 || body.order?.totalCents !== 4800) {
        throw new Error(`unexpected order response: ${response.status} ${JSON.stringify(body)}`);
      }
      return { httpStatus: response.status, orderId: body.order.id };
    }),
  );

  runtimeChecks.push(
    await runtimeCheck('POST /api/orders duplicate returns 409', async () => {
      const response = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ bookId: 'book-1', buyer: '第二位同学' }),
      });
      if (response.status !== 409) {
        throw new Error(`expected 409, received ${response.status}`);
      }
      return { httpStatus: response.status };
    }),
  );
} finally {
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve));
}

const runtimePassed = runtimeChecks.every((check) => check.status === 'passed');
if (!runtimePassed) {
  throw new Error('runtime checks failed; evidence not written');
}

const gateInputs = {
  runtime_validation: 'passed',
  artifact_validation: 'passed',
  final_artifact_hash: `sha256:${artifactHash.rootHash}`,
  execution_status: 'executed',
};

const evidence = {
  schemaVersion: 'agent-team-artifact-acceptance/v1',
  recordedAt,
  artifact: {
    name: 'campus-book-market',
    version: '0.1.0',
    path: 'examples/campus-book-market',
    description: 'Minimal campus second-hand book marketplace used for Agent Team P0-1 acceptance.',
    buildCommand: 'node examples/campus-book-market/scripts/build.mjs',
    testCommand:
      'pnpm exec vitest run --config examples/campus-book-market/vitest.config.ts',
    runtimeCommand: 'PORT=0 node examples/campus-book-market/dist/server.mjs',
  },
  build: {
    status: 'passed',
    durationMs: build.durationMs,
  },
  test: {
    status: 'passed',
    durationMs: test.durationMs,
    testFiles: Number(testFiles),
    tests: Number(testCount),
  },
  runtime: {
    status: 'passed',
    baseUrl,
    checks: runtimeChecks,
  },
  artifactHash: {
    algorithm: artifactHash.algorithm,
    rootHash: artifactHash.rootHash,
    digest: `sha256:${artifactHash.rootHash}`,
    fileCount: artifactHash.fileCount,
    totalBytes: artifactHash.totalBytes,
    files: artifactHash.files,
  },
  gateInputs,
  truthBoundary:
    'This proves the example artifact builds, tests and runs locally, and provides a real artifact hash. It does not prove that AgentArts generated the artifact, nor that the ten-node production workflow was re-run with these gate values.',
};

await mkdir(evidenceDir, { recursive: true });
await writeFile(
  join(evidenceDir, 'campus-book-market-2026-12-02.json'),
  `${JSON.stringify(evidence, null, 2)}\n`,
);

const markdown = `# 2026-12-02 真实产物验收：校园二手书交易平台

> 这是 P0-1 的本地真实产物验收记录。它证明产物可以构建、测试和运行，并生成了真实 artifact hash；它不等于 AgentArts 已用新验收值重跑生产工作流。

## 产物

| 项目 | 值 |
|---|---|
| 名称 | \`campus-book-market\` |
| 版本 | \`0.1.0\` |
| 路径 | \`examples/campus-book-market\` |
| 构建 | ✅ 通过（${build.durationMs}ms） |
| 测试 | ✅ ${testFiles} 个测试文件、${testCount} 项测试通过（${test.durationMs}ms） |
| 运行时 | ✅ 通过（${runtimeChecks.length} 项 HTTP 检查） |

## Artifact hash

\`\`\`text
algorithm = ${artifactHash.algorithm}
rootHash  = ${artifactHash.rootHash}
digest    = sha256:${artifactHash.rootHash}
files     = ${artifactHash.fileCount}
bytes     = ${artifactHash.totalBytes}
\`\`\`

## 最终门禁回填值

\`\`\`json
${JSON.stringify(gateInputs, null, 2)}
\`\`\`

## 运行时检查

${runtimeChecks
  .map(
    (check) =>
      `- ✅ \`${check.name}\`：HTTP ${check.httpStatus ?? 'n/a'}，${check.durationMs}ms`,
  )
  .join('\n')}

## 真值边界

- ✅ 产物在本地真实执行了 build、7 项 vitest 测试和 6 项 HTTP 运行时检查。
- ✅ 生成了覆盖 \`dist/\` 全部文件的确定性 SHA-256 artifact hash。
- 🚫 产物不是 AgentArts 工作流自动生成的；生产十节点工作流未用这些新值重跑。
- 🚫 这不代表四部门设计级 backlog 已全部关闭；它只关闭 P0-1 的“真实产物 + build/test/hash”闭环。

## 机器记录

- [campus-book-market-2026-12-02.json](artifact-acceptance/campus-book-market-2026-12-02.json)
`;

await writeFile(
  join(root, 'docs/competition/evidence/2026-12-02-artifact-acceptance.md'),
  markdown,
);

console.log(
  JSON.stringify(
    {
      status: 'passed',
      artifactHash: artifactHash.rootHash,
      fileCount: artifactHash.fileCount,
      totalBytes: artifactHash.totalBytes,
      tests: Number(testCount),
      runtimeChecks: runtimeChecks.length,
      evidence: 'docs/competition/evidence/artifact-acceptance/campus-book-market-2026-12-02.json',
    },
    null,
    2,
  ),
);
