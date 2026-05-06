# Yaway HRMS — Product Guide

Yaway HRMS is an all-in-one HR management system built for Indian companies with 10 to 1000 employees. It handles everything from hiring to payroll to attendance — so your HR team spends less time on spreadsheets and more time on people.

---

## What the Application Does

Yaway HRMS replaces the scattered mix of spreadsheets, WhatsApp messages, and manual processes that most small and mid-sized Indian companies rely on. It gives HR teams, managers, and employees a single place to manage the full employee lifecycle — from the day someone joins to the day they leave.

It is a **web-based application** that works in any browser. Employees can log in from their phone or laptop. HR admins get a complete dashboard. Everything is scoped to your company — no other company's data is ever visible.

---

## Who Uses It

| Role | Who they are | What they can do |
|---|---|---|
| **Super Admin** | System owner / IT head | Full access to everything |
| **HR Admin** | Senior HR personnel | Manage employees, payroll, leaves, expenses |
| **HR Manager** | Day-to-day HR staff | Approve leaves, view reports, manage attendance |
| **Department Head** | Team leads / managers | View their team, approve leaves for their department |
| **Employee** | All staff | View own payslips, apply for leave, log work, submit expenses |

---

## Features

### 1. Employee Management

The HR team can add new employees to the system, assign them to departments, and set their role. Each employee gets a login account automatically, with a temporary password sent to their email.

You can view a full directory of all employees, filter by department or status, and see reporting structures in an org-tree view.

When an employee leaves, HR can record the separation (resignation, termination, retirement, etc.) with an effective date and reason. The system automatically blocks payroll generation for months after they have left. If they rejoin later, reinstatement is a single action that restores their account.

---

### 2. Attendance Tracking

The system supports three ways to record attendance, depending on how your company operates:

**IP Whitelist** — Employees can only clock in from approved office IP addresses. Useful for companies with fixed office locations and a strict work-from-office policy.

**Geo Fence** — Employees clock in from their phone. The system checks whether they are physically within a defined radius of your office location using GPS coordinates.

**Kiosk (Face Recognition)** — A shared tablet or screen at the office entrance. Employees walk up, their face is recognised automatically, and attendance is recorded — no passwords or ID cards needed, and no buddy punching possible.

All three modes record clock-in and clock-out times. HR can view attendance reports by employee, date range, or department.

---

### 3. Leave Management

Employees apply for leave through the app — they pick the leave type (casual, sick, earned, etc.), choose dates, and add a reason. The system automatically calculates how many working days are being requested and checks against their available balance.

Managers and HR can approve or reject with one click. The employee gets notified by email immediately. Approved leaves automatically deduct from the employee's leave balance.

HR can view leave calendars across the team to spot conflicts before approving.

---

### 4. Payroll

HR can generate payroll for any employee for any month. The system automatically calculates:

- **Basic salary and gross pay** based on the salary structure set for that employee
- **Provident Fund (PF)** — both employee and employer contributions, per statutory limits
- **ESI** — Employee State Insurance, calculated only for eligible employees
- **Professional Tax (PT)** — as per state-wise slabs
- **TDS** — Tax Deducted at Source, including the Section 87A rebate for eligible income brackets
- **Salary advance deductions** — if the employee has any approved advance instalments due

Once HR reviews the numbers and approves payroll, the system generates a **PDF payslip** automatically and emails it to the employee.

Payroll can also be run in bulk — generate for all active employees in one click for a given month.

---

### 5. Payslip Download

Employees can log into the app and view all their past payslips. Each payslip shows a clean breakdown of earnings and deductions, and a **Download PDF** button that fetches a fresh, secure download link on demand.

The download links are generated fresh each time (they expire after 1 hour) so old links cannot be shared or misused.

---

### 6. Salary Advance

Employees can request a salary advance — they specify the amount, the reason, and how many months they want it spread across.

HR reviews and approves or rejects the request. Once approved, the system automatically deducts the instalment from the employee's net salary each month during payroll calculation, starting from the month they specified.

---

### 7. Expense Management

Employees submit expense claims for reimbursement — travel, client meetings, office supplies, etc. They fill in the category, amount, date, and a description.

HR reviews all pending claims and can approve, reject, or mark them as reimbursed. HR managers can also export all expense records to a CSV file for accounting purposes, filtered by status or date.

Employees can only see their own expenses. HR sees expenses across the entire organisation.

---

### 8. Work Log

Employees log their daily work — what they worked on, how many hours, and which project. This gives managers visibility into how time is being spent across the team.

HR and managers can view work logs by employee or date range. Employees can edit or delete their own logs.

---

### 9. Face Registration

Before the Kiosk attendance mode can work, each employee's face needs to be registered. An HR admin opens the employee's profile, clicks "Register Face," and captures a photo through the browser.

The system stores a mathematical representation of the face (not the raw photo). When the employee stands in front of the kiosk, their face is matched against this stored representation.

---

### 10. Announcements

HR can post announcements that appear for all employees — or target them to a specific department only. Employees see relevant announcements when they log in.

This replaces the need to use WhatsApp groups or mass emails for internal communications.

---

### 11. Recruitment

HR can create job postings inside the system with a title, description, department, and requirements. Candidates can apply (name, email, resume link, cover letter).

Applications move through a pipeline: Applied → Screening → Interview → Offer → Hired (or Rejected). When a candidate is marked as Hired, the system can trigger the onboarding flow to create their employee account.

---

### 12. Performance Reviews

HR or managers can create performance review cycles — assigning a reviewer to each employee with a due date. Reviewers submit ratings and feedback through the app.

HR gets a full view of all reviews across the organisation, with each review showing both the employee being reviewed and who reviewed them.

---

### 13. Email Notifications

The system sends automatic emails for key events:

- Welcome email with temporary password when an employee is added
- Leave approval or rejection notification
- Payslip email with download link when payroll is approved
- Salary advance approval or rejection

Emails are sent via your company's configured SMTP account (e.g. Gmail or your business email provider).

---

### 14. Notification Logs

HR admins can see a log of every email the system has sent — the event that triggered it, the recipient, whether it was delivered successfully, and any error details if it failed.

This makes it easy to troubleshoot if an employee says they never received a payslip email.

---

### 15. Audit Log

Every significant action in the system is recorded — who did what, when, and on which record. HR admins can search and filter the audit log by action type or date.

This provides a complete paper trail for compliance, disputes, or internal audits.

---

## Key Design Principles

**Data privacy** — Each company's data is completely isolated. Employees can only see their own records; they cannot access other employees' payroll, leaves, or expenses.

**Indian statutory compliance** — Payroll calculations are built for Indian law: PF ceiling of ₹15,000 basic, ESI ceiling of ₹21,000 gross, state-wise Professional Tax slabs, and TDS with Section 87A rebate.

**Accurate monetary calculations** — All amounts are stored and calculated to the exact paisa. There is no floating-point rounding — what you see is always accurate.

**Audit trail** — Every approval, rejection, and data change is logged with the user who made the change and the timestamp.

**Role-based access** — Every page and action is locked down by role. An employee can never accidentally (or intentionally) see another person's salary or personal data.
