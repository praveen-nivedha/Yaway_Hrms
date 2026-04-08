import { useSelector } from 'react-redux';
import type { RootState } from '@/app/store';

export function useAuth() {
  const auth = useSelector((state: RootState) => state.auth);
  const role = auth.user?.role ?? null;
  const r = role ?? '';
  return {
    user: auth.user,
    isAuthenticated: !!auth.accessToken,
    role,

    // Layout-level
    isEmployee: role === 'EMPLOYEE',
    isDeptHead: role === 'DEPT_HEAD',
    isSuperAdmin: role === 'SUPER_ADMIN',

    // Tier 1 — financial / org-level (SUPER_ADMIN + HR_ADMIN)
    isHrAdmin: ['SUPER_ADMIN', 'HR_ADMIN'].includes(r),
    canManagePayroll: ['SUPER_ADMIN', 'HR_ADMIN'].includes(r),       // reimburse expenses, generate payroll
    canManageOrganization: ['SUPER_ADMIN', 'HR_ADMIN'].includes(r),  // org settings, audit log
    canManageDepartments: ['SUPER_ADMIN', 'HR_ADMIN'].includes(r),

    // Tier 2 — operational HR (SUPER_ADMIN + HR_ADMIN + HR_MANAGER)
    isAdmin: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(r),
    canManageEmployees: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(r),
    canManageRoles: ['SUPER_ADMIN', 'HR_ADMIN'].includes(r),
    canApproveLeave: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(r),
    canApproveExpenses: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(r),
    canReviewCorrections: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(r),

    // Tier 3 — view-level (all admin roles including DEPT_HEAD)
    canViewAdminContent: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'].includes(r),
  };
}
