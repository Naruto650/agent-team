import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@agent-team/core': `${root}packages/core/src/index.ts`,
      '@agent-team/agent-runner': `${root}packages/agent-runner/src/index.ts`,
      '@agent-team/agentarts-adapter': `${root}packages/agentarts-adapter/src/index.ts`,
      '@agent-team/codex-adapter': `${root}packages/codex-adapter/src/index.ts`,
      '@agent-team/shared': `${root}packages/shared/src/index.ts`,
      '@agent-team/zcode-adapter': `${root}packages/zcode-adapter/src/index.ts`,
    },
  },
  test: {
    include: [
      'packages/**/test/**/*.test.ts',
      'apps/**/test/**/*.test.ts',
      'tests/**/*.test.ts'
    ],
    passWithNoTests: true
  }
});
