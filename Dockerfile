# syntax=docker/dockerfile:1

# Node 26 is required for the built-in node:sqlite module used by the API.
FROM node:26.12.1-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Dependencies for building both workspaces (including devDependencies).
FROM base AS deps
RUN npm install --global npm@11.20.0
COPY package.json package-lock.json .npmrc .nvmrc ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/frontend/package.json apps/frontend/package.json
RUN npm ci

# Production-only dependencies for the runtime image (Next.js and Fastify).
FROM base AS prod-deps
RUN npm install --global npm@11.20.0
COPY package.json package-lock.json .npmrc .nvmrc ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/frontend/package.json apps/frontend/package.json
RUN npm ci --omit=dev

# Build the backend (TypeScript -> dist) and frontend (Next.js production build).
FROM base AS builder
RUN npm install --global npm@11.20.0
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN npm run build && rm -rf apps/frontend/.next/cache

# Single runtime image that starts both processes via scripts/start.mjs.
FROM base AS runner
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    DATABASE_PATH=/app/data/calendar.sqlite

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/apps/backend/package.json ./apps/backend/package.json
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist
COPY --from=builder /app/apps/frontend/package.json ./apps/frontend/package.json
COPY --from=builder /app/apps/frontend/next.config.ts ./apps/frontend/next.config.ts
COPY --from=builder /app/apps/frontend/.next ./apps/frontend/.next

RUN mkdir -p /app/data && chown -R node:node /app/data /app/apps/frontend/.next

USER node
EXPOSE 3000 3001
VOLUME ["/app/data"]

CMD ["node", "scripts/start.mjs"]
