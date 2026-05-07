# Yaway HRMS — UI Guide

This guide covers every screen in the application — what it shows, how to use it, and which roles can access each action. Read this alongside the PRODUCT_GUIDE.md to understand the full picture.

---

## Navigation Overview

After logging in, you land on the **Dashboard** (or, if you are a regular employee, directly on the Attendance page).

The left sidebar shows only the sections your role can access. The sections are:

| Sidebar Item | Who sees it |
|---|---|
| Dashboard | All roles except Employee |
| Employees | All roles |
| Attendance | All roles |
| Leave | All roles |
| Payroll | HR Admin, HR Manager, Super Admin, Employee (payslips only) |
| Salary Advance | All roles |
| Expenses | All roles |
| Work Log | All roles |
| Announcements | All roles (if feature enabled) |
| Departments | HR Admin, Super Admin |
| Shifts | HR Admin, Super Admin, HR Manager (assignments only) |
| Recruitment | HR Admin, Super Admin (if feature enabled) |
| Performance | HR Admin, Super Admin, Dept Head (if feature enabled) |
| Notifications | All roles |
| Audit Log | Super Admin, HR Admin |
| Settings | Super Admin |

---

## Role Quick Reference

| Role | What they can do |
|---|---|
| **Super Admin** | Everything |
| **HR Admin** | Everything except system-level settings |
| **HR Manager** | Approve leaves, view records, manage attendance |
| **Dept Head** | View and manage their department's employees and leaves |
| **Employee** | Own attendance, own leave, own payslips, own expenses, own worklog |

---

## 1. Login

**URL:** `/` (root)

### What you see
A centered sign-in card with two fields.

### How to log in
1. Enter your **Email** address
2. Enter your **Password** (minimum 6 characters)
3. Click **Sign In**

After login:
- Regular employees go directly to the **Attendance** page
- All other roles go to the **Dashboard**

### Kiosk link
At the bottom of the login screen is an **"Open the kiosk shell"** link. This is for the shared office tablet/screen used for Kiosk attendance — not for regular login.

---

## 2. Dashboard

**URL:** `/dashboard`  
**Access:** All roles except Employee

### What you see
Four summary cards across the top:
- **Total Employees** — Count of all active employees
- **Present Today** — How many have clocked in today
- **Pending Leave Requests** — Leave applications waiting for approval
- **Payroll This Month** — Total net salary across approved/paid payrolls

Below the cards, two charts:
- **Today's Attendance Breakdown** — Pie chart: Present / Absent / On Leave
- **Monthly Expenses (Last 6 Months)** — Bar chart of expense totals

This page is read-only. No actions available.

---

## 3. Employees

### 3.1 Employee List

**URL:** `/employees`  
**Access:** All roles (view); HR Admin/Super Admin (add)

### What you see
A table of all employees with columns: Code, Name, Email, Department, Role, Status.

**Status badge colours:**
- Green → Active
- Yellow → On Leave
- Grey → Resigned
- Red → Terminated

### How to filter
- **Department** dropdown — Show only one department
- **Status** dropdown — Show only Active, On Leave, Resigned, or Terminated

### How to view an employee
Click the **View** link in the Actions column. This opens the employee detail page.

### How to add a new employee
Click **+ Add Employee** (top-right, visible to HR Admin and above). This opens the three-step onboarding wizard.

---

### 3.2 Add Employee (Onboarding Wizard)

**URL:** `/employees/new`  
**Access:** HR Admin, Super Admin

A three-step form that creates the employee record and their login account in one flow.

---

**Step 1 — Employee Details**

Fill in:
- First Name, Last Name (required)
- Email, Phone (optional)
- Employee Code (required, e.g. `EMP001`)
- Password (required, minimum 8 characters — this is their initial login password)
- Department (required)
- Joining Date (required)
- Employment Type: Full Time / Part Time / Contract / Intern

**Compliance & Banking** (all optional):
- PAN Number, Aadhaar Number, PF Number, ESI Number
- Bank Name, Account Number, IFSC Code

Click **Continue**.

---

**Step 2 — Attendance Setup**

Choose the attendance method for this employee:

| Mode | When to use |
|---|---|
| **IP Whitelist** | Employee works from office on a fixed network |
| **Geo Fence** | Employee works from a location with GPS |
| **Kiosk** | Employee uses the shared office tablet |

If you choose **Kiosk**, you must also upload a face photo here. Click **Upload Face Image**, select a clear front-facing photo, then proceed.

The page shows how many networks or locations are already configured (informational only).

Click **Continue**.

---

**Step 3 — Review & Create**

A summary of what will be created:
- Employee details (name, code, email, department, joining date, employment type)
- Attendance setup (mode, face status)

If everything looks correct, click **Create Employee**. The system creates the employee record, provisions their login account, and (for Kiosk mode) registers their face.

To go back and change anything, click **Back**.

---

### 3.3 Employee Detail Page

**URL:** `/employees/{id}`  
**Access:** All roles (view); actions restricted by role

### What you see

**Left panel — Employee Details:**
Code, Status, Email, Phone, Department, Joining Date, Employment Type, Attendance Mode, Face Registered status, Reports To (manager), PAN (masked), Aadhaar (masked), PF/ESI numbers, Bank details (account number masked).

**Right panels:**

- **Linked Account** — Login email, role, account status. HR Admin and above can change the role here using the dropdown + **Update Role** button.
- **Employment Status** — HR Admin and above can change the status (Active / On Leave) using the dropdown + **Update Status** button. Use the **Manage Offboarding** button to begin the separation process.
- **Face Registration** — HR Admin and above see this section. Face registration uses a live camera capture flow:
  1. If no face is registered: a dashed placeholder box is shown. Click **Open Camera** to start the live webcam feed.
  2. An oval guide appears over the video — position the employee's face inside it.
  3. Click **Capture Photo** — a still preview is taken.
  4. Review the preview. Click **Register Face** to confirm, or **Retake** to try again, or **Cancel** to abandon.
  5. Once registered, a green **Face Registered** badge replaces the capture panel. The camera buttons are no longer available.
  6. To re-register, first click **Delete Face** and confirm the inline prompt ("Are you sure?") — only then does the capture panel reappear.

### How to edit employee details
Click the **Edit** button (top-right, HR Admin and above). A modal opens with all editable fields:
- Personal details (name, email, phone)
- Department and manager (Reports To)
- Joining date and employment type
- Attendance mode (note: changing to Kiosk requires face to be registered first)
- Compliance and banking fields

Click **Save Changes** when done.

---

### 3.4 Organisation Chart

**URL:** `/employees/org-chart`  
**Access:** All roles

### What you see
A visual tree showing the full reporting hierarchy. Each box shows the employee's name, code, department, and role. Lines connect managers to their direct reports.

Click any box to open that employee's detail page.

If no manager relationships have been set up, the page shows a "No hierarchy configured" message.

---

## 4. Attendance

### 4.1 Attendance Admin View

**URL:** `/attendance`  
**Access:** HR Admin, HR Manager, Super Admin, Dept Head

### What you see
A table of attendance records with filters:
- **Month picker** — Select any past or current month (defaults to current month)
- **Employee dropdown** — Filter to one employee or view all

Table columns: Date, Employee, Status, Check-In time, Check-Out time, Hours worked.

**Status badge colours:**
- Green → Present
- Red → Absent
- Yellow → Half Day
- Blue → On Leave

This page is read-only.

---

### 4.2 Attendance Correction

**URL:** `/attendance/correction`  
**Access:** All roles (different view by role)

---

**Employee view — Request a correction**

If you forgot to clock in or out due to a system issue, use this form:

1. Select the **Date** the issue occurred
2. Enter the correct **Check-In** time (optional)
3. Enter the correct **Check-Out** time (optional)
4. Write a **Reason** explaining what happened
5. Click **Submit Request**

Your request goes to HR for review.

---

**Admin view — Review corrections**

HR sees all submitted correction requests. Filter by status using the tabs: **Pending / Approved / Rejected**.

Table columns: Employee, Date, Requested Check-In, Requested Check-Out, Reason, Status.

For each Pending request:
- Click **Approve** to accept the correction
- Click **Reject** to decline it

---

### 4.3 Kiosk Page

**URL:** `/kiosk`  
**Access:** Anyone (this page is used on the shared office tablet)

See the [Kiosk Attendance](#kiosk-attendance) section for the full workflow.

#### Activating the kiosk (one-time setup)
1. Open `/kiosk` on the tablet
2. Enter the **Kiosk Activation Code** (provided by HR Admin from the registered kiosk device record)
3. Click **Activate Kiosk**

Once activated, the tablet shows a green confirmation and the camera starts automatically. The activation code is stored and does not need to be entered again.

#### Daily employee attendance flow
1. Employee types their **Employee Code** (e.g. `EMP001`) into the input field
2. Click **Find Employee** — the system shows the employee's name, department, and today's status
3. Employee looks directly at the camera (align face inside the oval guide)
4. Click **Check In** or **Check Out** — the camera captures a photo and verifies identity
5. A green confirmation card appears with the result

If the face verification fails or the employee has no registered face, the screen shows an amber warning and instructs the employee to contact HR.

The screen resets automatically after 4 seconds.

To deactivate the kiosk (e.g. end of day or device change), click **Clear Kiosk**.

---

## 5. Leave Management

### 5.1 Employee Leave Portal

**URL:** `/employee/leave`  
**Access:** Employee, and all roles (own leave view)

### What you see
- **Leave Balance Cards** — One card per leave type (e.g. Casual Leave, Sick Leave, Earned Leave). Each card shows: remaining days (large), days used out of total.
  - If the leave type supports encashment, a small **Encash** link appears on the card.
- **Apply for Leave** form (hidden by default, toggle with **+ Apply Leave**)
- **My Requests** table below showing all past requests and their status

### How to apply for leave
1. Click **+ Apply Leave**
2. Select the **Leave Type** (dropdown)
3. Choose **Start Date** and **End Date**
4. Write a **Reason**
5. Click **Submit Request**

The system calculates working days automatically (excluding weekends and public holidays) and checks your balance. If you don't have enough days, the request is blocked.

Once submitted, your manager or HR is notified by email.

### How to encash leave
1. Click the **Encash** link on a leave balance card
2. A modal shows the available days and the rate per day (e.g. ₹500/day)
3. Enter how many days you want to encash
4. The modal shows the total payout (e.g. "You will receive: ₹5,000")
5. Click **Confirm Encashment**

---

### 5.2 Leave Admin Page

**URL:** `/leave`  
**Access:** HR Admin, HR Manager, Super Admin, Dept Head

This page has four tabs: **Leave Requests**, **Leave Types**, **Holidays**, **Workweek**.

---

#### Tab 1 — Leave Requests

### What you see
A table of all leave requests across the organisation, filtered by status.

Use the **Status** dropdown to filter: All / Pending / Approved / Rejected.

Table columns: Employee, Type, From, To, Days, Status.

### How to approve or reject a leave
For Pending requests:
- Click **Approve** to approve immediately
- Click **Reject** to open a confirmation modal where you must enter a **Rejection Note**, then click **Reject**

The employee receives an email when a decision is made and their leave balance is adjusted automatically on approval.

---

#### Tab 2 — Leave Types

**Access:** HR Admin, Super Admin only

### What you see
A table of all configured leave types: Name, Days Allowed, Carry Forward, Paid, Encashable.

### How to add a leave type
1. Click **+ Add Type**
2. Enter the **Name** (e.g. "Casual Leave")
3. Enter **Days Allowed** per year
4. Check the applicable options:
   - **Carry Forward** — Unused days roll to next year
   - **Paid Leave** — This leave counts as paid time
   - **Encashable** — Employees can convert unused days to cash
5. Click **Create**

To edit or delete, use the **Edit** and **Delete** buttons in the Actions column.

---

#### Tab 3 — Holidays

**Access:** HR Admin, Super Admin (edit); all roles (view)

### What you see
A list of public and company holidays for the year.

### How to add a holiday
1. Click **+ Add Holiday**
2. Enter the **Holiday Name**
3. Pick the **Date**
4. Select the **Type**: National / Regional / Company
5. Click **Add**

To remove a holiday, click the **Remove** button next to it.

---

#### Tab 4 — Workweek

**Access:** HR Admin, Super Admin (edit); all roles (view)

### What you see
Seven checkboxes for each day of the week. Checked days are counted as working days when calculating leave.

### How to update
Check or uncheck the days that apply to your company (e.g. Monday–Friday only), then click **Save Workweek**.

**Run Carry Forward** button — Triggers the end-of-year carry forward for all leave balances. Use this once per year when the new leave year begins. A confirmation prompt appears before it runs.

---

## 6. Payroll

### 6.1 Payroll Admin Page

**URL:** `/payroll`  
**Access:** HR Admin, Super Admin

### What you see
- Month and Year dropdowns to select the payroll period
- A table of payroll records: Employee, Basic, Gross, Net, Status
- **Generate All** button (top-right)

**Status badge colours:**
- Yellow → Draft (generated, not yet approved)
- Green → Approved
- Blue → Paid

### How to generate payroll for a month
1. Select the **Month** and **Year**
2. Click **Generate All** — The system calculates salary for every active employee and creates Draft records
3. Review the figures in the table (Basic, Gross, Net per employee)
4. For each record you are satisfied with, click **Approve** in the Actions column
5. Once approved, each employee receives an email with a link to download their payslip

Payroll calculation includes: Basic salary, HRA, allowances, PF (employee and employer), ESI (employee and employer), Professional Tax, TDS, and any salary advance repayments due that month.

---

### 6.2 My Payslips (Employee)

**URL:** `/payroll/payslips`  
**Access:** All roles (own payslips only)

### What you see
- A **Month** dropdown listing all months for which a payslip exists
- A payslip card for the selected month showing:
  - Earnings: Basic Salary, Gross
  - Deductions: PF, ESI, Professional Tax, TDS
  - **Net Salary** (large, highlighted)
  - Status badge (Draft / Approved / Paid)

### How to download a payslip
Click the **Download PDF** link on the payslip card. The system generates a fresh secure download link (valid for 1 hour) and opens the PDF in a new tab. Each click generates a new link — the link cannot be shared or reused.

---

## 7. Salary Advance

**URL:** `/salary-advance`  
**Access:** All roles (own requests); HR Admin, Super Admin (all requests)

---

### Employee view — Request an advance

1. Click **+ Request Advance**
2. Enter the **Amount (₹)** you need
3. Enter **Repay Over (months)** — how many months to spread the repayment (1–12)
4. The form shows the **monthly deduction** that will apply (e.g. ₹3,000/month starting June 2026)
5. Write a **Reason**
6. Click **Submit Request**

Your request goes to HR. Once approved, the repayment is automatically deducted from your salary each month — no manual tracking needed.

**My Advances table** below shows all your requests with: Amount, Reason, Status, Repayment spread (e.g. "2 of 3 months"), Request date.

---

### Admin view — Manage advances

A table of all advance requests across the organisation.

Columns: Employee, Amount, Reason, Status, Spread, Actions.

For Pending requests:
- Click **Approve** to approve
- Click **Reject** to reject

---

## 8. Expenses

**URL:** `/expenses`  
**Access:** All roles

### What you see
- A status filter dropdown (All / Pending / Approved / Rejected / Reimbursed)
- A table of expense claims
- **+ Submit Expense** button
- **Export CSV** button (HR Admin and above only)

### How to submit an expense claim
1. Click **+ Submit Expense**
2. Select the **Category**: Travel, Food, Accommodation, Office Supplies, Medical, Training, Shopping, or Other
3. Enter the **Amount (₹)**
4. Pick the **Date** of the expense
5. Write a **Description** (what it was for)
6. Click **Submit**

Your claim appears in the table with status **Pending**.

### How HR approves or processes claims

In the Actions column:
- **Approve** — Approves the claim
- **Reject** — Rejects the claim
- **Reimburse** — Marks the claim as reimbursed (after payment has been made outside the system)

Employees can **Delete** their own pending claims if they submitted by mistake.

### How to export expense data
Click **Export CSV** to download all expense records filtered by the current status selection. Useful for sharing with the accounts team.

---

## 9. Work Log

### 9.1 Employee Work Log

**URL:** `/worklog`  
**Access:** All roles (own logs)

### What you see
- A date filter to view logs for a specific day (defaults to today)
- **+ Add Task** button
- A list of task cards for the selected date

Each card shows: Task title, description, type, project, client, billable flag, status badge, and (if in progress) a live elapsed time timer.

### How to log a task
1. Click **+ Add Task**
2. Enter a **Task Title** (required)
3. Add a **Description** (optional)
4. Select the **Task Type**: Feature, Bug Fix, Meeting, Training, Support, or Other
5. Optionally enter **Project Name** and **Client Name**
6. Check **Billable** if this time is billable to a client
7. Click **Add Task**

### How to track time
- Click **Start** on a Pending task to begin the timer (status changes to In Progress)
- Click **Complete** when done (timer stops, duration is saved)

To **Edit** a task, click the Edit button on the card. To **Delete** a task, click Delete (with confirmation).

To view all past logs instead of just today, click the **"Show all history"** link next to the date filter.

---

### 9.2 Work Log Admin View

**URL:** `/worklog/admin`  
**Access:** HR Admin, HR Manager, Super Admin, Dept Head

### What you see
A read-only view of work logs across the organisation.

Use the **Employee** dropdown to filter to one person, and the **Date** picker to narrow by date.

Each card shows: task title, status, billable flag, type, date, project, client, duration, and the employee's name and code.

No edit or delete actions are available in this view.

---

## 10. Announcements

**URL:** `/announcements`  
**Access:** All roles

### What you see
A list of announcement cards. Each card shows:
- Title
- Priority badge (High = red, Medium = yellow, Low = grey)
- Body text
- Expiry date (if set)
- Read count (visible to HR Admin and above only)

Employees automatically mark announcements as read when they open this page.

### How to post an announcement

(HR Admin and Super Admin only)

1. Click **+ New Announcement**
2. Enter a **Title**
3. Write the **Body** text
4. Select **Priority**: High / Medium / Low
5. Optionally set an **Expires At** date (announcement disappears after this date)
6. Click **Publish**

To target a specific department only, this is configured at the backend level — the create form currently targets all employees.

To remove an announcement, click the **Remove** button on the card (HR Admin and above).

---

## 11. Departments

**URL:** `/departments`  
**Access:** All roles (view); HR Admin, Super Admin (manage)

### What you see
A table of all departments: Name, Code, Attendance Mode, Department Head.

### How to add a department
1. Click **+ Add Department**
2. Enter the **Department Name** and **Code**
3. Select the **Default Attendance Mode** (IP Whitelist / Geo Fence / Kiosk)
4. Click **Create**

### How to manage an existing department
Click **Manage** next to a department:
- Update the name or attendance mode
- Assign a **Department Head** from employees in that department
  - Note: Assigning a department head automatically upgrades their account role to `DEPT_HEAD` if it is not already set

To delete a department, click **Delete** (confirmation required).

---

## 12. Shifts

**URL:** `/shifts`  
**Access:** Super Admin, HR Admin, HR Manager (see role split below)

This page has two tabs: **Shift Types** and **Assignments**.

**Role split:**
| Action | Super Admin | HR Admin | HR Manager |
|---|---|---|---|
| View shift types and assignments | ✓ | ✓ | ✓ |
| Create / Edit / Delete shift types | ✓ | ✓ | — |
| Assign shift to employee | ✓ | ✓ | ✓ |
| Remove shift assignment | ✓ | ✓ | ✓ |

> **Important:** You must create at least one Shift Type before you can assign shifts to employees.

---

### Tab 1 — Shift Types

A table of defined shifts: Name, Start, End, Total Hours.

*The **+ Shift Type** button and Edit/Delete buttons on rows are visible to HR Admin and Super Admin only.*

### How to create a shift type
1. Click **+ Shift Type** (top-right)
2. Enter the **Name** (e.g. "Morning Shift")
3. Enter **Start Time** in `HH:MM` format (e.g. `09:00`)
4. Enter **End Time** in `HH:MM` format (e.g. `18:00`)
5. Enter **Total Hours** (e.g. `8`)
6. Click **Create**

All four fields are required. Start Time and End Time must be in exact `HH:MM` format (two-digit hour and two-digit minute) — entering `9:00` instead of `09:00` will show a validation error.

To edit, click **Edit** on the row. To delete, click **Delete** (confirmation required).

---

### Tab 2 — Assignments

A table of which shift each employee is on: Employee Name, Shift, Effective From.

*The **+ Assign Shift** button and **Remove** buttons are visible to HR Admin, Super Admin, and HR Manager.*

### How to assign a shift
1. Click **+ Assign Shift**
2. Select the **Employee** (required)
3. Select the **Shift Type** (required — must exist; create one in Tab 1 first)
4. Pick the **Effective From** date (required)
5. Click **Assign**

To remove an assignment, click **Remove** on the row (confirmation required).

---

## 13. Recruitment

**URL:** `/recruitment`  
**Access:** HR Admin, Super Admin (if Recruitment feature is enabled)

### 13.1 Job Postings

### What you see
A table of all open, closed, and on-hold job postings: Title, Department, Salary Range, Status.

**Status badge colours:**
- Green → Open
- Grey → Closed
- Red → On Hold

### How to post a job
1. Click **+ Post Job**
2. Enter the **Job Title**
3. Select the **Department**
4. Add a **Description** and **Requirements** (optional)
5. Enter **Min Salary** and **Max Salary** (optional)
6. Set a **Closing Date** (optional)
7. Click **Create**

To edit an open posting, click **Edit** in the Actions column.  
To close a posting (no longer accepting applications), click **Close**.

To view applications for a posting, click **Applications**.

---

### 13.2 Applications

**URL:** `/recruitment/{postingId}/applications`

### What you see
A Kanban board with five columns — one per stage:

| Stage | Meaning |
|---|---|
| Applied | Just received |
| Screening | Initial review |
| Interview | Active interview process |
| Offered | Offer extended |
| Rejected | Not moving forward |

Each card shows the candidate's name and email.

### How to move a candidate through stages
Use the **Status dropdown** on the candidate card to change their stage. The card moves to the corresponding column automatically.

### How to manage interview rounds
Click the **Rounds** button on a candidate card. A modal opens showing:
- All existing interview rounds (round number, type, scheduled date, result)
- A form to add a new round:
  1. Enter the **Round #** (e.g. 1, 2, 3)
  2. Select the **Type**: Phone Screen, Technical, HR, Final, Other
  3. Set a **Scheduled At** date and time (optional)
  4. Select the **Result**: Pending / Pass / Fail
  5. Add **Notes** (optional)
  6. Click **Add Round**

---

## 14. Performance Reviews

**URL:** `/performance`  
**Access:** HR Admin, Super Admin, Dept Head (if Performance feature is enabled)

### 14.1 Review Cycles

### What you see
A table of all review cycles: Name, Start Date, End Date, Status.

**Status badge colours:**
- Green → Active
- Blue → Draft
- Grey → Completed

### How to create a review cycle
1. Click **+ New Cycle**
2. Enter the **Cycle Name** (e.g. "Q1 2026 Appraisal")
3. Set **Start Date** and **End Date**
4. Select the **Review Type**:
   - **Manager Review** — Manager evaluates the employee
   - **Self Assessment** — Employee evaluates themselves
   - **Peer Review** — A peer colleague evaluates the employee
   - **360°** — All three types are created simultaneously for each employee
5. Click **Create**

To view the reviews under a cycle, click **View Reviews**.

---

### 14.2 Reviews

**URL:** `/performance/{cycleId}/reviews`

### What you see
A table of all review assignments in the cycle: Employee, Reviewer, Type, Rating, Status.

**Status badge colours:**
- Yellow → Pending
- Grey → Draft (in progress)
- Blue → Submitted
- Green → Acknowledged

### How a reviewer submits a review
1. Click the **Review** button in the Actions column (visible when status is Draft)
2. A modal opens:
   - **Overall Rating** — Drag the slider from 1 (Poor) to 5 (Excellent)
   - **Goals / KPIs** — Click **+ Add Goal** to add performance targets. For each goal enter: description, status (Pending / In Progress / Completed / Missed), weight (%)
   - **Manager Comments** — Write detailed feedback (max 500 characters)
3. Click **Submit Review**

### How an employee acknowledges a review
Once a review is submitted, the employee (or their manager) can click **Acknowledge** to confirm the review has been read and discussed.

---

## 15. Notifications

**URL:** `/notifications`  
**Access:** All roles

### What you see
A list of in-app notifications. The bell icon in the top navigation shows the count of unread notifications.

- **All** tab — every notification
- **Unread** tab — only unread ones (count shown on tab)

Each notification card shows: title, body text, and time received ("just now", "5m ago", "2h ago", etc.).

Unread notifications have a blue dot and a blue background.

### How to mark notifications as read
- **Click any card** — marks that notification as read
- **Mark all read** button (top-right) — marks everything as read at once

Notifications refresh automatically every 30 seconds.

---

## 16. Audit Log

**URL:** `/audit`  
**Access:** Super Admin, HR Admin only

### What you see
A chronological table of every action performed in the system:

Columns: Timestamp, User (email), Action (Create/Update/Delete), Entity (what was changed), Entity ID, Changes (summary of what changed).

**Action badge colours:**
- Green → Create
- Blue → Update
- Red → Delete

The total number of log entries is shown next to the page title.

### How to filter the log
- **Entity filter** — Type a name to filter by entity type (e.g. `Employee`, `LeaveRequest`, `Payroll`)
- **From date** — Show entries after this date
- **To date** — Show entries before this date
- **Clear** button (appears when any filter is active) — Resets all filters

Use the **Previous** / **Next** pagination buttons at the bottom to navigate through results.

---

## 17. Organisation Settings

**URL:** `/settings`  
**Access:** Super Admin only

### What you see
Two sections: **Identity** and **Feature Flags**.

### Identity section
- **Organisation Name** — The name shown across the system
- **Timezone** — e.g. `Asia/Kolkata`
- **Logo URL** — A URL to the company logo image
- **Primary Color** — A colour picker for the brand accent colour used throughout the UI

### Feature Flags section
Toggle features on or off for your organisation:
- **Recruitment** — Job postings and applications module
- **Performance** — Performance review cycles module
- **Compliance** — Compliance-related features
- **Announcements** — Company-wide announcements

Turning a flag off hides that section from the sidebar for all users.

Click **Save Settings** to apply all changes.

---

## Common UI Patterns

### Forms and validation
- Required fields show an error message below the field if left empty
- Errors are shown inline — check below each field if a submit fails
- Date fields use the format `DD/MM/YYYY` (en-IN locale)

### Tables
- Most tables show an empty state message when there is no data
- Status columns always use colour-coded badges

### Modals
- Every modal has a **Cancel** button to close without saving
- Press outside the modal or press Escape to cancel

### Currency
- All amounts are shown in Indian Rupees (₹)
- Thousands separators follow the Indian system (e.g. ₹1,00,000)
- Figures are stored in paise internally but displayed as rupees in the UI

### Dates and times
- Dates: DD/MM/YYYY (Indian format)
- Times: HH:MM (24-hour or 12-hour depending on locale)

### Buttons
- **Primary** (dark blue) — Main action
- **Secondary** (grey) — Alternative or cancel actions
- **Danger** (red) — Destructive or reject actions
- Buttons show loading text (e.g. "Saving...", "Submitting...") while a request is in progress — do not click again while loading
