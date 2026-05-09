import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import Spinner from '@/components/ui/Spinner';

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

export default function EmployeeLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar variant="employee" />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header />
        <main className="min-h-0 flex-1 overflow-y-auto bg-gray-50 p-6">
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route path="attendance" element={<FaceScanPage />} />
              <Route path="leave" element={<LeavePortalPage />} />
              <Route path="payslip" element={<PayslipPage />} />
              <Route path="worklog" element={<WorklogPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="profile" element={<EmployeeDetailPage />} />
              <Route path="attendance-correction" element={<CorrectionPage />} />
              <Route path="attendance-calendar" element={<EmployeeAttendanceCalendar />} />
              <Route path="salary-advance" element={<SalaryAdvancePage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="*" element={<Navigate to="attendance" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
