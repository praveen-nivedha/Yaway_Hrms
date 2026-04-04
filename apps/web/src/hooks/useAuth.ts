import { useSelector } from 'react-redux';
import type { RootState } from '@/app/store';

export function useAuth() {
  const auth = useSelector((state: RootState) => state.auth);
  return {
    user: auth.user,
    isAuthenticated: !!auth.accessToken,
    isAdmin: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(auth.user?.role ?? ''),
    isEmployee: auth.user?.role === 'EMPLOYEE',
  };
}
