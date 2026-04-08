# Yaway HRMS — Full Product Overview

> White-label HRMS for Indian companies (10–1000 employees).  
> Per-client Docker deployment. Every table carries `organizationId` for zero-cost multi-tenancy.

---

## Table of Contents

1. [Architecture & Stack](#1-architecture--stack)
2. [Global Conventions](#2-global-conventions)
3. [Role System & Permissions](#3-role-system--permissions)
4. [Authentication](#4-authentication)
5. [Organization](#5-organization)
6. [Departments](#6-departments)
7. [Employees](#7-employees)
8. [Attendance](#8-attendance)
9. [Leave Management](#9-leave-management)
10. [Shifts](#10-shifts)
11. [Payroll](#11-payroll)
12. [Salary Advance](#12-salary-advance)
13. [Expenses](#13-expenses)
14. [Worklog](#14-worklog)
15. [Recruitment](#15-recruitment)
16. [Performance Reviews](#16-performance-reviews)
17. [Compliance](#17-compliance)
18. [Announcements](#18-announcements)
19. [In-App Notifications](#19-in-app-notifications)
20. [Attendance Corrections](#20-attendance-corrections)
21. [Audit Log](#21-audit-log)
22. [Face Recognition Service](#22-face-recognition-service)
23. [Document Service](#23-document-service)
24. [Notification Service](#24-notification-service)
25. [Frontend UI — Admin Layout](#25-frontend-ui--admin-layout)
26. [Frontend UI — Employee Layout](#26-frontend-ui--employee-layout)
27. [Frontend Patterns & Conventions](#27-frontend-patterns--conventions)
28. [Database Models Reference](#28-database-models-reference)
29. [API Endpoints Reference](#29-api-endpoints-reference)

---

## 1. Architecture & Stack

### Services

| Service | Technology | Port | Purpose |
|---|---|---|---|
| `core-api` | NestJS 11 + Prisma 7 + PostgreSQL | 3000 | Main backend — all business logic |
| `web` | React 19 + Vite + TailwindCSS v4 | 5173 | Frontend SPA |
| `face-service` | Python FastAPI + OpenCV | 8000 | Face encoding & verification |
| `notification-service` | Node + BullMQ + Redis | — | Async email/WhatsApp delivery |
| `document-service` | Node + Puppeteer | — | PDF payslip generation |

### Monorepo Layout

```
apps/
  core-api/          NestJS backend
  web/               React frontend
  face-service/      Python face AI
  notification-service/
  document-service/
scripts/             onboard-client.ts, backup-db.sh
```

### Infrastructure

- **Database**: PostgreSQL (single DB per client deployment)
- **Cache/Queue**: Redis (BullMQ queues for notifications and documents)
- **File Storage**: Supabase Storage (payslips, compliance reports, resumes)
- **Deployment**: Docker Compose per client

---

## 2. Global Conventions

### organizationId Scoping
Every table carries an `organizationId` column. Every query is always filtered by it. This isolates data per client and enables future multi-tenancy with zero schema changes.

### Monetary Values — Paise Rule
**All money is stored as integers in paise (₹1 = 100 paise).** Never floats. This avoids floating-point rounding errors in payroll calculations.  
- Store: `amount * 100` (rupees → paise)  
- Display: `(amount / 100).toLocaleString('en-IN')` (paise → rupees)

### API Response Envelope
Every API response is wrapped by `TransformInterceptor`:
```json
{ "data": { ... }, "meta": { "timestamp": "...", "path": "..." } }
```
Frontend always uses `transformResponse: (res) => res.data` to unwrap.

### DTO Validation
NestJS `ValidationPipe` is configured with `whitelist: true, forbidNonWhitelisted: true`. DTOs are strict — no extra fields accepted.

### Global API Prefix
All routes are under `/api` — e.g., `POST /api/auth/login`.

### Logging
Pino structured JSON logging via `nestjs-pino`.

### Rate Limiting
Two throttle tiers via `@nestjs/throttler`:
- Short: 10 requests per 1 second
- Long: 200 requests per 60 seconds

### Feature Flags
Organization-level JSON field `featureFlags` controls optional modules:
- `recruitment` — job postings and applications
- `performance` — performance review cycles
- `compliance` — regulatory report generation
- `announcements` — company announcements

---

## 3. Role System & Permissions

### Roles (RBAC)

| Role | Description |
|---|---|
| `SUPER_ADMIN` | Full access including org settings, audit log, and all financial operations |
| `HR_ADMIN` | Full HR access — employees, payroll, leave, attendance, compliance, settings |
| `HR_MANAGER` | Operational HR — approve/reject leaves, expenses, corrections; manage employees; no financial disbursements |
| `DEPT_HEAD` | Read-level admin — views attendance, performance, announcements for their department |
| `EMPLOYEE` | Self-service — own profile, own leave/expense/payslip/worklog |

### Permission Matrix (Frontend `useAuth()` helpers)

| Helper | Roles Included | Used For |
|---|---|---|
| `isSuperAdmin` | SUPER_ADMIN | Org-level destructive actions |
| `isHrAdmin` | SUPER_ADMIN, HR_ADMIN | Financial disbursement, delete announcements |
| `isAdmin` | SUPER_ADMIN, HR_ADMIN, HR_MANAGER | Operational HR actions |
| `isDeptHead` | DEPT_HEAD | Department-scoped views |
| `isEmployee` | EMPLOYEE | Employee self-service UI |
| `canManagePayroll` | SUPER_ADMIN, HR_ADMIN | Reimburse expenses, approve payroll, generate payroll |
| `canApproveExpenses` | SUPER_ADMIN, HR_ADMIN, HR_MANAGER | Approve/reject expense claims |
| `canApproveLeave` | SUPER_ADMIN, HR_ADMIN, HR_MANAGER | Approve/reject leave requests |
| `canReviewCorrections` | SUPER_ADMIN, HR_ADMIN, HR_MANAGER | Approve/reject attendance corrections |
| `canManageEmployees` | SUPER_ADMIN, HR_ADMIN, HR_MANAGER | Employee CRUD |
| `canManageDepartments` | SUPER_ADMIN, HR_ADMIN | Department CRUD |
| `canManageOrganization` | SUPER_ADMIN, HR_ADMIN | Org settings, audit log |
| `canViewAdminContent` | All admin roles including DEPT_HEAD | Admin layout access |

### Layout Routing by Role

- **EMPLOYEE** → `EmployeeLayout` (simplified portal)
- **SUPER_ADMIN, HR_ADMIN, HR_MANAGER, DEPT_HEAD** → `AdminLayout` (full dashboard)

---

## 4. Authentication

### What It Does
Handles login, JWT token issuance and refresh, logout, and user registration via internal API.

### Key Logic
- Passwords hashed with **bcrypt** before storage
- **Access token**: short-lived JWT (contains `userId`, `email`, `role`, `organizationId`)
- **Refresh token**: long-lived, stored hashed in DB; used to issue new access tokens
- Email uniqueness is **org-scoped**: same email can exist in different organizations
- `req.user` in all controllers contains `{ id, email, role, organizationId }` from JWT

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Email + password → access + refresh tokens |
| POST | `/auth/refresh` | Public | Refresh token → new access token |
| POST | `/auth/logout` | JWT | Clears refresh token from DB |
| GET | `/auth/me` | JWT | Returns current user + employee profile |
| POST | `/auth/register` | InternalSecret | Creates user account (used by onboarding scripts) |

### Frontend
- **LoginPage**: email + password form, stores tokens in Redux `auth` slice
- Auto-refresh: `baseQueryWithReauth` in `api.ts` intercepts 401 responses and calls `/auth/refresh` automatically
- Logout: dispatches `logout()` action → clears Redux state → redirects to `/login`

---

## 5. Organization

### What It Does
Manages the top-level org record — name, branding, timezone, feature flags. Each client deployment has exactly one organization.

### Key Logic
- Created once via internal API during client onboarding (`scripts/onboard-client.ts`)
- `primaryColor` is used throughout the frontend (Sidebar background, active states)
- `featureFlags` JSON object controls which modules are visible in the frontend Sidebar
- `timezone` defaults to `Asia/Kolkata`

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/organizations` | InternalSecret | Create org during onboarding |
| GET | `/organization` | JWT | Get own org details |
| PATCH | `/organization` | SUPER_ADMIN, HR_ADMIN | Update name, color, logo, flags |

### Frontend — SettingsPage
- HR_ADMIN can update org name, primary color, logo
- Feature flag toggles (recruitment, performance, compliance, announcements)
- Changes immediately reflected in Sidebar color and nav items

---

## 6. Departments

### What It Does
Defines organizational units. Each department can have a head, a default attendance mode, and a code for reporting.

### Key Logic
- `code` is unique per organization (e.g., `ENG`, `HR`, `FIN`)
- `defaultAttendanceMode` determines how employees in this department clock in by default: `IP_WHITELIST`, `GEO_FENCE`, or `KIOSK`
- `headEmployeeId` links to an Employee record

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/departments` | JWT | List all departments |
| GET | `/departments/:id` | JWT | Get one |
| POST | `/departments` | HR_ADMIN | Create |
| PATCH | `/departments/:id` | HR_ADMIN | Update |
| DELETE | `/departments/:id` | HR_ADMIN | Delete |

### Frontend — DepartmentsPage
- Table of departments with name, code, attendance mode, head employee
- Create/edit modal
- Only HR_ADMIN can create or delete

---

## 7. Employees

### What It Does
Core entity for all staff. Manages personal info, employment details, bank account, face encoding, and manager hierarchy.

### Key Logic
- Each employee has a unique `employeeCode` within the organization (e.g., `EMP001`)
- Employee → User relationship: an employee can have a login account (created via `POST /auth/register`)
- **Manager hierarchy**: `managerId` is a self-referential foreign key. Used to build the org tree
- **Probation**: `probationEndDate` gates leave types marked `blockOnProbation = true`
- **Face encoding**: stored as a binary blob after registration with face-service
- **Attendance mode**: each employee can have their own mode overriding the department default
- Employment types: `FULL_TIME`, `PART_TIME`, `CONTRACT`
- Statuses: `ACTIVE`, `ON_LEAVE`, `RESIGNED`, `TERMINATED`

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/employees` | JWT | List all (filter by departmentId) |
| GET | `/employees/tree` | HR_MANAGER+ | Full org hierarchy as nested tree |
| GET | `/employees/:id/reports` | HR_MANAGER+ | Direct reports of an employee |
| GET | `/employees/:id` | JWT | Get one employee |
| POST | `/employees` | HR_ADMIN | Create employee (+ optionally creates User) |
| PATCH | `/employees/:id` | HR_MANAGER+ | Update employee details |
| PATCH | `/employees/:id/role` | HR_ADMIN | Change user account role |
| POST | `/employees/:id/face` | HR_ADMIN | Register face encoding |

### Frontend Pages

**EmployeeListPage** (admin)
- Searchable, filterable table of all employees
- Filter by department, employment type, status
- Link to employee detail

**AddEmployeePage** (HR_ADMIN)
- Multi-section form: personal info, employment details, bank account
- Fields: firstName, lastName, email, phone, joiningDate, departmentId, employeeCode, employmentType, managerId, probationEndDate

**EmployeeDetailPage** (admin + self)
- Full profile view with tabs
- Admin can edit details, change role, register face

**OrgChartPage** (admin)
- Visual org hierarchy tree
- Recursive card layout — each card shows name, department, role
- Lines connecting parent to children

---

## 8. Attendance

### What It Does
Records daily employee check-in/check-out. Supports three verification modes, auto-absence marking, and manual corrections.

### Attendance Modes

| Mode | How It Works |
|---|---|
| `IP_WHITELIST` | Check-in only allowed from whitelisted IP ranges (office network) |
| `GEO_FENCE` | Check-in only allowed within radius of office GPS coordinates |
| `KIOSK` | Check-in via registered kiosk device token |

Each employee inherits their department's `defaultAttendanceMode` unless overridden individually.

### Check-In Logic
1. Employee calls `POST /attendance/checkin` with optional `lat/lng` or `deviceToken`
2. `AttendanceVerificationService` checks mode:
   - **IP_WHITELIST**: compares request IP against `OfficeNetwork.ipRangeStart–ipRangeEnd`
   - **GEO_FENCE**: calculates Haversine distance to nearest `OfficeLocation`, checks against `radiusMeters`
   - **KIOSK**: validates `deviceToken` against `KioskDevice` table
3. If mode check passes, optionally calls face-service for face verification
4. Creates `AttendanceDay` record with `status = PRESENT`

### Check-Out Logic
- `POST /attendance/checkout` updates `checkOut` time and calculates `workedMinutes = (checkOut - checkIn) in minutes`
- Overtime = workedMinutes beyond shift hours

### Auto-Mark Absent
- `POST /attendance/auto-mark-absent` (HR_ADMIN only)
- Finds all ACTIVE employees with no `AttendanceDay` record on given date
- Creates `ABSENT` records for them
- Designed to run daily (via cron or manual trigger)

### Daily Status
- `GET /attendance/today` → employee's own today's record
- `GET /attendance/stats` → org-wide summary: total present, absent, on leave for today

### Monthly View
- `GET /attendance/month?month=YYYY-MM` → all records for month
- HR can pass `employeeId` param to view any employee's data

### Attendance Settings (Admin)

**Office Networks** (for IP_WHITELIST mode)
- Store IP ranges like `192.168.1.1` → `192.168.1.255`
- Multiple ranges per organization

**Office Locations** (for GEO_FENCE mode)
- Store latitude, longitude, radiusMeters
- Multiple locations (e.g., multiple office branches)

**Kiosk Devices** (for KIOSK mode)
- Register devices with label + deviceToken
- Check-in sends deviceToken, server validates

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/attendance/checkin` | JWT | Employee check-in |
| POST | `/attendance/checkout` | JWT | Employee check-out |
| GET | `/attendance/today` | JWT | Own today's status |
| GET | `/attendance/month` | JWT | Monthly attendance records |
| GET | `/attendance/stats` | HR_MANAGER+ | Today's org-wide summary |
| GET | `/attendance/networks` | HR_MANAGER+ | List office networks |
| POST | `/attendance/networks` | HR_ADMIN | Add IP range |
| PATCH | `/attendance/networks/:id` | HR_ADMIN | Update |
| DELETE | `/attendance/networks/:id` | HR_ADMIN | Delete |
| GET | `/attendance/locations` | HR_MANAGER+ | List geo-fence locations |
| POST | `/attendance/locations` | HR_ADMIN | Add location |
| PATCH | `/attendance/locations/:id` | HR_ADMIN | Update |
| DELETE | `/attendance/locations/:id` | HR_ADMIN | Delete |
| GET | `/attendance/kiosks` | HR_MANAGER+ | List kiosk devices |
| POST | `/attendance/kiosks` | HR_ADMIN | Register device |
| PATCH | `/attendance/kiosks/:id` | HR_ADMIN | Update |
| DELETE | `/attendance/kiosks/:id` | HR_ADMIN | Delete |
| POST | `/attendance/auto-mark-absent` | HR_ADMIN | Mark absent for unrecorded day |
| POST | `/attendance/correction` | JWT | Submit correction request |
| GET | `/attendance/corrections` | HR_MANAGER+ | List correction requests |
| PATCH | `/attendance/corrections/:id/review` | HR_MANAGER+ | Approve/reject correction |

### Frontend Pages

**FaceScanPage** (employee)
- Camera capture for face-based attendance
- Mode-specific instructions (GPS location request for GEO_FENCE, device auto-detected for KIOSK)
- Live check-in/out toggle

**AttendanceAdminPage** (admin)
- Monthly attendance table for all employees
- Filter by month and employee
- Shows: date, employee name, status badge, check-in time, check-out time, hours worked

**AttendanceSettingsPage** (HR_ADMIN)
- Three tabs: Networks, Locations, Kiosks
- CRUD forms for each setting type

**CorrectionPage** (both)
- Employee view: form to request correction (date, desired check-in/out times, reason)
- Admin view: filterable table (PENDING/APPROVED/REJECTED) with Approve/Reject buttons

---

## 9. Leave Management

### What It Does
Full leave lifecycle — types, requests, balances, holidays, workweek policy, encashment, and carry-forward.

### Leave Type Rules
Each leave type can be configured with:
- `maxDaysPerYear`: annual allocation
- `isPaid`: whether it's a paid leave
- `encashmentRate`: paise per day for cash-out (0 = not encashable)
- `minAdvanceNoticeDays`: must apply N days before leave start
- `blockOnProbation`: block this leave type if employee is in probation
- `maxConsecutiveDays`: maximum continuous days per request

### Leave Request Validation (server-side)
When an employee submits a request, the backend checks:
1. **Probation block**: if `leaveType.blockOnProbation = true` and `employee.probationEndDate > today`, reject
2. **Advance notice**: if `startDate - today < minAdvanceNoticeDays`, reject
3. **Consecutive days**: if `totalDays > maxConsecutiveDays`, reject
4. **Balance**: if `remaining < totalDays`, reject

### Leave Balances
- A `LeaveBalance` row exists per employee per leave type per year
- `remaining = allocated - used`
- HR can initialize balances via carry-forward process

### Leave Encashment
- Employee calls `POST /leave/encashment` with leaveTypeId and days
- Server validates balance, deducts from `remaining`, returns cash equivalent:  
  `encashedDays × encashmentRate (paise/day) = amountPaise`

### Carry-Forward
- `POST /leave/carry-forward` resets balances for new year
- Allocates fresh `maxDaysPerYear` for each employee × leave type

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/leave/types` | JWT | List leave types |
| POST | `/leave/types` | HR_ADMIN | Create leave type |
| PATCH | `/leave/types/:id` | HR_ADMIN | Update |
| DELETE | `/leave/types/:id` | HR_ADMIN | Delete |
| GET | `/leave/holidays` | JWT | List holidays |
| POST | `/leave/holidays` | HR_ADMIN | Add holiday |
| DELETE | `/leave/holidays/:id` | HR_ADMIN | Delete |
| GET | `/leave/workweek` | JWT | Get workweek policy |
| PUT | `/leave/workweek` | HR_ADMIN | Set workdays (array of 0–6) |
| POST | `/leave/request` | JWT | Submit leave request |
| GET | `/leave/requests` | JWT | List requests (own or all for HR) |
| PATCH | `/leave/requests/:id/approve` | HR_MANAGER+ | Approve |
| PATCH | `/leave/requests/:id/reject` | HR_MANAGER+ | Reject with note |
| GET | `/leave/balances` | JWT | Own leave balances |
| POST | `/leave/encashment` | JWT | Encash unused leaves |
| POST | `/leave/carry-forward` | HR_ADMIN | Annual balance reset |

### Frontend Pages

**LeavePortalPage** (employee)
- Balance cards per leave type: allocated, used, remaining
- Request leave modal: date range picker, leave type selector, reason
- Active requests list with status badges
- Encashment modal (shown only for leave types with encashmentRate > 0): slider for days, live payout preview in ₹

**LeaveAdminPage** (admin)
Three tabs:
1. **Leave Requests**: filterable by status, approve/reject with rejection note
2. **Leave Types**: table of all types with configuration
3. **Holidays**: calendar of org holidays

---

## 10. Shifts

### What It Does
Defines work shift templates and assigns them to employees or departments.

### Key Logic
- A `ShiftType` defines start/end times (e.g., "Morning: 09:00–18:00, 9h")
- Assignments can be employee-level OR department-level (mutually exclusive)
- `effectiveTo` is optional — if null, shift is ongoing
- When checking an employee's shift on a date, employee-level assignment takes priority over department-level

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/shifts/types` | JWT | List shift types |
| POST | `/shifts/types` | HR_ADMIN | Create |
| PATCH | `/shifts/types/:id` | HR_ADMIN | Update |
| DELETE | `/shifts/types/:id` | HR_ADMIN | Delete |
| GET | `/shifts/assignments` | JWT | List assignments |
| POST | `/shifts/assignments` | HR_MANAGER+ | Assign shift |
| PATCH | `/shifts/assignments/:id` | HR_MANAGER+ | Update |
| DELETE | `/shifts/assignments/:id` | HR_ADMIN | Delete |
| GET | `/shifts/employee/:id` | JWT | Get employee's shift on a date |

### Frontend — ShiftsPage
- Two tabs: Shift Types and Assignments
- Create shift type: name, start time, end time
- Create assignment: pick shift type, pick employee or department, effective from/to

---

## 11. Payroll

### What It Does
Monthly salary processing — structure definition, deduction calculation, payslip generation.

### Payroll Policy Rules
A `PayrollPolicy` is a named template of salary rules:
- Each `PayrollPolicyRule` has: name, `ruleType` (ALLOWANCE or DEDUCTION), `appliesTo`, `isPercentage`, `value`
- Example: "PF Employee" → DEDUCTION, 12% of basic
- Policies are reusable across employees

### Employee Salary Structure
- `basicSalary` (paise): the base component
- `grossSalary` (paise): total CTC
- `payrollPolicyId`: links to the rule template
- `tdsRegime`: `NEW` or `OLD` tax regime
- `ptState`: Professional Tax state code (state-specific slabs)

### Payroll Generation
When `POST /payroll/generate` runs for an employee + month:
1. Fetches `EmployeeSalary` and `PayrollPolicy`
2. Applies each rule (fixed or percentage of basic)
3. Calculates statutory deductions:
   - **PF (Employee)**: 12% of basic (capped at ₹1800/month)
   - **PF (Employer)**: 12% of basic
   - **ESI (Employee)**: 0.75% of gross (if gross ≤ ₹21,000/month)
   - **ESI (Employer)**: 3.25% of gross
   - **PT**: state-specific professional tax slab
   - **TDS**: estimated annual tax ÷ 12
4. `netSalary = grossSalary - all deductions`
5. Creates `GeneratedPayroll` record with full `SalaryBreakdown`
6. Queues payslip PDF generation via document-service

### Payroll Statuses
`DRAFT` → `APPROVED` → `PAID`

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/payroll/policies` | HR_MANAGER+ | List policies |
| POST | `/payroll/policies` | HR_ADMIN | Create |
| PATCH | `/payroll/policies/:id` | HR_ADMIN | Update |
| DELETE | `/payroll/policies/:id` | HR_ADMIN | Delete |
| POST | `/payroll/salary/:employeeId` | HR_ADMIN | Set salary structure |
| GET | `/payroll/salary/:employeeId` | HR_MANAGER+ | Get salary |
| GET | `/payroll/salaries` | HR_MANAGER+ | List all salaries |
| POST | `/payroll/generate` | HR_ADMIN | Generate for one employee |
| POST | `/payroll/generate/all` | HR_ADMIN | Generate for all employees |
| GET | `/payroll/generated` | HR_MANAGER+ | List generated payrolls |
| GET | `/payroll/my` | JWT | Employee's own payslips |
| PATCH | `/payroll/:id/approve` | HR_ADMIN | Approve payroll |

### Frontend Pages

**SalariesPage** — HR view of all employee salary structures  
**PayrollPoliciesPage** — create/manage reusable policy rule templates  
**PayrollGeneratePage** — select month, generate for all or individual employees, approve  
**PayslipPage** (employee) — list of own monthly payslips with breakdown; PDF download link

---

## 12. Salary Advance

### What It Does
Employees request salary advance loans. Approved amounts are deducted from future payroll in installments.

### Key Logic
- Amount is stored in paise
- `totalMonths`: how many months to spread the deduction
- `deductFromMonth/Year`: starting deduction month
- `deductedMonths`: how many months have been deducted so far
- Status: `PENDING → APPROVED/REJECTED → REPAID`
- HR_MANAGER can approve and reject (not just HR_ADMIN)

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/payroll/advance` | JWT | Request advance |
| GET | `/payroll/advances/my` | JWT | Own advance history |
| GET | `/payroll/advances` | HR_MANAGER+ | All advances |
| PATCH | `/payroll/advances/:id/approve` | HR_MANAGER+ | Approve |
| PATCH | `/payroll/advances/:id/reject` | HR_MANAGER+ | Reject |

### Frontend — SalaryAdvancePage (dual view)

**Employee view**
- "Request Advance" button + form: amount in ₹, repay months, reason
- Live calculation: monthly deduction preview = amount ÷ totalMonths
- Shows deduction start month
- Table of own advances with status badges

**Admin view**
- Table of all employee advances with employee name, amount, status, spread
- Approve / Reject buttons per pending row
- Shows deduction month schedule

---

## 13. Expenses

### What It Does
Employee expense claims — submit, approve, and reimburse business expenses.

### Workflow
`PENDING → APPROVED/REJECTED → REIMBURSED`

- HR_MANAGER can approve or reject
- Only HR_ADMIN can mark as reimbursed (financial disbursement)
- Amounts stored in paise

### Categories
`TRAVEL`, `FOOD`, `ACCOMMODATION`, `OFFICE_SUPPLIES`, `MEDICAL`, `TRAINING`, `SHOPPING`, `OTHER`

### CSV Export
`GET /expenses/export/csv` returns a `Content-Disposition: attachment` CSV with all expense records. HR_MANAGER+ can export. Filterable by status.

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/expenses` | JWT | Submit expense claim |
| GET | `/expenses` | JWT | List expenses |
| GET | `/expenses/:id` | JWT | Get one |
| PATCH | `/expenses/:id` | JWT | Update own (PENDING only) |
| DELETE | `/expenses/:id` | JWT | Delete own (PENDING only) |
| PATCH | `/expenses/:id/approve` | HR_MANAGER+ | Approve |
| PATCH | `/expenses/:id/reject` | HR_MANAGER+ | Reject |
| PATCH | `/expenses/:id/reimburse` | HR_ADMIN | Mark reimbursed (paise) |
| GET | `/expenses/export/csv` | HR_MANAGER+ | Download CSV |

### Frontend — ExpensesPage
- Status filter tabs: All / Pending / Approved / Rejected / Reimbursed
- Submit expense form: category, amount (₹), date, description
- Table columns: category, amount, date, description, status badge, action buttons
- **Approve/Reject**: visible to HR_MANAGER+ (`canApproveExpenses`)
- **Reimburse button**: only visible to HR_ADMIN+ (`canManagePayroll`)
- **Export CSV**: visible to HR_MANAGER+ (`canApproveExpenses`)

---

## 14. Worklog

### What It Does
Daily task tracking — employees log what they worked on each day with time, type, project, and client info.

### Task Types
`FEATURE`, `BUG_FIX`, `MEETING`, `TRAINING`, `SUPPORT`, `OTHER`

### Task Statuses
`PENDING → IN_PROGRESS → COMPLETED`

### Project Fields
Each entry optionally carries `projectName`, `clientName`, and `billable` flag — useful for agencies billing clients.

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/worklog` | JWT | Create worklog entry |
| GET | `/worklog` | JWT | List entries (own or filtered for HR) |
| PATCH | `/worklog/:id/start` | JWT | Mark in progress |
| PATCH | `/worklog/:id/complete` | JWT | Mark completed |
| PATCH | `/worklog/:id` | JWT | Edit entry |
| DELETE | `/worklog/:id` | JWT | Delete entry |

### Frontend — WorklogPage (employee)
- Date picker to browse by day
- "+ Add Task" collapsible form: title, description, task type, project name, client name, billable checkbox
- Task cards with status badge and Start / Complete action buttons
- Project/client/billable info shown on card if present

---

## 15. Recruitment

> Feature-flagged — only visible if `featureFlags.recruitment = true`

### What It Does
Manages end-to-end hiring — job postings, candidate applications, multi-round interviews.

### Application Lifecycle
`APPLIED → SCREENING → INTERVIEW → OFFERED / REJECTED`

### Interview Rounds
Each application can have multiple `InterviewRound` records:
- `roundNumber`: 1, 2, 3...
- `roundType`: e.g., "Technical", "HR", "Culture Fit"
- `conductedById`: HR employee who ran the round
- `scheduledAt`: datetime
- `result`: outcome notes
- Links to the JobApplication

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/recruitment/postings` | JWT | List job postings |
| POST | `/recruitment/postings` | HR_ADMIN | Create posting |
| PATCH | `/recruitment/postings/:id` | HR_ADMIN | Update |
| PATCH | `/recruitment/postings/:id/close` | HR_ADMIN | Close posting |
| GET | `/recruitment/postings/:id/applications` | HR_MANAGER+ | List applications |
| POST | `/recruitment/postings/:id/applications` | HR_MANAGER+ | Add application |
| PATCH | `/recruitment/applications/:id/status` | HR_MANAGER+ | Update status |
| POST | `/recruitment/applications/:id/rounds` | HR_MANAGER+ | Add interview round |
| GET | `/recruitment/applications/:id/rounds` | HR_MANAGER+ | List rounds |

### Frontend Pages

**JobPostingsPage**
- Cards for each open job posting
- Create posting modal: title, department, description, salary range
- Link to applications for each posting

**ApplicationsPage** (Kanban Board)
- Kanban-style columns: APPLIED, SCREENING, INTERVIEW, OFFERED, REJECTED
- Drag or use "Move" button to change status
- Each application card shows candidate name, email, interview date
- **Rounds button** per card → opens Interview Rounds modal:
  - List of existing rounds with type, date, result
  - Add round form: round number, type, scheduled date, notes

---

## 16. Performance Reviews

> Feature-flagged — only visible if `featureFlags.performance = true`

### What It Does
Structured performance evaluation cycles — HR creates cycles, reviews are auto-generated per employee, managers submit ratings, employees acknowledge.

### Review Types
| Type | What Gets Created |
|---|---|
| `MANAGER` | One review per employee, reviewer = their manager |
| `SELF` | One self-review per employee |
| `PEER` | One peer review per employee (reviewer assigned separately) |
| `THREE_SIXTY` | All three types — MANAGER + SELF + PEER reviews |

### Review Workflow
`DRAFT → SUBMITTED → ACKNOWLEDGED`

1. HR creates a cycle with a reviewType
2. System auto-generates `PerformanceReview` records for all active employees
3. Managers fill in goals, rating, comments
4. Employees acknowledge with optional comments

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/performance/cycles` | JWT | List cycles |
| POST | `/performance/cycles` | HR_ADMIN | Create cycle |
| PATCH | `/performance/cycles/:id/complete` | HR_ADMIN | Complete cycle |
| GET | `/performance/reviews` | JWT | List reviews |
| PATCH | `/performance/reviews/:id/goals` | HR_MANAGER+ | Submit goals + rating |
| PATCH | `/performance/reviews/:id/reviewer` | HR_MANAGER+ | Assign reviewer |
| PATCH | `/performance/reviews/:id/acknowledge` | JWT | Employee acknowledgment |

### Frontend Pages

**CyclesPage** (admin)
- List of performance cycles with status badge
- Create cycle modal: name, start date, end date, review type selector (MANAGER/SELF/PEER/THREE_SIXTY)
- Link to reviews per cycle

**ReviewPage** (admin + employee)
- Grid of employees in the cycle
- Per-row: goals editor, overall rating (1–5), comments
- Employee acknowledgment flow

---

## 17. Compliance

> Feature-flagged — only visible if `featureFlags.compliance = true`

### What It Does
Generates statutory compliance reports (PF, ESI, PT, FORM16, SALARY_REGISTER) asynchronously via document-service.

### Workflow
1. HR requests a report via `POST /compliance/reports`
2. Record created with `status = PENDING`, job queued to document-service
3. Document-service generates PDF/Excel, uploads to Supabase
4. Calls back `PATCH /compliance/reports/:id/file-url` (internal) to store URL
5. Status becomes `GENERATED`
6. HR downloads via stored URL

### Report Types
- `PF` — Provident Fund monthly return
- `ESI` — Employee State Insurance return
- `PT` — Professional Tax return
- `FORM16` — Annual TDS certificate
- `SALARY_REGISTER` — Monthly salary register

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/compliance/reports` | HR_ADMIN | List reports |
| POST | `/compliance/reports` | HR_ADMIN | Request new report |
| PATCH | `/compliance/reports/:id/file-url` | InternalSecret | Callback from doc-service |

### Frontend — CompliancePage
- List of requested reports with type, period, status
- Request report form: select type, select month/year
- Download link once GENERATED

---

## 18. Announcements

### What It Does
Company-wide or department-specific announcements with priority levels, expiry, and read-receipt tracking.

### Key Logic
- `priority`: LOW, MEDIUM, HIGH → color-coded badge
- `expiresAt`: optional expiry removes it from active feed
- **Read receipts**: when a non-admin employee views announcements, frontend auto-calls `POST /announcements/:id/read` for unread ones
- **Read count**: admins see "N read" on each announcement card
- HR_MANAGER can **create** announcements but only HR_ADMIN can **delete** them

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/announcements` | JWT | List all (includes `isRead`, `readCount`) |
| POST | `/announcements` | HR_MANAGER+ | Create |
| POST | `/announcements/:id/read` | JWT | Mark as read |
| GET | `/announcements/:id/read-count` | HR_MANAGER+ | Get read count |
| DELETE | `/announcements/:id` | HR_ADMIN | Delete |

### Frontend — AnnouncementsPage (shared for admin and employee)
- Cards per announcement: title, priority badge, body, expiry date
- **Admin view**: shows "N read" count per card, Create button, Remove button (HR_ADMIN only)
- **Employee view**: auto-marks all visible unread announcements as read on page load

---

## 19. In-App Notifications

### What It Does
Real-time bell notifications in the header — HR can push notifications to employees; employees see them with unread badge and dropdown.

### Key Logic
- `InAppNotification` records per user
- `readAt` is null if unread
- Bell polls `GET /notifications/inbox` every 30 seconds (paused when tab is unfocused)
- Unread count shown as red badge (capped at "99+")
- Clicking a notification marks it read
- "Mark all read" button clears all

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/notifications/inbox` | JWT | Returns `{ notifications, unreadCount }` |
| PATCH | `/notifications/read-all` | JWT | Mark all as read |
| PATCH | `/notifications/:id/read` | JWT | Mark one as read |

### Frontend — NotificationBell (in Header)
- SVG bell icon with red badge for unread count
- Dropdown on click: shows last 50 notifications
- Unread notifications: light blue background (`bg-blue-50`) + blue dot
- Read notifications: white background
- Relative timestamp: "2m ago", "3h ago", "1d ago"
- "Mark all read" button (only shown when unreadCount > 0)
- Escape key closes dropdown
- Click-outside closes dropdown
- Stops polling when browser tab is not focused (`skipPollingIfUnfocused: true`)

---

## 20. Attendance Corrections

### What It Does
Employees submit requests to correct their attendance records. HR reviews and applies approved corrections.

### Key Logic
- Employee submits: date, desired check-in time, desired check-out time, reason
- Correction goes to `PENDING` status
- On **APPROVE**: backend updates the `AttendanceDay` record with corrected times and recalculates `workedMinutes`
- On **REJECT**: record kept as-is with rejection note

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/attendance/correction` | JWT | Submit correction request |
| GET | `/attendance/corrections` | HR_MANAGER+ | List all (filter by status) |
| PATCH | `/attendance/corrections/:id/review` | HR_MANAGER+ | Approve or reject |

### Frontend — CorrectionPage (dual view)

**Employee view**
- Date picker, time pickers (check-in, check-out), reason textarea
- Submit button

**Admin view**
- Filter buttons: Pending / Approved / Rejected
- Table: employee name, date, requested times, reason, status badge
- Approve / Reject buttons for PENDING rows

---

## 21. Audit Log

### What It Does
Automatic immutable record of all data changes — who changed what, when, from where.

### How It Works
`AuditLogInterceptor` is registered globally as an `APP_INTERCEPTOR`. It:
1. Checks if the route is a mutating method (POST, PATCH, PUT, DELETE)
2. Fires **after** the response using `tap()` (fire-and-forget — never fails a request)
3. Extracts: `userId` from JWT, `action` (CREATE/UPDATE/DELETE), `entity` (from URL path), `entityId`, `changes` (sanitized request body), `ip` from headers

All writes are captured automatically without any module needing to opt in.

### API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/audit-logs` | HR_ADMIN | Paginated, filterable log |

**Query params**: `page`, `limit`, `entity`, `userId`, `from` (date), `to` (date)

### Frontend — AuditLogPage (HR_ADMIN only)

- Filter bar: entity name input, date range (from/to), Clear button
- Table: Timestamp, User email, Action badge (color-coded: CREATE=green, UPDATE=blue, DELETE=red), Entity, Entity ID (truncated), Changes (truncated JSON)
- Pagination: page X of Y, Previous/Next buttons
- Shows total entry count

---

## 22. Face Recognition Service

### What It Does
Standalone Python FastAPI service for face encoding (registration) and face verification (check-in validation).

### How It Integrates
- `core-api` calls `face-service` via internal HTTP (`FACE_SERVICE_URL`)
- **Registration**: `POST /face/register` — accepts `imageBase64`, returns face encoding, stored in `Employee.faceEncoding`
- **Verification**: `POST /face/verify` — accepts `imageBase64` + stored encoding, returns `{ matched: bool, confidence: float }`
- `faceConfidence` stored in `AttendanceDay` for each verified check-in

### Frontend — FaceScanPage
- Uses browser `getUserMedia` API to capture camera stream
- Capture button sends base64 image to core-api
- Core-api calls face-service and returns match result
- Shows success/failure feedback with confidence score

---

## 23. Document Service

### What It Does
Async PDF generation using Puppeteer. Handles payslip generation triggered by payroll module.

### Payslip Flow
1. `POST /payroll/generate` creates `GeneratedPayroll` record
2. Core-api enqueues job to BullMQ `documents` queue (Redis)
3. Document-service worker picks up job
4. Renders HTML payslip template with salary breakdown
5. Generates PDF via Puppeteer
6. Uploads to Supabase Storage
7. Calls back `PATCH /api/documents/payslip-url/:payrollId` (internal, with `INTERNAL_SECRET` header)
8. Core-api stores the Supabase URL in `GeneratedPayroll.payslipUrl`

---

## 24. Notification Service

### What It Does
Async email and WhatsApp message delivery triggered by system events.

### How It Works
- Core-api enqueues notification jobs to BullMQ `notifications` queue (Redis)
- Notification-service worker picks up jobs
- Routes to email (SMTP) or WhatsApp (3rd-party API) based on channel
- Updates `NotificationLog.status` to `SENT` or `FAILED` via internal callback
- SMTP credentials from env: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`

### Triggered For
- Leave approval/rejection
- Expense approval/rejection
- Salary advance approval/rejection
- Payslip ready
- Announcement posted

---

## 25. Frontend UI — Admin Layout

### Access
Roles: `SUPER_ADMIN`, `HR_ADMIN`, `HR_MANAGER`, `DEPT_HEAD`

### Layout Structure
```
┌─────────────────────────────────────────┐
│  Sidebar (60px wide)  │  Header         │
│                       ├─────────────────┤
│  Nav items filtered   │  Page Content   │
│  by role              │  (scrollable)   │
└──────────────────────────────────────────┘
```

### Sidebar Navigation (role-filtered)

| Nav Item | Path | Min Role |
|---|---|---|
| Dashboard | `/dashboard` | DEPT_HEAD |
| Employees | `/employees` | HR_MANAGER |
| Org Chart | `/employees/org-chart` | HR_MANAGER |
| Departments | `/departments` | HR_ADMIN |
| Attendance | `/attendance` | DEPT_HEAD |
| Attendance Settings | `/attendance-settings` | HR_ADMIN |
| Corrections | `/attendance/corrections` | HR_MANAGER |
| Leave | `/leave` | HR_MANAGER |
| Payroll | `/payroll` | HR_ADMIN |
| Salary Advance | `/payroll/advance` | HR_MANAGER |
| Shifts | `/shifts` | HR_ADMIN |
| Expenses | `/expenses` | HR_MANAGER |
| Recruitment | `/recruitment` | HR_MANAGER |
| Performance | `/performance` | DEPT_HEAD |
| Compliance | `/compliance` | HR_ADMIN |
| Announcements | `/announcements` | DEPT_HEAD |
| Audit Log | `/audit-log` | HR_ADMIN |
| Settings | `/settings` | HR_ADMIN |

Feature-flagged items (Recruitment, Performance, Compliance) are hidden if the feature flag is off.

### Header
- Organization name with branded color dot
- Notification Bell (unread badge, dropdown)
- Logged-in user email + role badge
- Logout button

### Admin Pages Summary

| Page | Purpose |
|---|---|
| DashboardPage | Overview stats — headcount, today's attendance, pending leaves, pending expenses |
| EmployeeListPage | Searchable table of all employees |
| OrgChartPage | Hierarchical org tree visualization |
| AddEmployeePage | Multi-field create employee form |
| EmployeeDetailPage | Full employee profile — edit, bank details, face register |
| DepartmentsPage | Department CRUD table |
| AttendanceAdminPage | Monthly attendance table, per-employee filter |
| AttendanceSettingsPage | Manage networks, locations, kiosks |
| CorrectionPage | Review and approve attendance corrections |
| LeaveAdminPage | Leave requests, leave types, holidays tabs |
| SalariesPage | Employee salary structures |
| PayrollPoliciesPage | Payroll rule templates |
| PayrollGeneratePage | Generate/approve monthly payrolls |
| SalaryAdvancePage | All advance requests with approve/reject |
| ShiftsPage | Shift types and assignments |
| ExpensesPage | Expense claims with approve/reimburse |
| JobPostingsPage | Job listings |
| ApplicationsPage | Kanban recruitment board with interview rounds |
| CyclesPage | Performance review cycle management |
| ReviewPage | Submit and acknowledge reviews |
| CompliancePage | Statutory report requests |
| AnnouncementsPage | Create/manage company announcements |
| AuditLogPage | Immutable audit trail viewer |
| SettingsPage | Org name, color, logo, feature flags |

---

## 26. Frontend UI — Employee Layout

### Access
Role: `EMPLOYEE`

### Layout Structure
Same sidebar + header + content layout, but with a simplified sidebar menu.

### Sidebar Navigation

| Nav Item | Path |
|---|---|
| Profile | `/employee/profile` |
| Attendance | `/employee/attendance` |
| Leave | `/employee/leave` |
| Payslip | `/employee/payslip` |
| Worklog | `/employee/worklog` |
| Announcements | `/employee/announcements` |
| Corrections | `/employee/attendance-correction` |
| Salary Advance | `/employee/salary-advance` |

### Employee Pages Summary

| Page | Purpose |
|---|---|
| EmployeeDetailPage | Own profile view (read-mostly) |
| FaceScanPage | Daily check-in / check-out via face + mode verification |
| LeavePortalPage | View balances, submit leave, encash leaves |
| PayslipPage | View monthly payslips with full breakdown |
| WorklogPage | Daily task log with project/billable fields |
| AnnouncementsPage | Read company announcements (auto-marks as read) |
| CorrectionPage | Submit attendance correction request |
| SalaryAdvancePage | Request advance, view own advance history |

---

## 27. Frontend Patterns & Conventions

### State Management
```
Redux Store
├── auth (user, accessToken, refreshToken, status)
└── api (RTK Query: auto-generated cache per tag)
```

### RTK Query Pattern
Every API module uses `api.injectEndpoints()`:
```typescript
// Every query unwraps the { data, meta } envelope
transformResponse: (res: any) => res.data

// Cache coherency via tags
providesTags: ['Leave']
invalidatesTags: ['Leave']
```

### Auto-Refresh Token Flow
`baseQueryWithReauth` in `api.ts`:
1. Any request returning 401 automatically attempts token refresh
2. If refresh succeeds → retries original request
3. If refresh fails → dispatches `logout()` → user sent to login

### Role-Based Rendering
```typescript
const { isHrAdmin, canApproveExpenses, canManagePayroll } = useAuth();

// Financial operation — HR_ADMIN only
{canManagePayroll && <Button onClick={handleReimburse}>Reimburse</Button>}

// Operational — HR_MANAGER and above
{canApproveExpenses && <Button onClick={handleApprove}>Approve</Button>}
```

### Feature Flag Rendering
```typescript
const recruitmentEnabled = useFeatureFlag('recruitment');
// Returns boolean from org.featureFlags.recruitment
```

### Currency Display
```typescript
`₹${(amountPaise / 100).toLocaleString('en-IN')}`
// e.g., 250000 paise → "₹2,500"
```

### Lazy Loading
All page components are `lazy()` imported:
```typescript
const ExpensesPage = lazy(() => import('@/features/expenses/ExpensesPage'));
// Wrapped in <Suspense fallback={<Spinner />}>
```

### Form Pattern
- `react-hook-form` for all forms
- `react-toastify` for success/error notifications
- Optional fields filtered before submission:
  ```typescript
  Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined))
  ```

### TailwindCSS v4 Notes
- Brand color always as inline style: `style={{ backgroundColor: org?.primaryColor ?? '#1E3A5F' }}`
- No arbitrary value classes like `bg-[#1E3A5F]` — not supported in v4

---

## 28. Database Models Reference

### Enums

| Enum | Values |
|---|---|
| `Role` | SUPER_ADMIN, HR_ADMIN, HR_MANAGER, DEPT_HEAD, EMPLOYEE |
| `AttendanceMode` | IP_WHITELIST, GEO_FENCE, KIOSK |
| `AttendanceStatus` | PRESENT, ABSENT, HALF_DAY, ON_LEAVE |
| `LeaveStatus` | PENDING, APPROVED, REJECTED |
| `ExpenseStatus` | PENDING, APPROVED, REJECTED, REIMBURSED |
| `EmploymentType` | FULL_TIME, PART_TIME, CONTRACT |
| `EmployeeStatus` | ACTIVE, ON_LEAVE, RESIGNED, TERMINATED |
| `PayrollStatus` | DRAFT, APPROVED, PAID |
| `TdsRegime` | NEW, OLD |
| `RuleType` | ALLOWANCE, DEDUCTION |
| `JobPostingStatus` | OPEN, CLOSED, ON_HOLD |
| `ApplicationStatus` | APPLIED, SCREENING, INTERVIEW, OFFERED, REJECTED |
| `ReviewStatus` | DRAFT, SUBMITTED, ACKNOWLEDGED |
| `ReviewType` | MANAGER, SELF, PEER |
| `ComplianceReportType` | PF, ESI, PT, FORM16, SALARY_REGISTER |
| `ComplianceStatus` | PENDING, GENERATED, FAILED |
| `NotificationStatus` | QUEUED, SENT, FAILED |
| `NotificationChannel` | EMAIL, WHATSAPP |
| `WorklogStatus` | PENDING, IN_PROGRESS, COMPLETED |
| `TaskType` | FEATURE, BUG_FIX, MEETING, TRAINING, SUPPORT, OTHER |
| `CorrectionStatus` | PENDING, APPROVED, REJECTED |
| `AdvanceStatus` | PENDING, APPROVED, REJECTED, REPAID |
| `Priority` | LOW, MEDIUM, HIGH |

### Core Models

| Model | Key Fields | Relations |
|---|---|---|
| `Organization` | id, name, primaryColor, timezone, featureFlags (JSON) | → all models |
| `User` | id, organizationId, email, role, passwordHash, refreshToken | → Employee |
| `Employee` | id, organizationId, departmentId, employeeCode, firstName, lastName, managerId, probationEndDate, faceEncoding | → User, Department, self |
| `Department` | id, organizationId, name, code, headEmployeeId, defaultAttendanceMode | → Employee |
| `AttendanceDay` | id, organizationId, employeeId, date, checkIn, checkOut, status, workedMinutes, faceConfidence | → Employee |
| `MonthlyAttendanceSummary` | id, organizationId, employeeId, periodMonth, periodYear, presentDays, workedMinutes | → Employee |
| `LeaveType` | id, organizationId, name, maxDaysPerYear, encashmentRate, blockOnProbation, maxConsecutiveDays | — |
| `LeaveRequest` | id, organizationId, employeeId, leaveTypeId, startDate, endDate, totalDays, status | → Employee, LeaveType |
| `LeaveBalance` | id, organizationId, employeeId, leaveTypeId, year, allocated, used, remaining | → Employee, LeaveType |
| `ShiftType` | id, organizationId, name, startTime, endTime, totalHours | — |
| `ShiftAssignment` | id, organizationId, shiftTypeId, employeeId?, departmentId?, effectiveFrom, effectiveTo | → ShiftType, Employee?, Department? |
| `EmployeeSalary` | id, organizationId, employeeId, basicSalary, grossSalary, tdsRegime | → Employee, PayrollPolicy |
| `GeneratedPayroll` | id, organizationId, employeeId, periodMonth, periodYear, netSalary, pfEmployee, esiEmployee, tds, status, payslipUrl | → Employee |
| `SalaryAdvance` | id, organizationId, employeeId, amount, status, deductedMonths, totalMonths | → Employee |
| `Expense` | id, organizationId, employeeId, category, amount, status, reimbursedAt | → Employee |
| `WorklogEntry` | id, organizationId, employeeId, taskType, title, projectName, billable, clientName, status, date | → Employee |
| `JobPosting` | id, organizationId, departmentId, title, status | → Department |
| `JobApplication` | id, organizationId, jobPostingId, candidateName, status, offeredSalary | → JobPosting |
| `InterviewRound` | id, organizationId, applicationId, roundNumber, roundType, result | → JobApplication |
| `PerformanceCycle` | id, organizationId, name, startDate, endDate, status, reviewType | — |
| `PerformanceReview` | id, organizationId, cycleId, employeeId, reviewerId, goals (JSON), overallRating, status | → PerformanceCycle, Employee |
| `ComplianceReport` | id, organizationId, type, periodMonth, periodYear, status, fileUrl | — |
| `Announcement` | id, organizationId, title, body, priority, expiresAt | — |
| `AnnouncementRead` | id, announcementId, employeeId, readAt | → Announcement, Employee |
| `InAppNotification` | id, organizationId, employeeId, title, body, type, readAt | → Employee |
| `NotificationLog` | id, organizationId, employeeId, event, channel, status | → Employee |
| `AttendanceCorrection` | id, organizationId, employeeId, date, requestedCheckIn, requestedCheckOut, reason, status | → Employee |
| `AuditLog` | id, organizationId, userId, action, entity, entityId, changes (JSON), ip, createdAt | → User |
| `OfficeNetwork` | id, organizationId, label, ipRangeStart, ipRangeEnd | — |
| `OfficeLocation` | id, organizationId, label, latitude, longitude, radiusMeters | — |
| `KioskDevice` | id, organizationId, label, deviceToken, isActive | — |

---

## 29. API Endpoints Reference

### Authentication
```
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/logout
GET    /api/auth/me
POST   /api/auth/register               [InternalSecret]
```

### Organization
```
POST   /api/organizations               [InternalSecret]
GET    /api/organization
PATCH  /api/organization
```

### Departments
```
GET    /api/departments
GET    /api/departments/:id
POST   /api/departments
PATCH  /api/departments/:id
DELETE /api/departments/:id
```

### Employees
```
GET    /api/employees
GET    /api/employees/tree
GET    /api/employees/:id/reports
GET    /api/employees/:id
POST   /api/employees
PATCH  /api/employees/:id
PATCH  /api/employees/:id/role
POST   /api/employees/:id/face
```

### Attendance
```
POST   /api/attendance/checkin
POST   /api/attendance/checkout
GET    /api/attendance/today
GET    /api/attendance/month
GET    /api/attendance/stats
GET    /api/attendance/networks
POST   /api/attendance/networks
PATCH  /api/attendance/networks/:id
DELETE /api/attendance/networks/:id
GET    /api/attendance/locations
POST   /api/attendance/locations
PATCH  /api/attendance/locations/:id
DELETE /api/attendance/locations/:id
GET    /api/attendance/kiosks
POST   /api/attendance/kiosks
PATCH  /api/attendance/kiosks/:id
DELETE /api/attendance/kiosks/:id
POST   /api/attendance/auto-mark-absent
POST   /api/attendance/correction
GET    /api/attendance/corrections
PATCH  /api/attendance/corrections/:id/review
```

### Leave
```
GET    /api/leave/types
POST   /api/leave/types
PATCH  /api/leave/types/:id
DELETE /api/leave/types/:id
GET    /api/leave/holidays
POST   /api/leave/holidays
DELETE /api/leave/holidays/:id
GET    /api/leave/workweek
PUT    /api/leave/workweek
POST   /api/leave/request
GET    /api/leave/requests
PATCH  /api/leave/requests/:id/approve
PATCH  /api/leave/requests/:id/reject
GET    /api/leave/balances
POST   /api/leave/encashment
POST   /api/leave/carry-forward
```

### Shifts
```
GET    /api/shifts/types
POST   /api/shifts/types
PATCH  /api/shifts/types/:id
DELETE /api/shifts/types/:id
GET    /api/shifts/assignments
POST   /api/shifts/assignments
PATCH  /api/shifts/assignments/:id
DELETE /api/shifts/assignments/:id
GET    /api/shifts/employee/:id
```

### Payroll
```
GET    /api/payroll/policies
POST   /api/payroll/policies
PATCH  /api/payroll/policies/:id
DELETE /api/payroll/policies/:id
POST   /api/payroll/salary/:employeeId
GET    /api/payroll/salary/:employeeId
GET    /api/payroll/salaries
POST   /api/payroll/generate
POST   /api/payroll/generate/all
GET    /api/payroll/generated
GET    /api/payroll/my
PATCH  /api/payroll/:id/approve
POST   /api/payroll/advance
GET    /api/payroll/advances/my
GET    /api/payroll/advances
PATCH  /api/payroll/advances/:id/approve
PATCH  /api/payroll/advances/:id/reject
```

### Expenses
```
POST   /api/expenses
GET    /api/expenses
GET    /api/expenses/export/csv
GET    /api/expenses/:id
PATCH  /api/expenses/:id
DELETE /api/expenses/:id
PATCH  /api/expenses/:id/approve
PATCH  /api/expenses/:id/reject
PATCH  /api/expenses/:id/reimburse
```

### Worklog
```
POST   /api/worklog
GET    /api/worklog
PATCH  /api/worklog/:id/start
PATCH  /api/worklog/:id/complete
PATCH  /api/worklog/:id
DELETE /api/worklog/:id
```

### Recruitment
```
GET    /api/recruitment/postings
POST   /api/recruitment/postings
PATCH  /api/recruitment/postings/:id
PATCH  /api/recruitment/postings/:id/close
GET    /api/recruitment/postings/:id/applications
POST   /api/recruitment/postings/:id/applications
PATCH  /api/recruitment/applications/:id/status
POST   /api/recruitment/applications/:id/rounds
GET    /api/recruitment/applications/:id/rounds
```

### Performance
```
GET    /api/performance/cycles
POST   /api/performance/cycles
PATCH  /api/performance/cycles/:id/complete
GET    /api/performance/reviews
PATCH  /api/performance/reviews/:id/goals
PATCH  /api/performance/reviews/:id/reviewer
PATCH  /api/performance/reviews/:id/acknowledge
```

### Compliance
```
GET    /api/compliance/reports
POST   /api/compliance/reports
PATCH  /api/compliance/reports/:id/file-url      [InternalSecret]
```

### Announcements
```
GET    /api/announcements
POST   /api/announcements
POST   /api/announcements/:id/read
GET    /api/announcements/:id/read-count
DELETE /api/announcements/:id
```

### Notifications
```
GET    /api/notifications/inbox
PATCH  /api/notifications/read-all
PATCH  /api/notifications/:id/read
PATCH  /api/notifications/log/:id               [InternalSecret]
GET    /api/notifications/log
```

### Documents
```
PATCH  /api/documents/payslip-url/:payrollId    [InternalSecret]
```

### Audit Log
```
GET    /api/audit-logs
```

---

*Generated: 2026-04-08 | Yaway HRMS v1.0*
