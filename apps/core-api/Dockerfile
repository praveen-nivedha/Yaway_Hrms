FROM node:20-alpine AS base
RUN npm install -g pnpm

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/core-api/package.json ./apps/core-api/
COPY apps/document-service/package.json ./apps/document-service/
COPY apps/notification-service/package.json ./apps/notification-service/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/core-api/node_modules ./apps/core-api/node_modules
COPY package.json pnpm-workspace.yaml ./
COPY apps/core-api ./apps/core-api
RUN cd apps/core-api && npx prisma generate && pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/apps/core-api/dist ./apps/core-api/dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/core-api/node_modules ./apps/core-api/node_modules
COPY --from=builder /app/apps/core-api/prisma ./prisma
COPY --from=builder /app/apps/core-api/prisma.config.ts ./
EXPOSE 3000
CMD ["node", "apps/core-api/dist/main"]
