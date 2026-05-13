import { lazy, Suspense, type ReactNode } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuth } from '@/hooks/useAuth';
import Spinner from '@/components/ui/Spinner';

// ── My Space pages ──────────────────────────────────────────
const FaceScanPage = lazy(() => import('@/features/attendance/FaceScanPage'));
const LeavePortalPage = lazy(() => import('@/features/leave/LeavePortalPage'));
const PayslipPage = lazy(() => import('@/features/payroll/PayslipPage'));
const WorklogPage = lazy(() => import('@/features/worklog/WorklogPage'));
const AnnouncementsPage = lazy(() => import('@/features/announcements/AnnouncementsPage'));
const EmployeeDetailPage = lazy(() => import('@/features/employees/EmployeeDetailPage'));
const CorrectionPage = lazy(() => import('@/features/attendance/CorrectionPage'));
const EmployeeAttendanceCalendar = lazy(() => import('@/features/attendance/EmployeeAttendanceCalendar'));
const SalaryAdvancePage = lazy(() => import('@/features/payroll/SalaryAdvancePage'));
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage'));

// ── Management pages ────────────────────────────────────────
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const EmployeeListPage = lazy(() => import('@/features/employees/EmployeeListPage'));
const AddEmployeePage = lazy(() => import('@/features/employees/AddEmployeePage'));
const EmployeeOffboardingPage = lazy(() => import('@/features/employees/EmployeeOffboardingPage'));
const EmployeeSeparationsPage = lazy(() => import('@/features/employees/EmployeeSeparationsPage'));
const DepartmentsPage = lazy(() => import('@/features/departments/DepartmentsPage'));
const AttendanceAdminPage = lazy(() => import('@/features/attendance/AttendanceAdminPage'));
const AttendanceSettingsPage = lazy(() => import('@/features/attendance/AttendanceSettingsPage'));
const LeaveAdminPage = lazy(() => import('@/features/leave/LeaveAdminPage'));
const SalariesPage = lazy(() => import('@/features/payroll/SalariesPage'));
const PayrollPoliciesPage = lazy(() => import('@/features/payroll/PayrollPoliciesPage'));
const PayrollGeneratePage = lazy(() => import('@/features/payroll/PayrollGeneratePage'));
const ShiftsPage = lazy(() => import('@/features/shifts/ShiftsPage'));
const ExpensesPage = lazy(() => import('@/features/expenses/ExpensesPage'));
const JobPostingsPage = lazy(() => import('@/features/recruitment/JobPostingsPage'));
const ApplicationsPage = lazy(() => import('@/features/recruitment/ApplicationsPage'));
const CyclesPage = lazy(() => import('@/features/performance/CyclesPage'));
const ReviewPage = lazy(() => import('@/features/performance/ReviewPage'));
const CompliancePage = lazy(() => import('@/features/compliance/CompliancePage'));
const WorklogAdminPage = lazy(() => import('@/features/worklog/WorklogAdminPage'));
const NotificationLogsPage = lazy(() => import('@/features/notifications/NotificationLogsPage'));
const AuditLogPage = lazy(() => import('@/features/audit/AuditLogPage'));
const SettingsPage = lazy(() => import('@/features/organization/SettingsPage'));
const OrgChartPage = lazy(() => import('@/features/employees/OrgChartPage'));

function RoleRoute({ children, roles }: { children: ReactNode; roles: string[] }) {
  const { user } = useAuth();
  return roles.includes(user?.role ?? '') ? <>{children}</> : <Navigate to="/dashboard" replace />;
}

function ManagementGuard() {
  const { isEmployee } = useAuth();
  return isEmployee ? <Navigate to="/my/attendance" replace /> : <Outlet />;
}

export default function AppLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header />
        <main className="min-h-0 flex-1 overflow-y-auto bg-gray-50 p-6">
          <Suspense fallback={<Spinner />}>
            <Routes>
              {/* ── MY SPACE ─────────────────────────────── */}
              <Route path="my/profile" element={<EmployeeDetailPage />} />
              <Route path="my/attendance" element={<FaceScanPage />} />
              <Route path="my/attendance-calendar" element={<EmployeeAttendanceCalendar />} />
              <Route path="my/attendance-correction" element={<CorrectionPage mode="personal" />} />
              <Route path="my/leave" element={<LeavePortalPage />} />
              <Route path="my/payslip" element={<PayslipPage />} />
              <Route path="my/worklog" element={<WorklogPage />} />
              <Route path="my/salary-advance" element={<SalaryAdvancePage mode="personal" />} />
              <Route path="my/announcements" element={<AnnouncementsPage />} />
              <Route path="my/notifications" element={<NotificationsPage />} />

              {/* ── MANAGEMENT (blocked for EMPLOYEE) ────── */}
              <Route element={<ManagementGuard />}>
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="employees" element={<EmployeeListPage />} />
                <Route path="employees/offboarding" element={<EmployeeSeparationsPage />} />
                <Route path="employees/org-chart" element={<OrgChartPage />} />
                <Route path="employees/new" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <AddEmployeePage />
                  </RoleRoute>
                } />
                <Route path="employees/:id/offboarding" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER']}>
                    <EmployeeOffboardingPage />
                  </RoleRoute>
                } />
                <Route path="employees/:id" element={<EmployeeDetailPage />} />
                <Route path="departments" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <DepartmentsPage />
                  </RoleRoute>
                } />
                <Route path="attendance" element={<AttendanceAdminPage />} />
                <Route path="attendance/corrections" element={<CorrectionPage mode="admin" />} />
                <Route path="attendance-settings" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <AttendanceSettingsPage />
                  </RoleRoute>
                } />
                <Route path="leave" element={<LeaveAdminPage />} />
                <Route path="payroll" element={<SalariesPage />} />
                <Route path="payroll/advance" element={<SalaryAdvancePage mode="admin" />} />
                <Route path="payroll/policies" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <PayrollPoliciesPage />
                  </RoleRoute>
                } />
                <Route path="payroll/generate" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <PayrollGeneratePage />
                  </RoleRoute>
                } />
                <Route path="shifts" element={<ShiftsPage />} />
                <Route path="expenses" element={<ExpensesPage />} />
                <Route path="recruitment" element={<JobPostingsPage />} />
                <Route path="recruitment/:postingId/applications" element={<ApplicationsPage />} />
                <Route path="performance" element={<CyclesPage />} />
                <Route path="performance/:cycleId/reviews" element={<ReviewPage />} />
                <Route path="compliance" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <CompliancePage />
                  </RoleRoute>
                } />
                <Route path="announcements" element={<AnnouncementsPage />} />
                <Route path="worklog" element={<WorklogAdminPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="notification-logs" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <NotificationLogsPage />
                  </RoleRoute>
                } />
                <Route path="audit-log" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <AuditLogPage />
                  </RoleRoute>
                } />
                <Route path="settings" element={
                  <RoleRoute roles={['SUPER_ADMIN', 'HR_ADMIN']}>
                    <SettingsPage />
                  </RoleRoute>
                } />
              </Route>

              {/* ── CATCH-ALL ─────────────────────────────── */}
              <Route path="*" element={<Navigate to="dashboard" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
