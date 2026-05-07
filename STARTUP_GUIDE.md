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

### Face Service (face registration + kiosk attendance)

Required for two features:
- **Face Registration** — HR opens an employee's profile, clicks *Open Camera*, captures a photo, and registers the employee's face. The browser webcam is used directly (no file upload).
- **Kiosk Attendance** — employee types their code at the kiosk tablet; the face-service verifies the live capture matches the registered face.

> **Camera note:** Browsers only allow webcam access on `localhost` or HTTPS. In dev (`localhost:5173`) it works without any extra config. In production, HTTPS is required (Cloudflare proxy covers this automatically).

#### Option A — Docker (recommended on Windows)

Since Docker is already running for Redis, this is the easiest path — no Python setup required:

```bash
cd "S:/Yaway Projects/yaway-HRMS"
docker compose up face-service -d
```

First run builds the image automatically (takes 3–5 minutes). Subsequent starts are instant.

#### Option B — Native Python

Only use this if you prefer not to run Docker for the face service.

**Prerequisites (Windows — one time):**
1. Python 3.11
   - Download from python.org; tick "Add to PATH" during install
2. Visual Studio Build Tools with the **C++ workload** (needed for insightface's C extension):
   - Download from visualstudio.microsoft.com → Build Tools
   - During install, select **Desktop development with C++**
   - This takes ~2 GB and 10–20 minutes

Then install dependencies:
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/face-service"
pip install -r requirements-dev.txt
```

> **First run:** InsightFace will auto-download the `buffalo_l` model (~180 MB) to `~/.insightface` the first time it starts. This is a one-time download.

Start the service:
```bash
cd "S:/Yaway Projects/yaway-HRMS"
pnpm dev:face
```

> On Windows: if you see `WinError 5`, use `pnpm dev:face` from the root instead of running uvicorn directly.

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
