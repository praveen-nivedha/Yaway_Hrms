FROM node:20-alpine AS builder
RUN apk add --no-cache chromium
RUN npm install -g pnpm
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/document-service/package.json ./apps/document-service/
COPY apps/core-api/package.json ./apps/core-api/
COPY apps/notification-service/package.json ./apps/notification-service/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile
COPY apps/document-service ./apps/document-service
RUN pnpm --filter @yaway/document-service run build

FROM node:20-alpine AS runner
RUN apk add --no-cache chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/document-service/node_modules ./apps/document-service/node_modules
COPY --from=builder /app/apps/document-service/dist ./apps/document-service/dist
COPY --from=builder /app/apps/document-service/src/templates ./apps/document-service/dist/templates
CMD ["node", "apps/document-service/dist/main.js"]
