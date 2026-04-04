import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import FaceScanPage from '@/features/attendance/FaceScanPage';
import LeavePortalPage from '@/features/leave/LeavePortalPage';
import PayslipPage from '@/features/payroll/PayslipPage';
import WorklogPage from '@/features/worklog/WorklogPage';
import AnnouncementsPage from '@/features/announcements/AnnouncementsPage';
import EmployeeDetailPage from '@/features/employees/EmployeeDetailPage';

export default function EmployeeLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar variant="employee" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
          <Routes>
            <Route path="attendance" element={<FaceScanPage />} />
            <Route path="leave" element={<LeavePortalPage />} />
            <Route path="payslip" element={<PayslipPage />} />
            <Route path="worklog" element={<WorklogPage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="profile" element={<EmployeeDetailPage />} />
            <Route path="*" element={<Navigate to="attendance" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
