# Yaway HRMS — Product Guide

---

## What Is Yaway HRMS?

Yaway HRMS is a complete HR management system built specifically for Indian companies. It is designed for businesses with any number of employees — from small startups to large organisations.

Think of it as a **single platform that handles everything related to your people** — from the moment a new employee joins your company, all the way through their career, until the day they leave. No more juggling spreadsheets, WhatsApp messages, and paper forms. Everything lives in one place, accessible from any phone or laptop.

---

## The Problem It Solves

Most small and mid-sized Indian companies manage HR through a combination of:

- Excel sheets for salary calculations
- WhatsApp groups for leave approvals
- Paper forms for expense claims
- Manual attendance registers or biometric devices with no integration
- Email chains for performance feedback

This creates confusion, errors, and wasted time. Salary calculations get wrong. Leave balances go out of sync. Expense claims get lost. Nobody knows who approved what and when.

**Yaway HRMS replaces all of this with one organised system.**

---

## Who Uses It and What They Can Do

There are five types of users, each with a different level of access:

| Who | Role | What they can do |
|---|---|---|
| IT Head / Owner | **Super Admin** | Complete access to every feature and setting in the system |
| Senior HR | **HR Admin** | Manage employees, run payroll, approve leaves and expenses, configure the system |
| HR Staff | **HR Manager** | Day-to-day HR tasks — approve leaves, view records, manage attendance |
| Team Leads | **Department Head** | View their own team, approve leaves for their department members |
| All Staff | **Employee** | View their own payslips, apply for leave, log daily work, submit expense claims |

Each role sees only what they are allowed to see. An employee can never accidentally view another person's salary or leave history.

---

## Features

---

### 1. Employee Management

> *"All your employee information in one place — from joining to exit."*

**What it does:**

When a new employee joins, HR adds them to the system — their name, department, designation, reporting manager, and contact details. The system automatically creates a login account for them and sends a welcome email with a temporary password. The employee logs in and changes their password on first use.

HR can:
- View a full **directory** of all employees with filters by department or status (active, on leave, separated)
- See the **organisation chart** — a visual tree showing who reports to whom across the entire company
- **Edit** employee details at any time (designation change, department transfer, etc.)

**When an employee leaves:**

HR records the separation — whether it was a resignation, termination, retirement, or end of contract. The system records the effective date and reason. After that date, the system automatically blocks payroll from being generated for that employee, so there is no accidental payment. The employee's login is also deactivated.

If the employee ever rejoins the company, reinstatement is a single action. Their account is restored and payroll becomes active again from that point.

---

### 2. Attendance Tracking

> *"Know who is present, from where, and for how long — automatically."*

**The problem with traditional attendance:**
Paper registers can be faked. Biometric machines are expensive and don't integrate with payroll. WhatsApp check-ins are informal and hard to track.

**Yaway HRMS supports three methods of attendance, and you choose which one fits your company:**

---

**Method A — IP Whitelist (Office Network)**

*Best for: Companies with a fixed office and a strict work-from-office policy.*

Each employee clocks in and out through the app. The system checks whether they are connected to the office network (by their IP address). If they are not at the office network, they cannot mark attendance. This prevents employees from marking attendance from home or from anywhere outside the office.

---

**Method B — Geo Fence (Location-Based)**

*Best for: Companies with field staff, multiple locations, or flexible work arrangements.*

Employees clock in from their phone. The system uses their GPS location to check whether they are physically within a set distance from the office. For example, you can set a 200-metre radius around your office address. If the employee is within that circle, the clock-in is accepted. If they are outside it, it is rejected.

This works for field teams too — you can define multiple locations (client sites, branches, etc.) and employees can clock in from any approved location.

---

**Method C — Kiosk with Face Verification**

*Best for: Manufacturing units, factories, warehouses, or any workplace where employees don't use a personal phone or laptop.*

A shared tablet or screen is placed at the office entrance. The employee walks up, types their employee code (e.g. `EMP001`), and clicks **Check In** or **Check Out**. At that moment, the kiosk camera captures their face and verifies that the person standing there matches the employee registered in the system.

If the face matches, attendance is recorded. If it does not match, the check-in is rejected.

Because of the face verification step, one employee cannot mark attendance on behalf of another (a problem known as "buddy punching"). Even if someone knows a colleague's employee code, the live face scan will catch the mismatch.

---

**What HR sees:**

All three methods feed into the same attendance records. HR can view:
- Who clocked in and out today
- Monthly attendance reports for any employee
- Statistics like total working days, absences, half-days, and overtime hours
- Any attendance correction requests (if an employee forgot to clock in due to a system issue)

---

### 3. Leave Management

> *"Apply for leave in 30 seconds. Approve in one click."*

**For employees:**

An employee opens the leave section, selects the type of leave (Casual Leave, Sick Leave, Earned Leave, etc.), picks the start and end dates, and writes a short reason. The system automatically calculates how many working days the request covers (skipping weekends and public holidays) and checks whether the employee has enough balance remaining.

If the balance is sufficient, the request is submitted and the manager or HR gets notified immediately by email.

**For managers and HR:**

They see a list of all pending leave requests. Each request shows the employee's name, the dates, the type of leave, and the reason. Approving or rejecting is a single click. The employee receives an email the moment a decision is made.

When a leave is approved, the balance is automatically deducted. There is no manual calculation required.

**Leave balance tracking:**

Each employee has a balance for every leave type. HR can see and manage these balances — top them up at the start of a new year, carry forward unused leaves, or encash them when an employee exits.


---

### 4. Payroll

> *"Accurate salary calculations every month, with all Indian deductions handled automatically."*

**The problem with manual payroll:**

Calculating salaries manually means dealing with PF percentages, ESI eligibility limits, Professional Tax slabs that vary by state, and TDS rules that change every financial year. One mistake affects an employee's take-home pay and can create compliance problems.

**How Yaway HRMS handles it:**

HR sets up the salary structure for each employee once — basic salary, HRA, and any allowances. Every month, generating payroll is a single click.

The system automatically calculates:

| Component | What it is |
|---|---|
| **Basic Salary** | The fixed component of the employee's salary |
| **Gross Salary** | Basic + HRA + all allowances combined |
| **PF (Employee)** | 12% of basic salary, capped at ₹15,000 basic — deducted from employee |
| **PF (Employer)** | Matching contribution by the company — not deducted from employee |
| **ESI (Employee)** | 0.75% of gross salary, only if gross is ₹21,000 or below |
| **ESI (Employer)** | 3.25% of gross salary, company's contribution |
| **Professional Tax** | State-wise slab — varies by which state your company is registered in |
| **TDS** | Income tax deducted at source — calculated annually and spread monthly, with Section 87A rebate applied for eligible employees |
| **Salary Advance** | If the employee has a pending advance repayment, the instalment is automatically deducted this month |
| **Net Salary** | What actually gets paid to the employee after all deductions |

HR reviews the generated numbers. If everything looks correct, they approve the payroll. At that point:
1. A **PDF payslip** is automatically generated for the employee
2. The payslip is emailed to the employee
3. The employee can also download it anytime from the app

**Bulk payroll:**

Instead of generating payroll employee by employee, HR can click "Generate All" for a given month. The system processes every active employee in one go and shows a summary of how many succeeded and if any had errors.

---

### 5. Payslip Download

> *"Every employee always has access to their salary history."*

Employees can log into the app and see all their past payslips in one place. They can select any month and see a clean breakdown:

- What they earned (basic, HRA, allowances)
- What was deducted (PF, ESI, Professional Tax, TDS, any advance repayment)
- Their final net salary

There is a **Download PDF** button for each payslip. Clicking it generates a fresh, secure download link that works for 1 hour. This is intentional — the link cannot be shared with others or accessed after it expires. Each click generates a new link.

---

### 6. Salary Advance

> *"Employees can request an advance. It gets automatically recovered from future salaries."*

**How it works for the employee:**

An employee needs money before their salary date — for a medical emergency, a large purchase, or any reason. They open the Salary Advance section, enter the amount they need, the reason, and how many months they want the repayment spread across.

For example: an employee requests ₹30,000 to be recovered over 3 months — ₹10,000 per month.

**How it works for HR:**

HR sees all pending advance requests and approves or rejects them. Once approved, the system takes care of the rest automatically. During payroll calculation for the specified months, ₹10,000 is automatically deducted from the employee's net salary — no manual tracking required.

---

### 7. Expense Management

> *"Submit expense claims from your phone. No paper receipts, no chasing HR."*

**For employees:**

Whenever an employee spends money for work purposes — a cab to a client meeting, a team lunch, office stationery — they submit an expense claim through the app. They enter:
- The category (travel, food, accommodation, etc.)
- The amount
- The date
- A short description of what it was for

The claim is submitted and HR is notified to review it.

**For HR:**

HR sees all pending claims from all employees. They can approve, reject, or mark claims as reimbursed once the money has been paid out. There is also an option to export all expense data to a spreadsheet (CSV file) — useful for sharing with the accounts team or auditors. The export can be filtered by status (approved, pending, reimbursed).

**Privacy:** Employees can only see their own expense claims. They cannot see what their colleagues are claiming.

---

### 8. Work Log

> *"A simple daily record of what each employee worked on."*

Employees log what they worked on each day — the task or project, how many hours they spent, and a brief description. This gives managers and HR visibility into how time is being used across the team.

It is especially useful for:
- Project-based work where hours need to be tracked per client or project
- Remote or hybrid teams where managers cannot see employees working
- Generating timesheets at the end of the month

Employees can edit or delete their own logs. Department heads and HR staff can view logs across the organisation.

---

### 9. Face Registration

> *"A one-time setup step before the Kiosk attendance mode can work."*

Before the Kiosk (face recognition) attendance mode can recognise an employee, their face needs to be registered. This is done by an HR Admin once per employee:

1. HR opens the employee's profile page
2. In the **Face Registration** panel, clicks **Open Camera** — the browser webcam turns on
3. The employee looks directly at the camera; an oval guide helps with framing
4. HR clicks **Capture Photo** — a preview is shown
5. If the photo is clear, HR clicks **Register Face** to save it; otherwise clicks **Retake**

To re-register (for example if the employee changes appearance significantly), HR first clicks **Delete Face** on the profile, then goes through the capture flow again. The system does not allow a second registration while a face is already stored.

The system does not store the raw photograph. Instead, it converts the face into a mathematical representation (128 geometric measurements of the face). This is what gets matched when the employee stands at the kiosk — the system compares the live capture to the stored measurements and confirms identity.

This is similar to how your phone's Face ID works. Because it uses facial geometry rather than pixel brightness, it works reliably under different lighting conditions.

---

### 10. Announcements

> *"Company updates reach every employee instantly — no mass emails, no WhatsApp forwards."*

HR or managers can post an announcement directly in the system. It can be:
- **For everyone** — all employees across the company see it
- **For a specific department only** — only that team sees it

Employees see relevant announcements when they log into the app. This is the right place to share policy updates, office closure notices, event invitations, or any other internal communication.

---

### 11. Recruitment

> *"Manage hiring from job posting to employee creation — all in one place."*

**Posting a job:**

HR creates a job posting inside the system — job title, description, which department it is for, and the requirements. This serves as an internal record of open positions.

**Managing applications:**

Candidates are added to the system as they apply (name, email, resume link, cover letter). Each application moves through a defined hiring pipeline:

```
Applied → Screening → Interview → Offer Extended
                                               ↘ Rejected
```

HR updates the stage as the candidate progresses. When a candidate reaches **Offer Extended**, HR can manually trigger the employee onboarding flow — creating their account and sending them a welcome email — so there is no duplication of effort between the recruitment team and HR.

---

### 12. Performance Reviews

> *"Structured feedback cycles, tracked and stored — not lost in email threads."*

HR or managers create a review cycle and assign a reviewer to each employee. The reviewer logs in, reads the employee's profile, and submits a rating and written feedback.

HR gets a full dashboard of all reviews — who has been reviewed, who is pending, what ratings were given, and who did the reviewing. This is useful for:
- Annual appraisals
- Probation reviews
- 360-degree feedback cycles

All reviews are stored permanently, so there is always a history of how each employee has been evaluated over time.

---

### 13. Email Notifications

> *"The system keeps everyone informed automatically — you don't have to remember to send any emails."*

The following emails are sent automatically by the system:

| Event | Who receives it |
|---|---|
| A new employee is added | The new employee — with their temporary password |
| A leave request is approved | The employee who applied |
| A leave request is rejected | The employee who applied |
| Payroll is approved for the month | The employee — with a link to download their payslip |
| A salary advance is approved | The employee who requested it |
| A salary advance is rejected | The employee who requested it |

Emails are sent through your company's email account (Gmail, Outlook, or any business email).

---

### 14. Notification Logs

> *"A complete record of every email the system has ever sent."*

HR admins can open the Notification Logs page and see every email that was sent — when it was sent, to whom, for which event, and whether it was successfully delivered or failed.

This is useful when an employee says "I never got my payslip email." HR can look it up in the log and confirm whether it was sent and whether delivery succeeded or failed.

---

### 15. Audit Log

> *"A permanent record of every action taken in the system — who did what and when."*

Every significant action is recorded automatically in the background:

- An employee record was created
- A salary was updated
- A leave was approved
- A payroll was generated
- An expense was rejected

Each log entry shows the exact timestamp, the user who performed the action, and the record that was affected. HR admins can search and filter these logs by date or action type.

This is valuable for:
- **Compliance** — proving to regulators or auditors that correct processes were followed
- **Disputes** — checking who approved a particular leave or payroll entry
- **Internal investigations** — seeing the full history of changes to any record

---

## How Everything Connects

Here is how these features work together in a typical employee's life at your company:

```
JOINING
  HR creates the employee → Welcome email sent → Employee logs in, changes password

EVERY DAY
  Employee clocks in via Kiosk / IP / GPS → Attendance recorded

EVERY MONTH
  Employee applies for leave → Manager approves → Balance deducted automatically
  Employee logs daily work → Manager reviews worklog
  Employee submits expense claim → HR approves → Accounts team reimburses
  HR generates payroll → System calculates all deductions → HR approves
  → Payslip PDF emailed to employee → Employee downloads from app

WHEN NEEDED
  Employee requests salary advance → HR approves → Auto-deducted in future months
  HR posts announcement → All employees see it on login
  HR runs performance review → Reviewer submits rating → Stored for appraisal record
  New vacancy opens → Job posted → Applications tracked → Candidate hired → Auto-onboarded

WHEN LEAVING
  HR records separation → Login deactivated → Payroll blocked → Settlement processed
```

---

## Core Principles

**Your data stays yours.** Every company gets a completely separate, isolated workspace. No data from another company is ever visible or mixed with yours.

**Built for Indian law.** Payroll is built around Indian statutory requirements — PF, ESI, Professional Tax slabs (state-wise), and TDS with rebates. The rules are built in; you don't have to configure them manually.

**Every rupee is exact.** All salary figures are calculated and stored down to the last paisa. There is no rounding error.

**Every action is traceable.** Nothing happens silently. Every approval, rejection, or data change is logged with the name of the person who did it and the time it happened.

**Access is strictly controlled.** Every page and every action is locked to the right role. A regular employee cannot view another employee's payslip, leave balance, or salary — even if they try.
