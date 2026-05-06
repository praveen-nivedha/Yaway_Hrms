# Yaway HRMS — Feature Flow Guide

End-to-end data flow for every major feature. Covers frontend → API → service → DB → side effects.

---

## Table of Contents

1. [Authentication & Sessions](#1-authentication--sessions)
2. [Employee Onboarding](#2-employee-onboarding)
3. [Attendance — IP Whitelist](#3-attendance--ip-whitelist)
4. [Attendance — Geo Fence](#4-attendance--geo-fence)
5. [Attendance — Kiosk (Face)](#5-attendance--kiosk-face)
6. [Leave Management](#6-leave-management)
7. [Payroll Generation](#7-payroll-generation)
8. [Salary Advance](#8-salary-advance)
9. [Payslip Download](#9-payslip-download)
10. [Expenses](#10-expenses)
11. [Worklog](#11-worklog)
12. [Face Registration](#12-face-registration)
13. [Email Notifications](#13-email-notifications)
14. [In-App Notifications](#14-in-app-notifications)
15. [Announcements](#15-announcements)
16. [Recruitment](#16-recruitment)
17. [Performance Reviews](#17-performance-reviews)
18. [Audit Log](#18-audit-log)

---

## 1. Authentication & Sessions

### Login

```
web: LoginPage.tsx
  → POST /api/auth/login  { email, password }
  → AuthController.login()
  → AuthService.login()
    → prisma.user.findUnique({ where: { email } })
    → bcrypt.compare(password, user.passwordHash)
    → jwtService.sign({ sub: user.id, ... })  [access token 15m]
    → jwtService.sign({ sub: user.id })       [refresh token 7d]
    → bcrypt.hash(refreshToken) → prisma.user.update({ refreshToken: hash })
  ← { accessToken, refreshToken, user }
  → authSlice.setCredentials()  [stored in Redux + localStorage]
```

### Token Refresh

```
web: baseQuery (apps/web/src/app/api.ts)
  → on 401 → POST /api/auth/refresh  { refreshToken }
  → AuthController.refresh()
  → AuthService.refreshToken()
    → jwtService.verify(token)
    → prisma.user.findUnique()
    → bcrypt.compare(token, user.refreshToken)
    → issue new accessToken + refreshToken
    → update DB hash
  ← { accessToken, refreshToken }
  → retry original request with new token
```

### Guards (every protected endpoint)

```
JwtAuthGuard → validates Bearer token → populates req.user
RolesGuard   → checks @Roles(...) decorator against req.user.role
```

**Key files:**
- `apps/core-api/src/auth/auth.service.ts`
- `apps/core-api/src/auth/auth.controller.ts`
- `apps/core-api/src/auth/guards/jwt-auth.guard.ts`
- `apps/core-api/src/auth/guards/roles.guard.ts`
- `apps/web/src/features/auth/authSlice.ts`
- `apps/web/src/app/api.ts`

---

## 2. Employee Onboarding

### Admin creates employee

```
web: EmployeesPage / OnboardModal
  → POST /api/employees/onboard  { firstName, lastName, email, departmentId, ... }
  → EmployeesController.onboard()  [Roles: SUPER_ADMIN, HR_ADMIN]
  → EmployeesService.onboard()
    → prisma.department.findFirst()   [verify dept belongs to org]
    → crypto.randomBytes(16)          [temp password]
    → bcrypt.hash(tempPassword)
    → prisma.$transaction([
        prisma.user.create({ email, passwordHash, role: EMPLOYEE })
        prisma.employee.create({ userId, organizationId, departmentId, ... })
      ])
    → notificationsQueue.add('send-email', {
        to: email,
        subject: 'Welcome',
        body: includes tempPassword
      })
  ← employee record
```

### Employee self-access restriction

```
GET /api/employees/:id
  → EmployeesController.findOne()
  → if role === EMPLOYEE:
      EmployeesService.findByUserId(req.user.id, organizationId)
      if self.id !== id → throw ForbiddenException
  → EmployeesService.findOne(id, organizationId)
```

### Offboarding

```
POST /api/employees/:id/offboarding  { type, effectiveDate, reason, ... }
  → EmployeesService.offboard()
    → prisma.employeeSeparation.create({ type, effectiveDate, ... })
    → prisma.employee.update({ status: SEPARATED })
    → prisma.user.update({ isActive: false })
  → Future payroll generation blocked if month > separation month
```

### Reinstatement

```
POST /api/employees/:id/reinstate
  → EmployeesService.reinstate()
    → prisma.employeeSeparation.update({ reinstatedAt: now })
    → prisma.employee.update({ status: ACTIVE })
    → prisma.user.update({ isActive: true })
```

**Key files:**
- `apps/core-api/src/employees/employees.service.ts`
- `apps/core-api/src/employees/employees.controller.ts`
- `apps/core-api/src/employees/dto/onboard-employee.dto.ts`

---

## 3. Attendance — IP Whitelist

```
web: AttendancePage → Clock In button
  → POST /api/attendance/clock-in
  → AttendanceController.clockIn()
  → AttendanceService.clockIn(userId, organizationId, ipAddress)
    → fetch org attendance config (mode: IP_WHITELIST, allowedIps: [...])
    → if req IP not in allowedIps → throw ForbiddenException
    → prisma.attendanceRecord.findFirst({ where: { date: today, employeeId } })
    → if already clocked in → throw BadRequestException
    → prisma.attendanceRecord.create({ clockIn: now, date: today })
  ← attendanceRecord
```

**Key files:**
- `apps/core-api/src/attendance/attendance.service.ts`
- `apps/core-api/src/attendance/attendance.controller.ts`

---

## 4. Attendance — Geo Fence

```
web: AttendancePage → sends { latitude, longitude }
  → POST /api/attendance/clock-in  { lat, lng }
  → AttendanceService.clockIn()
    → fetch org config (mode: GEO_FENCE, fenceLat, fenceLng, radiusMeters)
    → haversine distance between employee coords and fence center
    → if distance > radiusMeters → throw ForbiddenException
    → create attendanceRecord (same as IP path)
```

---

## 5. Attendance — Kiosk (Face)

```
Kiosk device: capture frame → base64 encode
  → POST /api/attendance/kiosk/verify  { imageBase64, kioskId }
  → AttendanceController.kioskVerify()  [no JWT — uses kioskSession token or INTERNAL_SECRET]
  → AttendanceService.kioskVerify()
    → POST face-service:8000/verify  { imageBase64, organizationId }
    → face-service:
        → decode base64 → OpenCV → detect face → extract 128-dim encoding
        → compare with all encodings in org (cosine similarity)
        → return { employeeId, confidence } or { matched: false }
    → if !matched → return { success: false }
    → clock in matched employee (same DB write as above)
  ← { success: true, employeeName }
```

**Key files:**
- `apps/core-api/src/attendance/attendance.service.ts`
- `apps/face-service/main.py`

---

## 6. Leave Management

### Apply for leave

```
web: LeavePage → Apply form
  → POST /api/leave  { type, startDate, endDate, reason }
  → LeaveController.create()
  → LeaveService.create(userId, organizationId, dto)
    → find employee by userId
    → count working days in range (excluding weekends/holidays)
    → fetch leaveBalance for type
    → if balance < days → throw BadRequestException
    → prisma.leaveRequest.create({ status: PENDING, ... })
  ← leaveRequest
```

### Approval flow

```
PATCH /api/leave/:id/approve   [HR_ADMIN, HR_MANAGER, DEPT_HEAD]
  → LeaveService.approve()
    → prisma.$transaction([
        leaveRequest.updateMany({ where: { id, status: PENDING }, data: { status: APPROVED } })
        leaveBalance.update({ decrement days from balance })
      ])
    → if count === 0 → throw ConflictException (optimistic lock)
    → queue notification email to employee
```

### Rejection

```
PATCH /api/leave/:id/reject
  → LeaveService.reject()
    → leaveRequest.updateMany({ where: { id, status: PENDING }, data: { status: REJECTED } })
    → balance NOT decremented
    → queue rejection notification
```

**Key files:**
- `apps/core-api/src/leave/leave.service.ts`
- `apps/core-api/src/leave/leave.controller.ts`

---

## 7. Payroll Generation

### Single employee

```
web: PayrollPage → Generate button
  → POST /api/payroll/generate?employeeId=&month=YYYY-MM
  → PayrollController.generate()  [SUPER_ADMIN, HR_ADMIN]
  → PayrollService.generatePayroll(employeeId, organizationId, month, year)
    → prisma.employee.findFirst()          [verify exists in org]
    → prisma.employeeSeparation.findFirst() [check separation]
    → if separation.effectiveDate < first day of month → throw BadRequestException
    → CalculationService.calculate(employeeId, organizationId, month, year)
        → fetch employeeSalary (basic, HRA, allowances in paise)
        → fetch payrollPolicies (PF rate, ESI ceiling, PT slabs)
        → compute gross = basic + allowances
        → PF employee = min(basic, 15000*100) * pfRate / 100
        → PF employer = same
        → ESI: if gross <= 21000*100: esiEmployee = gross * 0.0075, esiEmployer = gross * 0.0325
        → PT: lookup state slab table
        → TDS: annualize gross, subtract standard deduction (50000*100), Section 87A rebate on taxableIncome
        → net = gross - pfEmployee - esiEmployee - pt - tds - advanceDeductions
        → return { basicSalary, grossSalary, netSalary, pfEmployee, pfEmployer, esiEmployee, esiEmployer, pt, tds, breakdowns[] }
    → prisma.$transaction([
        generatedPayroll.upsert({ month, year, employeeId, ...figures, status: DRAFT })
        salaryBreakdown.deleteMany({ payrollId })
        salaryBreakdown.createMany({ breakdowns })
      ])
    → return generatedPayroll with breakdowns
```

### Bulk generation

```
POST /api/payroll/generate/all?month=YYYY-MM
  → PayrollService.generateAll()
    → prisma.employee.findMany({ status: ACTIVE })
    → Promise.allSettled(employees.map(e => generatePayroll(e.id, ...)))
    → return { succeeded: n, failed: m, errors: [...] }
```

### Approval

```
PATCH /api/payroll/:id/approve
  → PayrollService.approve()
    → generatedPayroll.update({ status: APPROVED })
    → documentsQueue.add('generate-payslip', { payrollId, employeeId, month, year })
```

**Key files:**
- `apps/core-api/src/payroll/payroll.service.ts`
- `apps/core-api/src/payroll/calculation.service.ts`
- `apps/core-api/src/payroll/payroll.controller.ts`
- `apps/core-api/src/payroll/payroll.service.spec.ts`

---

## 8. Salary Advance

### Request

```
web: AdvancePage → Request form { amount, reason, totalMonths, deductFromMonth, deductFromYear }
  → POST /api/payroll/advance
  → PayrollService.requestAdvance(userId, organizationId, dto)
    → find employee by userId
    → prisma.salaryAdvance.create({ status: PENDING, amountPaise, ... })
```

### Approval

```
PATCH /api/payroll/advances/:id/approve  [HR_ADMIN, SUPER_ADMIN]
  → PayrollService.approveAdvance()
    → salaryAdvance.updateMany({ where: { id, status: PENDING }, data: { status: APPROVED } })
    → if count === 0 → throw ConflictException
```

### Deduction during payroll calculation

```
CalculationService.calculate()
  → prisma.salaryAdvance.findMany({
      where: {
        employeeId,
        status: APPROVED,
        OR: [
          { deductFromYear: { lt: year } },
          { deductFromYear: year, deductFromMonth: { lte: month } }
        ]
      }
    })
  → monthlyDeduction = totalAmount / totalMonths
  → deduct from netSalary
  → track remaining installments
```

**Key files:**
- `apps/core-api/src/payroll/payroll.service.ts` (advance methods)

---

## 9. Payslip Download

### PDF generation (background)

```
PayrollService.approve()
  → documentsQueue.add('generate-payslip', { payrollId, employeeId })

document-service: PayslipWorker (BullMQ)
  → jobs consumed from 'documents' queue
  → fetch payroll details from core-api
  → Handlebars template → HTML → Puppeteer → PDF buffer
  → uploadPdf(buffer, filename) → Supabase Storage
      → returns storagePath (e.g. "payslips/2026-04/emp-abc.pdf")
  → createSignedUrl(storagePath, 7 days) → notificationUrl
  → PATCH /api/documents/payslip-url/:payrollId
      { storagePath, notificationUrl }   [X-Internal-Secret header]
  → core-api stores storagePath in generatedPayroll.payslipUrl
  → queues email to employee with notificationUrl
```

### On-demand URL (frontend)

```
web: PayslipPage → DownloadButton (click)
  → skip=false → GET /api/payroll/payslip/:id/url
  → PayrollController.getPayslipUrl()
  → PayrollService.getPayslipUrl(payrollId, userId, organizationId)
      → find employee by userId (ownership check)
      → generatedPayroll.findUnique({ where: { id: payrollId, employeeId } })
      → if !payroll.payslipUrl → throw NotFoundException
      → createPayslipSignedUrl(payroll.payslipUrl)  [1-hour TTL]
          → supabase.storage.from(bucket).createSignedUrl(storagePath, 3600)
  ← { url: signedUrl }
  → window.open(url, '_blank')
```

**Storage invariant:** `generatedPayroll.payslipUrl` stores the file **path**, never a signed URL. Fresh URLs are generated per-request.

**Key files:**
- `apps/document-service/src/workers/payslip.worker.ts`
- `apps/document-service/src/storage.ts`
- `apps/core-api/src/common/supabase.helper.ts`
- `apps/core-api/src/payroll/payroll.service.ts` → `getPayslipUrl()`
- `apps/core-api/src/documents/documents.controller.ts`
- `apps/web/src/features/payroll/PayslipPage.tsx`

---

## 10. Expenses

### Submit

```
web: ExpensesPage → Submit form { category, amount (rupees), date, description, receipt? }
  → POST /api/expenses
  → ExpensesController.create()  [all roles]
  → ExpensesService.create(userId, organizationId, dto, role)
    → find employee by userId
    → amount stored as paise (dto.amount * 100)
    → prisma.expense.create({ status: PENDING, employeeId, ... })
```

### HR views all vs employee views own

```
GET /api/expenses
  → ExpensesController.findAll()
    → if role in [SUPER_ADMIN, HR_ADMIN, HR_MANAGER]:
        ExpensesService.findAll(organizationId, month)
    → else:
        ExpensesService.findOwnExpenses(userId, organizationId, month)
```

### Approval flow

```
PATCH /api/expenses/:id/approve   → expense.update({ status: APPROVED, approvedBy })
PATCH /api/expenses/:id/reject    → expense.update({ status: REJECTED })
PATCH /api/expenses/:id/reimburse → expense.update({ status: REIMBURSED })  [SUPER_ADMIN, HR_ADMIN only]
```

### CSV export

```
GET /api/expenses/export/csv?status=APPROVED  [HR roles]
  → ExpensesService.findAllWithEmployee()
  → build CSV: Date,Employee,Category,Amount (Rs),Status,Description
  → res.set Content-Disposition → res.send(csv)
```

**Key files:**
- `apps/core-api/src/expenses/expenses.service.ts`
- `apps/core-api/src/expenses/expenses.controller.ts`

---

## 11. Worklog

### Submit daily worklog

```
web: WorklogPage → Log Work form { date, hoursWorked, description, projectCode? }
  → POST /api/worklog
  → WorklogController.create()
  → WorklogService.create(userId, organizationId, dto)
    → find employee by userId
    → prisma.worklog.create({ employeeId, date, hoursWorked, description, ... })
```

### HR view

```
GET /api/worklog?employeeId=&month=
  → if HR role → find all worklogs in org filtered by params
  → if EMPLOYEE → find own worklogs only (scoped by userId → employeeId)
```

### Edit/Delete

```
PATCH /api/worklog/:id → WorklogService.update() [ownership check]
DELETE /api/worklog/:id → WorklogService.remove() [ownership check]
```

**Key files:**
- `apps/core-api/src/worklog/worklog.service.ts`
- `apps/core-api/src/worklog/worklog.controller.ts`
- `apps/web/src/features/worklog/WorklogPage.tsx`

---

## 12. Face Registration

### Register face (admin)

```
web: EmployeePage → Register Face button → capture image → base64
  → POST /api/employees/:id/face  { imageBase64 }  [SUPER_ADMIN, HR_ADMIN]
  → EmployeesController.registerFace()
  → EmployeesService.registerFace(employeeId, organizationId, imageBase64)
    → POST face-service:8000/register  { imageBase64, employeeId, organizationId }
    → face-service:
        → base64 decode → numpy array → OpenCV Haar cascade face detection
        → if no face detected → { success: false, error: "No face detected" }
        → crop face → resize to 128×128 → grayscale → flatten → L2-normalize
        → store encoding in memory dict keyed by organizationId → employeeId
        → persist encodings to disk (JSON)
        → { success: true }
    → if !success → throw BadRequestException
    → prisma.employee.update({ faceRegistered: true })
  ← { faceRegistered: true }
```

### Verify face (kiosk)

```
POST face-service:8000/verify  { imageBase64, organizationId }
  → extract encoding from image (same pipeline)
  → for each stored encoding in org:
      cosine_similarity(probe, stored)
  → if max similarity > threshold (0.85) → return { employeeId, confidence }
  → else → { matched: false }
```

**Key files:**
- `apps/face-service/main.py`
- `apps/core-api/src/employees/employees.service.ts` → `registerFace()`

---

## 13. Email Notifications

### Queue a notification

```
Any service (e.g. LeaveService, PayrollService):
  → notificationsQueue.add('send-email', {
      to: 'user@example.com',
      subject: '...',
      html: '...',
      event: 'LEAVE_APPROVED'
    })
  → BullMQ enqueues job in Redis 'notifications' queue
```

### Worker processes job

```
notification-service: EmailWorker
  → consume from 'notifications' queue
  → nodemailer.createTransport({ SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS })
  → transport.sendMail({ to, subject, html })
  → prisma.notificationLog.create({
      event,
      channel: EMAIL,
      status: SENT,
      recipient: to,
      sentAt: now
    })
  → on error:
      prisma.notificationLog.create({ status: FAILED, error: err.message })
```

### View logs (admin)

```
GET /api/notifications/log
  → NotificationsController.getLogs()  [SUPER_ADMIN, HR_ADMIN]
  → return prisma.notificationLog.findMany({ orderBy: { sentAt: desc } })
```

**Key files:**
- `apps/notification-service/src/workers/email.worker.ts`
- `apps/core-api/src/notifications/notifications.controller.ts`
- `apps/web/src/features/notifications/NotificationLogsPage.tsx`

---

## 14. In-App Notifications

### Infrastructure

```
prisma.notification schema:
  id, userId, organizationId, title, body, isRead, createdAt
```

### Create notification

```
NotificationsService.createInApp(userId, organizationId, title, body)
  → prisma.notification.create({ userId, title, body, isRead: false })
```

### Read notifications

```
GET /api/notifications  → own notifications for req.user.id
PATCH /api/notifications/:id/read → notification.update({ isRead: true })
PATCH /api/notifications/read-all → notification.updateMany({ userId, isRead: true })
```

**Note:** In-app notifications are infrastructure-ready but not yet wired to business events (leave approval, payroll, etc.). Currently notification emails go out but in-app counterparts are not auto-created.

**Key files:**
- `apps/core-api/src/notifications/notifications.service.ts`
- `apps/core-api/src/notifications/notifications.controller.ts`

---

## 15. Announcements

### Create (HR)

```
web: AnnouncementsPage → New Announcement form
  → POST /api/announcements  { title, body, targetDepartmentId? }
  → AnnouncementsController.create()  [SUPER_ADMIN, HR_ADMIN, HR_MANAGER]
  → AnnouncementsService.create(organizationId, userId, dto)
    → prisma.announcement.create({ title, body, targetDepartmentId, authorId })
```

### List (all employees)

```
GET /api/announcements
  → AnnouncementsService.findAll(organizationId, employeeDepartmentId)
    → prisma.announcement.findMany({
        where: {
          organizationId,
          OR: [{ targetDepartmentId: null }, { targetDepartmentId: empDeptId }]
        }
      })
```

**Key files:**
- `apps/core-api/src/announcements/announcements.service.ts`

---

## 16. Recruitment

### Job posting

```
POST /api/recruitment/jobs  { title, description, departmentId, requirements }
  → RecruitmentService.createJob()
  → prisma.jobPosting.create({ status: OPEN, ... })
```

### Application

```
POST /api/recruitment/jobs/:id/apply  { applicantName, email, resumeUrl, coverLetter }
  → RecruitmentService.applyForJob()
    → prisma.jobApplication.create({ status: APPLIED, ... })
    → queue email confirmation to applicant
```

### Pipeline progression

```
PATCH /api/recruitment/applications/:id  { status: SCREENING | INTERVIEW | OFFER | HIRED | REJECTED }
  → RecruitmentService.updateApplication()
    → application.update({ status })
    → if HIRED → trigger employee onboarding flow
```

**Key files:**
- `apps/core-api/src/recruitment/recruitment.service.ts`
- `apps/core-api/src/recruitment/recruitment.controller.ts`

---

## 17. Performance Reviews

### Create review cycle

```
POST /api/performance/reviews  { revieweeId, reviewerId, period, dueDate }
  → PerformanceService.createReview()
  → prisma.performanceReview.create({ status: PENDING, ... })
```

### Submit review

```
PATCH /api/performance/reviews/:id  { rating, feedback, goals }
  → PerformanceService.submitReview()
    → review.update({ rating, feedback, status: SUBMITTED })
```

### List with employee enrichment

```
GET /api/performance/reviews
  → PerformanceService.findAll(organizationId)
    → prisma.performanceReview.findMany()
    → collect revieweeIds + reviewerIds
    → prisma.employee.findMany({ where: { id: { in: allIds } } })
    → build Map<id, employee>
    → reviews.map(r => ({
        ...r,
        employee: employeeMap.get(r.revieweeId),
        reviewer: employeeMap.get(r.reviewerId)
      }))
```

**Note:** `PerformanceReview` has no Prisma relation to `Employee`. Employee data is always enriched via batch lookup — never via Prisma include.

**Key files:**
- `apps/core-api/src/performance/performance.service.ts`

---

## 18. Audit Log

### Write log (any action)

```
Any service → AuditLogService.log(userId, organizationId, action, entity, entityId, metadata)
  → prisma.auditLog.create({
      userId,           // plain String, no FK relation
      organizationId,
      action,           // e.g. 'EMPLOYEE_CREATED', 'PAYROLL_APPROVED'
      entity,
      entityId,
      metadata,
      createdAt: now
    })
```

### Read logs with user email enrichment

```
GET /api/audit-log?page=&limit=&action=
  → AuditLogController.getLogs()  [SUPER_ADMIN, HR_ADMIN]
  → prisma.auditLog.findMany({ where: { organizationId }, orderBy: { createdAt: desc } })
  → userIds = [...new Set(logs.map(l => l.userId).filter(Boolean))]
  → prisma.user.findMany({ where: { id: { in: userIds } }, select: { id, email } })
  → userMap = new Map(users.map(u => [u.id, u.email]))
  → enrichedLogs = logs.map(l => ({ ...l, userEmail: userMap.get(l.userId) ?? null }))
  ← { logs: enrichedLogs, total, page }
```

**Note:** `AuditLog.userId` is stored as a plain String with no Prisma relation to `User`. Email enrichment is always done via batch lookup, never via Prisma include.

**Key files:**
- `apps/core-api/src/common/audit-log.service.ts`
- `apps/core-api/src/common/audit-log.controller.ts`
- `apps/web/src/features/audit/AuditLogPage.tsx`

---

## Cross-Cutting Concerns

### Monetary values

All monetary figures stored as **paise** (integer). Never store floats.

```
UI displays: (valueInPaise / 100).toLocaleString('en-IN')
UI submits:  dto.amount * 100  (conversion before API call)
```

### Organization scoping

Every DB query includes `organizationId`. Never fetch or mutate data without it.

### Response envelope

All API responses wrapped by `TransformInterceptor`:
```json
{ "data": <payload>, "meta": { "timestamp": "..." } }
```
Frontend RTK Query uses `transformResponse: (res) => res.data` to unwrap.

### Optimistic locking for status transitions

Use `updateMany` + check `count`:
```typescript
const { count } = await prisma.leaveRequest.updateMany({
  where: { id, status: 'PENDING' },
  data: { status: 'APPROVED' },
});
if (count === 0) throw new ConflictException('Already processed');
```

### BullMQ singletons

`Queue` and `IORedis` instances are module singletons (created in `onModuleInit`, destroyed in `onModuleDestroy`). Never call `new Queue()` per-request.

### Env loading

All services load the root `.env` explicitly:
```typescript
import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(__dirname, '../../../.env') });
```
This runs before any other import that reads `process.env`.
