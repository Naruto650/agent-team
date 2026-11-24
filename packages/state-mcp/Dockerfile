# syntax=docker/dockerfile:1

FROM --platform=linux/arm64 node:22-bookworm-slim AS build

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate

WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/core/package.json packages/core/tsconfig.json ./packages/core/
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY packages/state-mcp/package.json packages/state-mcp/tsconfig.json ./packages/state-mcp/

RUN pnpm install --frozen-lockfile

COPY packages/core/src ./packages/core/src
COPY packages/shared/src ./packages/shared/src
COPY packages/state-mcp/src ./packages/state-mcp/src

RUN pnpm --filter @agent-team/shared build \
  && pnpm --filter @agent-team/core build \
  && pnpm --filter @agent-team/state-mcp build \
  && pnpm --filter @agent-team/state-mcp deploy --prod --legacy /app

FROM --platform=linux/arm64 node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV AGENT_TEAM_PROJECT_ROOT=/project

WORKDIR /app
COPY --from=build /app ./
RUN mkdir -p /project/.team

EXPOSE 8000

CMD ["node", "dist/src/server.js"]
