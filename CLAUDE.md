# Yaway HRMS

White-label HRMS for Indian companies (10–1000 employees). Per-client deployment via Docker. All tables carry `organizationId` for zero-cost future multi-tenancy.

## Monorepo Structure

```
apps/
  core-api/          NestJS + Prisma + PostgreSQL  (port 3000)
  web/               React 19 + Vite + TailwindCSS v4  (port 5173)
  face-service/      Python FastAPI + OpenCV  (port 8000)
  notification-service/  Node + BullMQ + Redis
  document-service/  Node + Puppeteer (PDFs)
packages/            (shared libs — currently empty)
scripts/             onboard-client.ts, backup-db.sh, restore-db.sh
```

## Commands

### Root (runs all apps via Turborepo)
```bash
pnpm dev          # start all apps in watch mode
pnpm build        # build all apps
pnpm test         # run all tests
pnpm lint         # lint all apps
```

### core-api
```bash
cd apps/core-api
pnpm dev                   # NestJS watch mode
pnpm build                 # compile
pnpm test                  # Jest unit tests
pnpm test:e2e              # Jest e2e tests
pnpm db:migrate            # prisma migrate dev
pnpm db:generate           # prisma generate (after schema changes)
pnpm db:seed               # seed initial data
```

### web
```bash
cd apps/web
pnpm dev          # Vite dev server
pnpm build        # tsc + vite build
pnpm preview      # preview prod build
pnpm lint         # eslint
# Note: no test script — web has no test runner configured
```

### notification-service & document-service
```bash
cd apps/notification-service   # or document-service
pnpm dev          # ts-node-dev src/main.ts
pnpm test         # Jest
```

### face-service
```bash
cd apps/face-service
pip install -r requirements.txt
uvicorn main:app --reload   # dev server
```

## Dev Environment

**Start infrastructure (Postgres + Redis):**
```bash
docker compose up postgres redis -d
```

**Full stack via Docker:**
```bash
docker compose up
```

**Env setup:**
```bash
cp .env.example .env   # then fill in values
```

Required env vars:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET` / `JWT_REFRESH_SECRET` — long random strings
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — file storage
- `INTERNAL_SECRET` — shared secret between services
- `SMTP_*` — email (notification-service)

## Architecture Patterns

**Critical invariants — never break these:**
- Every table has `organizationId` — always scope queries by org
- Monetary values stored as **paise (integers)**, never floats
- RBAC roles: `SUPER_ADMIN | HR_ADMIN | HR_MANAGER | DEPT_HEAD | EMPLOYEE`
- Attendance modes: `IP_WHITELIST | GEO_FENCE | KIOSK`

**NestJS (core-api):**
- Global prefix: `/api` — all routes are `/api/...`
- `ValidationPipe` with `whitelist: true, forbidNonWhitelisted: true` — DTOs are strict
- `TransformInterceptor` wraps all responses in `{ data, meta }` envelope
- `HttpExceptionFilter` normalizes all errors
- Pino structured logging via `nestjs-pino`
- Rate limiting via `@nestjs/throttler`

**Frontend (web):**
- Feature-folder structure under `src/features/`
- Shared UI under `src/components/ui/`, layout under `src/components/layout/`
- Redux Toolkit for global state
- TailwindCSS v4 (not v3 — syntax differs)

## Testing

```bash
# Unit tests (core-api)
pnpm --filter @yaway/core-api test

# E2E tests (core-api)
pnpm --filter @yaway/core-api test:e2e
```

## Git Workflow

- Active development on `develop` branch — never commit features directly to `main`
- `main` is production-only; merge `develop → main` to ship

## Modules (core-api)

`auth`, `organization`, `departments`, `employees`, `attendance`, `leave`, `shifts`, `payroll`, `compliance`, `face`, `notifications`, `documents`, `recruitment`, `performance`, `announcements`, `expenses`, `worklog`

## Gotchas

- `packages/` is empty — no shared packages yet; don't assume `@yaway/shared` exists
- `PerformanceReview` has no Prisma relation to `Employee` — always enrich `employee`/`reviewer` fields via batch lookup: fetch IDs from reviews, `findMany({ where: { id: { in: ids } } })`, build a `Map`, attach manually
- TailwindCSS v4 is used — config and class syntax differ from v3
- Prisma client version is v7 — some APIs differ from v5/v6
- face-service communicates via internal HTTP (`FACE_SERVICE_URL`), not via queue
- notification-service and document-service use BullMQ workers; jobs are queued from core-api
- Node ≥20 and pnpm ≥9 required

## Security & Correctness Patterns

- **RBAC on every endpoint** — `EMPLOYEE` role must never see other employees' data; `GET /employees` and `GET /expenses` require role guards; employees use `findByUserId` for self-access
- **Employee self-lookup pattern** — `prisma.employee.findFirst({ where: { organizationId, user: { id: userId } } })`
- **Optimistic locking for status transitions** — use `updateMany({ where: { id, status: PENDING } })` + check `count === 0`; wrap with `$transaction` alongside balance/deduction updates to prevent double-spend
- **Prisma nullable column sort** — `orderBy: { nullableField: { sort: 'desc', nulls: 'last' } }`, not `'desc'`; plain `'desc'` sorts NULLs first in Postgres, defeating priority logic
- **BullMQ Queue/IORedis must be module singletons** — never `new Queue()`/`new IORedis()` per-call; use `onModuleInit`/`onModuleDestroy` lifecycle hooks in the service
- **TDS Section 87A rebate** — check against `taxableIncome` (after deductions), not `annualGross`
- **Salary advance date filter** — month+year comparisons require `OR [{ year < }, { year == AND month <= }]`; independent `lte` on both fields produces wrong results cross-year
- **Refresh token storage** — stored as bcrypt hash in `User.refreshToken`; verify with `bcrypt.compare`, not `===`
