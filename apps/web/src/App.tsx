import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { useAuth } from '@/hooks/useAuth';
import Spinner from '@/components/ui/Spinner';

const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const AdminLayout = lazy(() => import('@/components/layout/AdminLayout'));
const EmployeeLayout = lazy(() => import('@/components/layout/EmployeeLayout'));
const KioskAttendancePage = lazy(
  () => import('@/features/attendance/KioskAttendancePage'),
);

function PrivateRoute({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role ?? '')) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/kiosk" element={<KioskAttendancePage />} />
          <Route path="/" element={<Navigate to="/login" replace />} />

          <Route path="/employee/*" element={
            <PrivateRoute roles={['EMPLOYEE']}>
              <EmployeeLayout />
            </PrivateRoute>
          } />

          <Route path="/*" element={
            <PrivateRoute roles={['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD']}>
              <AdminLayout />
            </PrivateRoute>
          } />
        </Routes>
      </Suspense>
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
    </BrowserRouter>
  );
}
