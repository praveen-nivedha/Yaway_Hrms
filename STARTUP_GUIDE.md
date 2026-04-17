# Yaway HRMS — Startup Guide

## Prerequisites (One-Time Setup)

1. **Install required tools:**
   - Node.js ≥ 20
   - pnpm ≥ 9
   - Docker Desktop

2. **Install dependencies** (from repo root):
   ```bash
   pnpm install
   ```

3. **Create `.env` file** (from repo root):
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set values for `JWT_SECRET` and `JWT_REFRESH_SECRET` (any long random strings).
   The database and Redis defaults work as-is for local development.

---

## Every Time You Start (Dev Mode)

Open **3 separate terminals:**

### Terminal 1 — Infrastructure (Docker)

```bash
cd "S:/Yaway Projects/yaway-HRMS"
docker compose up postgres redis -d
```

Wait until both containers show `healthy`. Takes ~10 seconds.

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

## First Run Only

After the API is started (Terminal 2), run these **once** — after a fresh clone or database wipe:

```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/core-api"
pnpm db:migrate    # applies all schema migrations
pnpm db:seed       # creates the admin user and organization
```

> **Note:** If `db:migrate` fails with an advisory lock error, use this instead:
> ```bash
> pnpm exec prisma db push
> ```

---

## Login

| Field    | Value                   |
|----------|-------------------------|
| URL      | http://localhost:5173   |
| Email    | admin@yaway.tech        |
| Password | Admin@123               |

---

## Optional Services

These are only needed for email notifications, PDF generation, and face recognition:

### Notification Service (email via BullMQ)
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/notification-service"
pnpm dev
```

### Document Service (PDF generation)
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/document-service"
pnpm dev
```

### Face Service (attendance face recognition)
```bash
cd "S:/Yaway Projects/yaway-HRMS"
pnpm dev:face
```

The command above starts face-service on `http://localhost:8000` in stable mode.

If you install Python dependencies for the first time, run:
```bash
cd "S:/Yaway Projects/yaway-HRMS/apps/face-service"
pip install -r requirements.txt
```

Avoid `uvicorn main:app --reload` on Windows if you see `WinError 5` and repeated multiprocessing errors; that keeps the service unavailable to the API/frontend.

---

## Stop Everything

```bash
# Stop Docker containers
cd "S:/Yaway Projects/yaway-HRMS"
docker compose down
```

Stop the API and frontend servers with `Ctrl+C` in each terminal.

---

## Port Reference

| Service              | Port  |
|----------------------|-------|
| Frontend (web)       | 5173  |
| Backend API          | 3000  |
| Face Service         | 8000  |
| PostgreSQL           | 5432  |
| Redis                | 6379  |
