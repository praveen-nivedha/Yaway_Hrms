import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import DashboardPage from '@/features/dashboard/DashboardPage';
import EmployeeListPage from '@/features/employees/EmployeeListPage';
import AddEmployeePage from '@/features/employees/AddEmployeePage';
import EmployeeDetailPage from '@/features/employees/EmployeeDetailPage';
import DepartmentsPage from '@/features/departments/DepartmentsPage';
import AttendanceAdminPage from '@/features/attendance/AttendanceAdminPage';
import LeaveAdminPage from '@/features/leave/LeaveAdminPage';
import SalariesPage from '@/features/payroll/SalariesPage';
import PayrollPoliciesPage from '@/features/payroll/PayrollPoliciesPage';
import PayrollGeneratePage from '@/features/payroll/PayrollGeneratePage';
import ShiftsPage from '@/features/shifts/ShiftsPage';
import ExpensesPage from '@/features/expenses/ExpensesPage';
import JobPostingsPage from '@/features/recruitment/JobPostingsPage';
import ApplicationsPage from '@/features/recruitment/ApplicationsPage';
import CyclesPage from '@/features/performance/CyclesPage';
import ReviewPage from '@/features/performance/ReviewPage';
import CompliancePage from '@/features/compliance/CompliancePage';
import AnnouncementsPage from '@/features/announcements/AnnouncementsPage';
import SettingsPage from '@/features/organization/SettingsPage';

export default function AdminLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar variant="admin" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
          <Routes>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="employees" element={<EmployeeListPage />} />
            <Route path="employees/new" element={<AddEmployeePage />} />
            <Route path="employees/:id" element={<EmployeeDetailPage />} />
            <Route path="departments" element={<DepartmentsPage />} />
            <Route path="attendance" element={<AttendanceAdminPage />} />
            <Route path="leave" element={<LeaveAdminPage />} />
            <Route path="payroll" element={<SalariesPage />} />
            <Route path="payroll/policies" element={<PayrollPoliciesPage />} />
            <Route path="payroll/generate" element={<PayrollGeneratePage />} />
            <Route path="shifts" element={<ShiftsPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="recruitment" element={<JobPostingsPage />} />
            <Route path="recruitment/:postingId/applications" element={<ApplicationsPage />} />
            <Route path="performance" element={<CyclesPage />} />
            <Route path="performance/:cycleId/reviews" element={<ReviewPage />} />
            <Route path="compliance" element={<CompliancePage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
