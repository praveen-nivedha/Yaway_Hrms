import { useSelector } from 'react-redux';
import type { RootState } from '@/app/store';

export function useAuth() {
  const auth = useSelector((state: RootState) => state.auth);
  const role = auth.user?.role ?? null;
  return {
    user: auth.user,
    isAuthenticated: !!auth.accessToken,
    role,
    isAdmin: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(role ?? ''),
    isEmployee: role === 'EMPLOYEE',
    canManageEmployees: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(role ?? ''),
    canManageRoles: ['SUPER_ADMIN', 'HR_ADMIN'].includes(role ?? ''),
    canManageDepartments: ['SUPER_ADMIN', 'HR_ADMIN'].includes(role ?? ''),
    canManageOrganization: ['SUPER_ADMIN', 'HR_ADMIN'].includes(role ?? ''),
  };
}
