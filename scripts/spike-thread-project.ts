import { AppServerClient, createCodexProjectRepairer } from '../packages/codex-adapter/src/index.js';
import { verifyProjectMembership } from '../packages/core/src/index.js';

async function main() {
  const projectId = process.env.CODEX_PROJECT_ID;
  const projectRoot = process.env.CODEX_PROJECT_ROOT;

  if (!projectId || !projectRoot) {
    throw new Error('CODEX_PROJECT_ID and CODEX_PROJECT_ROOT are required');
  }

  const client = new AppServerClient({
    command: 'codex',
    args: ['app-server', '--listen', 'stdio://'],
  });

  await client.start();

  try {
    const context = {
      projectId,
      projectRoot,
      anchorThreadId: process.env.CODEX_ANCHOR_THREAD_ID ?? 'spike-anchor',
    };
    const repairer = createCodexProjectRepairer(client);
    const report = [];

    for (let index = 1; index <= 2; index += 1) {
      const started = await client.request<{
        thread: { id: string; projectId: string | null; cwd: string };
      }>('thread/start', {
        cwd: projectRoot,
        projectId,
        ephemeral: true,
        baseInstructions: `Agent Team Phase 0 project guard spike thread ${index}`,
      });

      const metadata = {
        threadId: started.thread.id,
        projectId: started.thread.projectId,
        cwd: started.thread.cwd,
      };
      const verification = await verifyProjectMembership(context, metadata, repairer);

      report.push({
        threadId: started.thread.id,
        status: verification.status,
        projectId: verification.metadata.projectId,
        cwd: verification.metadata.cwd,
      });
    }

    process.stdout.write(`${JSON.stringify({ projectId, projectRoot, threads: report }, null, 2)}\n`);
  } finally {
    await Promise.race([
      client.close(),
      new Promise<void>((resolve) => setTimeout(resolve, 1_500)),
    ]);
  }

  process.exit(0);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});



