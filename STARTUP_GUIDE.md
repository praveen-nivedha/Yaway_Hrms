# Yaway HRMS — Startup Guide

## Prerequisites (One-Time Setup)

1. **Install required tools:**
   - Node.js ≥ 20
   - pnpm ≥ 9
   - Docker Desktop (only needed for Redis — no local PostgreSQL required)

2. **Install dependencies** (from repo root):
   ```bash
   pnpm install
   ```

3. **Environment file** — `.env` is already configured at the repo root with:
   - Supabase PostgreSQL (cloud DB — no local Postgres needed)
   - Supabase Storage (payslip PDF uploads)
   - Gmail SMTP (email notifications)
   - Redis (local via Docker)

   > Do **not** delete or overwrite `.env` — it is gitignored and contains live credentials.

---

## Every Time You Start (Dev Mode)

Open **3 separate terminals:**

### Terminal 1 — Redis (Docker)

```bash
cd "S:/Yaway Projects/yaway-HRMS"
docker compose up redis -d
```

> Only Redis is needed locally. PostgreSQL runs on Supabase cloud.

### Terminal 2 — Backend API

```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/core-api"
pnpm dev
```

Wait for: `Nest application successfully started`

API is live at **http://localhost:3000**

### Terminal 3 — Frontend

```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/web"
pnpm dev
```

Wait for: `VITE ready`

App is live at **http://localhost:5173**

---

## First Run Only (Fresh Clone or DB Wipe)

> **Skip this section** if your database is already hosted on a cloud platform (Supabase, Railway, Neon, etc.)
> and was previously seeded. The schema and data persist in the cloud — nothing to run on every clone.

Only run these if you reset the database or are setting up a brand new one:

```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/core-api"
pnpm db:push     # push schema to Supabase (use this instead of db:migrate)
pnpm db:seed     # creates admin user and organization
```

> **Why `db:push` instead of `db:migrate`?**
> Prisma migrations use PostgreSQL advisory locks which time out on the Supabase session pooler.
> `db:push` syncs the schema directly without locks and works reliably.

---

## Login

| Field    | Value                 |
|----------|-----------------------|
| URL      | http://localhost:5173 |
| Email    | admin@yaway.tech      |
| Password | Admin@123             |

---

## Optional Services

Only needed for email notifications, PDF payslips, and face recognition:

### Notification Service (email notifications)
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/notification-service"
pnpm dev
```

### Document Service (payslip PDF generation)
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/document-service"
pnpm dev
```

### Face Service (kiosk face recognition)
```bash
cd "S:/Yaway Projects/yaway-HRMS"
pnpm dev:face
```

First time only — install Python dependencies:
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/face-service"
pip install -r requirements.txt
```

> On Windows: avoid `uvicorn --reload` if you see `WinError 5`. Use `pnpm dev:face` from the root instead.

---

## External Services (Already Configured)

| Service           | Provider       | Purpose                        |
|-------------------|----------------|--------------------------------|
| PostgreSQL DB     | Supabase cloud | All application data           |
| File Storage      | Supabase cloud | Payslip PDF uploads/downloads  |
| Email (SMTP)      | Gmail          | Notifications (payslip, leave) |
| Redis             | Docker (local) | BullMQ job queues              |

---

## Stop Everything

```bash
# Stop Redis
docker compose down
```

Stop the API and frontend with `Ctrl+C` in each terminal.

---

## Port Reference

| Service         | Port |
|-----------------|------|
| Frontend (web)  | 5173 |
| Backend API     | 3000 |
| Face Service    | 8000 |
| Redis           | 6379 |
