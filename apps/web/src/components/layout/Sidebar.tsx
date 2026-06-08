import { NavLink } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useFeatureFlag } from '@/hooks/useFeatureFlag';
import { useGetOrganizationQuery } from '@/features/organization/organizationApi';

interface NavItem {
  label: string;
  path: string;
  roles: string[];
  feature?: string;
  icon: string;
}

const MY_SPACE_NAV: NavItem[] = [
  { label: 'My Profile', path: '/my/profile', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'ME' },
  { label: 'My Attendance', path: '/my/attendance', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'AT' },
  { label: 'Att. Calendar', path: '/my/attendance-calendar', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'CA' },
  { label: 'My Correction', path: '/my/attendance-correction', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'CR' },
  { label: 'My Leave', path: '/my/leave', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'LV' },
  { label: 'My Payslip', path: '/my/payslip', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'PY' },
  { label: 'My Worklog', path: '/my/worklog', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'WL' },
  { label: 'My Advance', path: '/my/salary-advance', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'SA' },
  { label: 'Announcements', path: '/my/announcements', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'AN' },
  { label: 'Notifications', path: '/my/notifications', roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'NF' },
];

const MANAGEMENT_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: 'DB' },
  { label: 'Employees', path: '/employees', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: 'EM' },
  { label: 'Offboarding', path: '/employees/offboarding', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: 'OF' },
  { label: 'Org Chart', path: '/employees/org-chart', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'], icon: 'OC' },
  { label: 'Departments', path: '/departments', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'DP' },
  { label: 'Attendance', path: '/attendance', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: 'AT' },
  { label: 'Att. Settings', path: '/attendance-settings', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'AS' },
  { label: 'Corrections', path: '/attendance/corrections', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: 'CR' },
  { label: 'Leave', path: '/leave', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: 'LV' },
  { label: 'Payroll', path: '/payroll', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'PY' },
  { label: 'Generate Payroll', path: '/payroll/generate', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'GP' },
  { label: 'Payroll Policies', path: '/payroll/policies', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'PP' },
  { label: 'Salary Advance', path: '/payroll/advance', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: 'SA' },
  { label: 'Shifts', path: '/shifts', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: 'SH' },
  { label: 'Expenses', path: '/expenses', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: 'EX' },
  { label: 'Recruitment', path: '/recruitment', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], feature: 'recruitment', icon: 'RC' },
  { label: 'Performance', path: '/performance', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], feature: 'performance', icon: 'PF' },
  { label: 'Compliance', path: '/compliance', roles: ['SUPER_ADMIN', 'HR_ADMIN'], feature: 'compliance', icon: 'CP' },
  { label: 'Worklog', path: '/worklog', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: 'WL' },
  { label: 'Announcements', path: '/announcements', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: 'AN' },
  { label: 'Notifications', path: '/notifications', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: 'NF' },
  { label: 'Notif. Logs', path: '/notification-logs', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'NL' },
  { label: 'Audit Log', path: '/audit-log', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'AL' },
  { label: 'Settings', path: '/settings', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: 'ST' },
];

export default function Sidebar() {
  const { user } = useAuth();
  const { data: org } = useGetOrganizationQuery();
  const recruitmentEnabled = useFeatureFlag('recruitment');
  const performanceEnabled = useFeatureFlag('performance');
  const complianceEnabled = useFeatureFlag('compliance');

  const role = user?.role ?? '';
  const featureMap: Record<string, boolean> = {
    recruitment: recruitmentEnabled,
    performance: performanceEnabled,
    compliance: complianceEnabled,
  };

  const filterItems = (items: NavItem[]) =>
    items.filter((item) => {
      if (!item.roles.includes(role)) return false;
      if (item.feature && !featureMap[item.feature]) return false;
      return true;
    });

  const mySpaceItems = filterItems(MY_SPACE_NAV);
  const managementItems = filterItems(MANAGEMENT_NAV);
  const showBothSections = mySpaceItems.length > 0 && managementItems.length > 0;

  const renderNavItem = (item: NavItem) => (
    <NavLink
      key={item.path}
      to={item.path}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
          isActive ? 'bg-white/20 font-medium' : 'hover:bg-white/10'
        }`
      }
    >
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/10 text-[10px] font-semibold tracking-[0.18em] text-white/90">
        {item.icon}
      </span>
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <aside
      className="sticky top-0 flex h-screen w-60 shrink-0 flex-col overflow-hidden text-white"
      style={{ backgroundColor: org?.primaryColor ?? '#1E3A5F' }}
    >
      <div className="border-b border-white/10 px-4 py-4">
        <div className="text-[11px] uppercase tracking-[0.24em] text-white/60">HRMS</div>
        <div className="mt-1 text-lg font-semibold">{org?.name ?? 'YawayTech'}</div>
      </div>

      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
        {mySpaceItems.length > 0 && (
          <>
            {showBothSections && (
              <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-white/40">
                My Space
              </p>
            )}
            {mySpaceItems.map(renderNavItem)}
          </>
        )}

        {showBothSections && <div className="my-2 border-t border-white/10" />}

        {managementItems.length > 0 && (
          <>
            {showBothSections && (
              <p className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-widest text-white/40">
                Management
              </p>
            )}
            {managementItems.map(renderNavItem)}
          </>
        )}
      </nav>
    </aside>
  );
}
