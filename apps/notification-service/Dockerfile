FROM node:20-alpine AS builder
RUN npm install -g pnpm
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/notification-service/package.json ./apps/notification-service/
COPY apps/core-api/package.json ./apps/core-api/
COPY apps/document-service/package.json ./apps/document-service/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile
COPY apps/notification-service ./apps/notification-service
RUN pnpm --filter @yaway/notification-service run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/notification-service/node_modules ./apps/notification-service/node_modules
COPY --from=builder /app/apps/notification-service/dist ./apps/notification-service/dist
COPY --from=builder /app/apps/notification-service/src/templates ./apps/notification-service/dist/templates
CMD ["node", "apps/notification-service/dist/main.js"]
