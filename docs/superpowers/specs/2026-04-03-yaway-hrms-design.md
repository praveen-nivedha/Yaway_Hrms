# YawayTech HRMS — Full System Design Spec
**Date:** 2026-04-03  
**Status:** Approved  
**Author:** YawayTech  

---

## 1. Product Overview

**Product:** YawayTech HRMS — A competitive, white-label Human Resource Management System targeting Indian companies (SMB to mid-market).

**Business Model:** White-label single-tenant deployment. One deployment per client, customized with their branding, departments, and feature flags. Database includes `organizationId` on all tables for future SaaS/multi-tenant flip with zero schema changes.

**Target Market:** Indian companies, 10–1000 employees (SMB and mid-market).

**Differentiators:**
1. **Price** — Affordable vs Keka, GreytHR, Zoho People
2. **Customization** — Fully configurable workflows, policies, departments, rules per client
3. **Simplicity** — Clean, fast UI. No feature bloat visible to end users.
4. **Face-based Attendance + AI** — Built-in biometric attendance, not a paid add-on

**Geography:** India only (full Indian statutory compliance: PF, ESI, PT, TDS, Form 16)

---

## 2. System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                  React 19 Frontend                   │
│         (Vite + TailwindCSS + Redux Toolkit)         │
└──────────────────────┬──────────────────────────────┘
                       │ HTTPS REST / JSON
┌──────────────────────▼──────────────────────────────┐
│              NestJS Core API (Port 3000)             │
│                                                      │
│  Auth │ Organization │ Users │ Employees             │
│  Departments │ Shifts │ Attendance │ Leave           │
│  Payroll │ Expenses │ Worklog │ Recruitment          │
│  Performance │ Compliance │ Announcements            │
│  Notifications (trigger) │ Documents (trigger)      │
│                                                      │
│              Prisma ORM ──► PostgreSQL               │
└──────┬───────────────────────┬──────────────────────┘
       │ HTTP                  │ BullMQ Jobs (Redis)
       ▼                       ├──────────────────────►
┌──────────────┐    ┌──────────▼─────────────────────┐
│  Face Service│    │     Notification Service        │
│  Python      │    │     Node.js + BullMQ            │
│  FastAPI     │    │     Email / WhatsApp / SMS      │
│  OpenCV      │    └─────────────────────────────────┘
│  (Port 8000) │
└──────────────┘    ┌─────────────────────────────────┐
                    │     Document Service             │
                    │     Node.js + Puppeteer          │
                    │     Payslip / Form16 / Offer PDF │
                    └─────────────────────────────────┘
```

### Deployment Per Client

Each client deployment = one `docker-compose` stack with 6 containers:
- `core-api` — NestJS backend
- `face-service` — Python FastAPI
- `notification-service` — Node.js worker
- `document-service` — Node.js worker
- `redis` — BullMQ queue broker
- `postgres` — PostgreSQL (or points to Supabase per client)

Client customization via environment variables: `ORG_NAME`, `ORG_LOGO_URL`, `ORG_PRIMARY_COLOR`, `FEATURE_FLAGS`, `SMTP_*`, `TWILIO_*`, etc.

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TailwindCSS v4, Redux Toolkit, React Router v7, TypeScript |
| Core Backend | NestJS, TypeScript, Prisma ORM, PostgreSQL |
| Face Service | Python FastAPI, OpenCV, Pillow, NumPy (reuse existing code) |
| Notification Service | Node.js, BullMQ, Redis, Nodemailer, Twilio |
| Document Service | Node.js, BullMQ, Puppeteer, Handlebars |
| Storage | Supabase Storage (profile photos, documents, generated PDFs) |
| Queue | Redis + BullMQ |
| Auth | JWT (access token + refresh token), bcrypt |
| CI/CD | GitHub Actions |
| Containerization | Docker + Docker Compose |

---

## 4. NestJS Core — Domain Modules

```
src/
├── auth/              # JWT login, refresh tokens, password reset
├── organization/      # Client config, branding, feature flags
├── users/             # Auth accounts (linked to employees or admin)
├── employees/         # Employee master record, bank details
├── departments/       # Dynamic departments (client-configurable)
├── shifts/            # Shift types, department/employee assignment
├── attendance/        # Daily records, check-in/out, monthly summary
├── leave/             # Leave types, requests, approvals, balances, holidays
├── payroll/           # Salary, policy rules, PF/ESI/PT/TDS calculation
├── expenses/          # Business expense tracking
├── worklog/           # Daily task records per employee
├── recruitment/       # Jobs, applications, interviews, offer letters
├── performance/       # Goals, KPIs, review cycles, appraisals
├── compliance/        # PF challan, ESI returns, PT returns, Form 16
├── announcements/     # Company-wide or department-specific notices
└── notifications/     # Publishes jobs to Notification Service queue
```

### RBAC — 5 Roles

| Role | Access Scope |
|---|---|
| `SUPER_ADMIN` | Organization setup, feature flags, branding, all data |
| `HR_ADMIN` | Full HR access — all modules except org setup |
| `HR_MANAGER` | Approve leave/expenses, view reports, no payroll generation |
| `DEPT_HEAD` | Own department — attendance view, team leave approval |
| `EMPLOYEE` | Self-service — profile, attendance, leave, payslip, worklog |

Guards implemented as NestJS `@Roles()` decorator + `RolesGuard` on every controller endpoint.

---

## 5. Database Design (Prisma Schema — Key Entities)

All tables include `organizationId` for tenant scoping.  
All monetary values stored as **integers in paise** (1 INR = 100 paise) to avoid float rounding errors.

### Core Tables

```prisma
model Organization {
  id            String   @id @default(uuid())
  name          String
  logo          String?
  primaryColor  String   @default("#1E3A5F")
  timezone      String   @default("Asia/Kolkata")
  featureFlags  Json     // { recruitment: true, performance: false, ... }
  createdAt     DateTime @default(now())
}

model User {
  id           String   @id @default(uuid())
  organizationId String
  email        String   @unique
  passwordHash String
  role         Role     // SUPER_ADMIN | HR_ADMIN | HR_MANAGER | DEPT_HEAD | EMPLOYEE
  employeeId   String?  // linked if role = EMPLOYEE
  isActive     Boolean  @default(true)
}

model Department {
  id                   String         @id @default(uuid())
  organizationId       String
  name                 String
  code                 String
  headEmployeeId       String?
  defaultAttendanceMode AttendanceMode @default(IP_WHITELIST)
}

model Employee {
  id               String          @id @default(uuid())
  organizationId   String
  departmentId     String
  userId           String          @unique
  employeeCode     String
  firstName        String
  lastName         String
  phone            String?
  joiningDate      DateTime
  employmentType   EmploymentType  // FULL_TIME | PART_TIME | CONTRACT
  status           EmployeeStatus  // ACTIVE | ON_LEAVE | RESIGNED | TERMINATED
  panNumber        String?
  aadharNumber     String?
  pfNumber         String?
  esiNumber        String?
  faceEncoding     String?         // Base64 stored, used by Face Service
  attendanceMode   AttendanceMode  @default(IP_WHITELIST) // IP_WHITELIST | GEO_FENCE | KIOSK
  bankAccountNo    String?
  bankIfsc         String?
  bankName         String?
}

// Attendance Mode: per employee, overrides department default
// IP_WHITELIST — any device but must be on office network
// GEO_FENCE    — any device but must be within GPS radius of office
// KIOSK        — dedicated office tablet only (no location check needed)
enum AttendanceMode {
  IP_WHITELIST
  GEO_FENCE
  KIOSK
}

model OfficeNetwork {
  id             String @id @default(uuid())
  organizationId String
  label          String  // e.g., "Main Office WiFi", "Branch Office"
  ipRangeStart   String  // e.g., "192.168.1.1"
  ipRangeEnd     String  // e.g., "192.168.1.255"
  isActive       Boolean @default(true)
}

model OfficeLocation {
  id             String  @id @default(uuid())
  organizationId String
  label          String  // e.g., "HQ", "Branch - Chennai"
  latitude       Float
  longitude      Float
  radiusMeters   Int     @default(100)  // allowed check-in radius
  isActive       Boolean @default(true)
}
```

### Payroll Tables

```prisma
model PayrollPolicy {
  id             String @id @default(uuid())
  organizationId String
  name           String
  rules          PayrollPolicyRule[]
}

model PayrollPolicyRule {
  id          String    @id @default(uuid())
  policyId    String
  name        String
  ruleType    RuleType  // ALLOWANCE | DEDUCTION
  appliesTo   String    // fixed | overtime | unpaid_leave | gross | attendance_bonus
  isPercentage Boolean
  value       Int       // in paise or percentage × 100
}

model GeneratedPayroll {
  id           String   @id @default(uuid())
  organizationId String
  employeeId   String
  periodMonth  Int
  periodYear   Int
  basicSalary  Int      // paise
  grossSalary  Int      // paise
  netSalary    Int      // paise
  pfEmployee   Int      // paise
  pfEmployer   Int      // paise
  esiEmployee  Int      // paise
  esiEmployer  Int      // paise
  pt           Int      // paise
  tds          Int      // paise
  status       PayrollStatus // DRAFT | APPROVED | PAID
  payslipUrl   String?  // Supabase Storage URL
  breakdowns   SalaryBreakdown[]
}
```

### New Tables (Recruitment, Performance, Compliance, Announcements)

```prisma
model JobPosting {
  id             String      @id @default(uuid())
  organizationId String
  departmentId   String
  title          String
  description    String
  requirements   String
  status         JobStatus   // OPEN | CLOSED | ON_HOLD
  closingDate    DateTime?
  applications   JobApplication[]
}

model JobApplication {
  id           String            @id @default(uuid())
  jobPostingId String
  candidateName String
  email        String
  phone        String
  resumeUrl    String?
  status       ApplicationStatus // APPLIED | SCREENING | INTERVIEW | OFFERED | REJECTED
  interviewDate DateTime?
  offeredSalary Int?             // paise
  notes        String?
}

model PerformanceCycle {
  id             String   @id @default(uuid())
  organizationId String
  name           String   // e.g., "Q1 2026 Review"
  startDate      DateTime
  endDate        DateTime
  status         CycleStatus // ACTIVE | COMPLETED
}

model PerformanceReview {
  id         String      @id @default(uuid())
  cycleId    String
  employeeId String
  reviewerId String
  goals      Json        // [{ title, target, achieved, rating }]
  overallRating Int      // 1-5
  comments   String?
  status     ReviewStatus // DRAFT | SUBMITTED | ACKNOWLEDGED
}

model ComplianceReport {
  id             String         @id @default(uuid())
  organizationId String
  type           ComplianceType // PF | ESI | PT | FORM16 | SALARY_REGISTER
  periodMonth    Int?
  periodYear     Int
  fileUrl        String?
  generatedAt    DateTime?
  status         ReportStatus   // PENDING | GENERATED | FAILED
}

model Announcement {
  id             String   @id @default(uuid())
  organizationId String
  departmentId   String?  // null = company-wide
  title          String
  body           String
  priority       Priority // LOW | MEDIUM | HIGH
  publishedAt    DateTime @default(now())
  expiresAt      DateTime?
  createdBy      String
}

model NotificationLog {
  id         String           @id @default(uuid())
  organizationId String
  employeeId String?
  channel    NotificationChannel // EMAIL | WHATSAPP | SMS
  event      String           // LEAVE_APPROVED | PAYSLIP_READY | ATTENDANCE_ALERT etc.
  status     DeliveryStatus   // QUEUED | SENT | FAILED
  sentAt     DateTime?
  error      String?
}
```

---

## 6. Three Separate Services

### 6.1 Face Recognition Service (Python FastAPI)

**Source:** Reuse and refactor existing `yawaytech-portal-backend-python` face recognition code.

**Endpoints:**
- `POST /face/register` — encode employee face photo, return encoding string
- `POST /face/verify` — compare webcam frame against stored encoding, return `{ matched, employeeId, confidence }`

**Design:** Stateless — no database. Core API sends data, Face Service processes and returns result. Core API stores encoding on Employee record.

### 6.2 Attendance Verification Flow (3-Mode System)

Before Face Service is called, Core API validates location based on employee's `attendanceMode`:

```
Employee checks in →
  Core API reads employee.attendanceMode

  MODE: IP_WHITELIST
    → Request IP extracted from headers
    → Checked against OfficeNetwork IP ranges for this org
    → Rejected if IP not in any whitelisted range
    → Then: call Face Service to verify identity

  MODE: GEO_FENCE
    → Frontend sends GPS coordinates (latitude, longitude)
    → Core API calculates distance from OfficeLocation coordinates
    → Rejected if distance > radiusMeters
    → Then: call Face Service to verify identity

  MODE: KIOSK
    → Request must come from a pre-registered kiosk device token
    → Admin registers kiosk device (stored in KioskDevice table)
    → Request validated by device token in header
    → Then: call Face Service to verify identity

  Face Service returns { matched: true, confidence: 0.92 }
    → AttendanceDay record created with mode + metadata logged
```

**Additional DB table for kiosk:**
```prisma
model KioskDevice {
  id             String  @id @default(uuid())
  organizationId String
  label          String  // e.g., "Reception Tablet"
  deviceToken    String  @unique  // long random token, set by admin
  isActive       Boolean @default(true)
  registeredAt   DateTime @default(now())
}
```

**AttendanceDay enriched with verification metadata:**
```prisma
model AttendanceDay {
  // ... existing fields ...
  checkInMode      AttendanceMode
  checkInIp        String?   // for IP_WHITELIST mode
  checkInLat       Float?    // for GEO_FENCE mode
  checkInLng       Float?    // for GEO_FENCE mode
  checkInDeviceId  String?   // for KIOSK mode
  faceConfidence   Float?    // confidence score from Face Service
}
```

**Per-client configuration (Admin Settings UI):**
- Add/remove office IP ranges (for IP_WHITELIST)
- Set office GPS location + radius (for GEO_FENCE)
- Register/revoke kiosk devices (for KIOSK)
- Set department default attendance mode
- Override per individual employee if needed

### 6.2 Notification Service (Node.js + BullMQ)

**Queue events consumed:**
- `LEAVE_APPROVED` / `LEAVE_REJECTED` → Email + WhatsApp to employee
- `PAYSLIP_READY` → Email to employee with payslip PDF link
- `ATTENDANCE_ANOMALY` → Email to HR Admin (employee no check-out by 8pm)
- `ANNOUNCEMENT_PUBLISHED` → Email to department or all employees
- `OFFER_LETTER_SENT` → Email to candidate
- `COMPLIANCE_REPORT_READY` → Email to HR Admin

**Channels:** Nodemailer (SMTP/SendGrid), Twilio SMS, WhatsApp Business API  
**Templates:** Handlebars HTML templates per event type

### 6.3 Document Service (Node.js + Puppeteer)

**Queue jobs processed:**
- `GENERATE_PAYSLIP` → Renders payslip HTML → PDF → uploads to Supabase → returns URL
- `GENERATE_FORM16` → Annual TDS certificate PDF per employee
- `GENERATE_OFFER_LETTER` → Offer letter PDF for recruitment
- `GENERATE_EXPERIENCE_LETTER` → On employee exit
- `GENERATE_SALARY_REGISTER` → Full month register for all employees

**Flow:** Core API queues job with data payload → Document Service renders template → Puppeteer PDF → Supabase Storage → signed URL returned to Core API via callback → Core API updates record + triggers Notification Service.

---

## 7. Indian Statutory Compliance

### Calculation Rules (built into Payroll module)

| Statutory | Calculation | Notes |
|---|---|---|
| **PF (Employee)** | 12% of Basic Salary | Capped at ₹15,000 basic |
| **PF (Employer)** | 12% of Basic Salary | Same cap |
| **ESI (Employee)** | 0.75% of Gross Salary | Only if gross ≤ ₹21,000/month |
| **ESI (Employer)** | 3.25% of Gross Salary | Same condition |
| **Professional Tax** | State-wise slab (configurable per org) | E.g., Maharashtra: ₹200/month |
| **TDS (Section 192)** | Annual salary projection × income tax slab | New/old regime configurable per employee |
| **Gratuity** | (Basic × 15 × years) / 26 | Auto-calculated after 5 years |

### Exportable Reports

| Report | Format | Purpose |
|---|---|---|
| PF ECR (Electronic Challan cum Return) | `.txt` | Upload to EPFO portal |
| ESI Contribution Statement | `.xlsx` / `.txt` | Upload to ESIC portal |
| PT Deduction Register | PDF | State PT filing |
| TDS Worksheet | PDF | Monthly TDS summary |
| Form 16 (Part A + B) | PDF per employee | Annual TDS certificate |
| Salary Register | PDF / Excel | Full month payroll register |

---

## 8. Frontend Structure

```
src/
├── app/
│   ├── store.ts
│   ├── router.tsx
│   └── App.tsx
├── features/                    # Domain-driven feature folders
│   ├── auth/
│   ├── dashboard/
│   ├── employees/
│   ├── departments/
│   ├── attendance/
│   ├── leave/
│   ├── payroll/
│   ├── shifts/
│   ├── expenses/
│   ├── worklog/
│   ├── recruitment/
│   ├── performance/
│   ├── compliance/
│   ├── announcements/
│   └── settings/
├── components/
│   ├── ui/                      # Button, Modal, Table, Badge, Input, Select
│   ├── layout/                  # Sidebar, Header, ProtectedLayout
│   └── charts/                  # Recharts wrappers
├── hooks/
├── services/                    # Axios API clients per domain
└── types/                       # Shared TypeScript interfaces
```

### Role-Based Navigation

| Role | Visible Modules |
|---|---|
| `SUPER_ADMIN` | Organization Setup, Feature Flags, Branding, All Admin |
| `HR_ADMIN` | Dashboard, Employees, Departments, Attendance, Leave, Payroll, Compliance, Recruitment, Performance, Expenses, Announcements, Settings |
| `HR_MANAGER` | Dashboard, Attendance, Leave Approvals, Expense Approvals, Reports, Announcements |
| `DEPT_HEAD` | My Team, Team Attendance, Team Leave Approvals |
| `EMPLOYEE` | Profile, Attendance (Face Scan), Leave, Payslip, Worklog, Announcements |

Sidebar renders dynamically based on JWT role + organization feature flags from API. Departments are fetched from API — no hardcoded routes.

---

## 9. Project Repository Structure

```
yaway-hrms/                          # Monorepo root
├── apps/
│   ├── core-api/                    # NestJS backend
│   ├── web/                         # React frontend
│   ├── face-service/                # Python FastAPI (refactored from existing)
│   ├── notification-service/        # Node.js BullMQ worker
│   └── document-service/            # Node.js Puppeteer worker
├── packages/
│   └── types/                       # Shared TypeScript types (core-api + web)
├── docker-compose.yml               # Full local dev stack
├── docker-compose.prod.yml          # Per-client production deployment
└── .github/
    └── workflows/                   # CI/CD per app
```

**Monorepo tooling:** pnpm workspaces + Turborepo (fast builds, caching)

---

## 10. Notification Events Reference

| Event | Trigger | Channel | Recipient |
|---|---|---|---|
| `LEAVE_APPROVED` | Admin approves leave | Email + WhatsApp | Employee |
| `LEAVE_REJECTED` | Admin rejects leave | Email | Employee |
| `PAYSLIP_READY` | Payroll generated | Email | Employee |
| `ATTENDANCE_ANOMALY` | No check-out by 8pm | Email | HR Admin |
| `ANNOUNCEMENT_PUBLISHED` | New announcement | Email | Dept / All |
| `OFFER_LETTER_SENT` | Offer created | Email | Candidate |
| `COMPLIANCE_REPORT_READY` | Report generated | Email | HR Admin |
| `PASSWORD_RESET` | Reset requested | Email | User |
| `EMPLOYEE_ONBOARDED` | New employee added | Email | Employee |

---

## 11. Key Design Decisions & Rationale

| Decision | Rationale |
|---|---|
| `organizationId` on all tables | Zero-cost future SaaS readiness |
| Dynamic departments | Removes hardcoded routes, works for any client |
| Monetary values in paise (integer) | Eliminates float rounding errors in payroll |
| Face Service stateless | Core API owns data; Face Service is a pure processing unit |
| 3-mode attendance verification | IP whitelist (office network), Geo-fence (GPS radius), Kiosk (device token) — configurable per department/employee. Face alone doesn't prove location. |
| BullMQ for notifications/documents | Heavy operations never block API response |
| Feature flags per org (JSON) | One codebase, different feature sets per client |
| Prisma ORM | TypeScript-first, great migrations, readable schema |
| Shared `@yaway/types` package | Frontend and backend stay in sync, no type drift |
| pnpm + Turborepo monorepo | Fast installs, incremental builds, one repo to manage |

---

## 12. What Carries Over From Existing Codebase

| Existing Asset | Status |
|---|---|
| Face recognition logic (OpenCV) | Refactor into `face-service/` — keep core logic |
| Payroll calculation engine | Port to TypeScript in `payroll` NestJS module |
| Leave management logic | Port to TypeScript in `leave` NestJS module |
| Attendance logic | Port to TypeScript in `attendance` NestJS module |
| React frontend components | Refactor into feature-folder structure — reuse UI logic |
| Supabase Storage integration | Keep — reuse for all file storage |
| Alembic migrations | Replace with Prisma migrations |

---

## 13. Estimated Build Phases

### Phase 1 — Foundation (Core API + Auth + Employee + Departments)
NestJS setup, Prisma schema, auth with RBAC, employee management, dynamic departments, organization config, Docker setup.

### Phase 2 — Operational Core (Attendance + Leave + Shifts + Payroll)
Port existing logic to TypeScript, Indian statutory calculations (PF/ESI/PT/TDS), face service integration, payroll generation.

### Phase 3 — Services (Notification + Document)
BullMQ setup, email/WhatsApp templates, PDF generation (payslip, Form 16, offer letter).

### Phase 4 — New Modules (Recruitment + Performance + Compliance + Announcements)
ATS pipeline, performance review cycles, compliance report generation, announcement board.

### Phase 5 — Frontend
Feature-folder React app, role-based navigation, all module UIs, face scan attendance UI.

### Phase 6 — Production Hardening
Testing (Jest unit + e2e), CI/CD pipelines, Docker Compose production config, client onboarding guide.
