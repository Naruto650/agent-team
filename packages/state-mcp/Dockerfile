# syntax=docker/dockerfile:1

FROM --platform=linux/arm64 node:22-bookworm-slim AS build

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate

WORKDIR /workspace

# The root .dockerignore removes node_modules, dist, .git and .team from this context.
COPY . .

RUN pnpm install --frozen-lockfile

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
