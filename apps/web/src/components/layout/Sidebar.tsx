import { NavLink } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';

interface NavItem {
  label: string;
  path: string;
  roles: string[];
  feature?: string;
  icon: string;
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: '⊞' },
  { label: 'Employees', path: '/employees', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: '👥' },
  { label: 'Departments', path: '/departments', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '🏢' },
  { label: 'Attendance', path: '/attendance', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: '📅' },
  { label: 'Leave', path: '/leave', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: '🏖' },
  { label: 'Payroll', path: '/payroll', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '💰' },
  { label: 'Shifts', path: '/shifts', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '🕒' },
  { label: 'Expenses', path: '/expenses', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: '🧾' },
  { label: 'Recruitment', path: '/recruitment', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], feature: 'recruitment', icon: '🔍' },
  { label: 'Performance', path: '/performance', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], feature: 'performance', icon: '⭐' },
  { label: 'Compliance', path: '/compliance', roles: ['SUPER_ADMIN', 'HR_ADMIN'], feature: 'compliance', icon: '📋' },
  { label: 'Announcements', path: '/announcements', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: '📢' },
  { label: 'Settings', path: '/settings', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '⚙' },
];

const EMPLOYEE_NAV: NavItem[] = [
  { label: 'Profile', path: '/employee/profile', roles: ['EMPLOYEE'], icon: '👤' },
  { label: 'Attendance', path: '/employee/attendance', roles: ['EMPLOYEE'], icon: '📅' },
  { label: 'Leave', path: '/employee/leave', roles: ['EMPLOYEE'], icon: '🏖' },
  { label: 'Payslip', path: '/employee/payslip', roles: ['EMPLOYEE'], icon: '💰' },
  { label: 'Worklog', path: '/employee/worklog', roles: ['EMPLOYEE'], icon: '📝' },
  { label: 'Announcements', path: '/employee/announcements', roles: ['EMPLOYEE'], icon: '📢' },
];

interface SidebarProps {
  variant: 'admin' | 'employee';
}

export default function Sidebar({ variant }: SidebarProps) {
  const { user } = useAuth();
  const recruitmentEnabled = useFeatureFlag('recruitment');
  const performanceEnabled = useFeatureFlag('performance');
  const complianceEnabled = useFeatureFlag('compliance');

  const featureMap: Record<string, boolean> = {
    recruitment: recruitmentEnabled,
    performance: performanceEnabled,
    compliance: complianceEnabled,
  };

  const navItems = variant === 'admin' ? ADMIN_NAV : EMPLOYEE_NAV;

  const visibleItems = navItems.filter((item) => {
    if (!item.roles.includes(user?.role ?? '')) return false;
    if (item.feature && !featureMap[item.feature]) return false;
    return true;
  });

  return (
    <aside className="w-60 bg-[#1E3A5F] text-white min-h-screen flex flex-col">
      <div className="p-4 border-b border-white/10">
        <span className="text-lg font-bold">YawayTech HRMS</span>
      </div>
      <nav className="flex-1 p-2 space-y-0.5">
        {visibleItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
                isActive ? 'bg-white/20 font-medium' : 'hover:bg-white/10'
              }`
            }
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
