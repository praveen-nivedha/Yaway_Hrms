# YawayTech HRMS — Phase 5: Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete React 19 frontend with feature-folder structure, RTK Query for all API calls, role-based dynamic navigation, and complete UIs for all admin and employee workflows.

**Architecture:** React 19 + Vite + TypeScript in `apps/web/`. RTK Query replaces manual Redux actions + axios (auto caching, loading states, cache invalidation). Feature-folder structure: one folder per domain containing its API slice, pages, and components. Dynamic departments — fetched from API, not hardcoded. Sidebar computed from JWT role + org feature flags loaded at app start.

**Tech Stack:** React 19, Vite 7, TypeScript 5, TailwindCSS v4, Redux Toolkit + RTK Query, React Router v7, React Hook Form, Zod, Recharts, date-fns, react-toastify, jspdf

---

## File Map

```
apps/web/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
├── Dockerfile
├── nginx.conf
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── app/
    │   ├── store.ts                  # RTK store
    │   ├── api.ts                    # RTK Query base API (baseQuery with auth + refresh)
    │   └── router.tsx                # All routes, role guards
    ├── features/
    │   ├── auth/
    │   │   ├── authSlice.ts          # user, tokens in Redux
    │   │   ├── authApi.ts            # login, logout, me mutations/queries
    │   │   └── LoginPage.tsx
    │   ├── dashboard/
    │   │   ├── dashboardApi.ts
    │   │   └── DashboardPage.tsx
    │   ├── organization/
    │   │   ├── organizationApi.ts
    │   │   └── SettingsPage.tsx
    │   ├── employees/
    │   │   ├── employeesApi.ts
    │   │   ├── EmployeeListPage.tsx
    │   │   ├── EmployeeDetailPage.tsx
    │   │   ├── AddEmployeePage.tsx
    │   │   └── components/
    │   │       ├── FaceRegisterModal.tsx
    │   │       └── BankDetailsSection.tsx
    │   ├── departments/
    │   │   ├── departmentsApi.ts
    │   │   └── DepartmentsPage.tsx
    │   ├── attendance/
    │   │   ├── attendanceApi.ts
    │   │   ├── AttendanceAdminPage.tsx
    │   │   ├── EmployeeAttendancePage.tsx
    │   │   ├── FaceScanPage.tsx
    │   │   └── components/
    │   │       ├── AttendanceCalendar.tsx
    │   │       └── CheckInTimer.tsx
    │   ├── leave/
    │   │   ├── leaveApi.ts
    │   │   ├── LeaveAdminPage.tsx
    │   │   ├── LeavePortalPage.tsx
    │   │   └── components/
    │   │       ├── LeaveRequestForm.tsx
    │   │       └── LeaveBalanceCards.tsx
    │   ├── payroll/
    │   │   ├── payrollApi.ts
    │   │   ├── PayrollPoliciesPage.tsx
    │   │   ├── PayrollGeneratePage.tsx
    │   │   ├── SalariesPage.tsx
    │   │   └── PayslipPage.tsx
    │   ├── shifts/
    │   │   ├── shiftsApi.ts
    │   │   └── ShiftsPage.tsx
    │   ├── expenses/
    │   │   ├── expensesApi.ts
    │   │   └── ExpensesPage.tsx
    │   ├── worklog/
    │   │   ├── worklogApi.ts
    │   │   └── WorklogPage.tsx
    │   ├── recruitment/
    │   │   ├── recruitmentApi.ts
    │   │   ├── JobPostingsPage.tsx
    │   │   └── ApplicationsPage.tsx
    │   ├── performance/
    │   │   ├── performanceApi.ts
    │   │   ├── CyclesPage.tsx
    │   │   └── ReviewPage.tsx
    │   ├── compliance/
    │   │   ├── complianceApi.ts
    │   │   └── CompliancePage.tsx
    │   └── announcements/
    │       ├── announcementsApi.ts
    │       └── AnnouncementsPage.tsx
    ├── components/
    │   ├── ui/
    │   │   ├── Button.tsx
    │   │   ├── Modal.tsx
    │   │   ├── Table.tsx
    │   │   ├── Badge.tsx
    │   │   ├── Input.tsx
    │   │   ├── Select.tsx
    │   │   ├── Spinner.tsx
    │   │   └── EmptyState.tsx
    │   ├── layout/
    │   │   ├── AdminLayout.tsx
    │   │   ├── EmployeeLayout.tsx
    │   │   ├── Sidebar.tsx
    │   │   └── Header.tsx
    │   └── charts/
    │       ├── AttendancePieChart.tsx
    │       └── ExpenseBarChart.tsx
    ├── hooks/
    │   ├── useAuth.ts
    │   └── useFeatureFlag.ts
    └── types/
        └── index.ts
```

---

## Task 1: Vite + React Setup

**Files:**
- Create: `apps/web/` (full Vite app)
- Create: `apps/web/src/app/store.ts`
- Create: `apps/web/src/app/api.ts`
- Create: `apps/web/src/types/index.ts`

- [ ] **Step 1: Scaffold Vite React TypeScript app**

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

- [ ] **Step 2: Install all dependencies**

```bash
pnpm add @reduxjs/toolkit react-redux react-router-dom \
  @tailwindcss/vite tailwindcss \
  react-hook-form @hookform/resolvers zod \
  recharts date-fns react-toastify \
  axios

pnpm add -D @types/react @types/react-dom vite @vitejs/plugin-react
```

- [ ] **Step 3: Configure `vite.config.ts`**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
});
```

- [ ] **Step 4: Create `src/types/index.ts`**

```typescript
export interface User {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'HR_ADMIN' | 'HR_MANAGER' | 'DEPT_HEAD' | 'EMPLOYEE';
  organizationId: string;
  employeeId?: string;
}

export interface Organization {
  id: string;
  name: string;
  logo?: string;
  primaryColor: string;
  timezone: string;
  featureFlags: Record<string, boolean>;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  defaultAttendanceMode: 'IP_WHITELIST' | 'GEO_FENCE' | 'KIOSK';
}

export interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  departmentId: string;
  department?: Department;
  status: 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED';
  attendanceMode: 'IP_WHITELIST' | 'GEO_FENCE' | 'KIOSK';
  joiningDate: string;
  pfNumber?: string;
  esiNumber?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankName?: string;
}

export interface AttendanceDay {
  id: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE';
  workedMinutes: number;
  overtimeMinutes: number;
}

export interface LeaveRequest {
  id: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionNote?: string;
}

export interface GeneratedPayroll {
  id: string;
  employeeId: string;
  periodMonth: number;
  periodYear: number;
  basicSalary: number;
  grossSalary: number;
  netSalary: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  pt: number;
  tds: number;
  status: 'DRAFT' | 'APPROVED' | 'PAID';
  payslipUrl?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
}
```

- [ ] **Step 5: Create `src/app/store.ts`**

```typescript
import { configureStore } from '@reduxjs/toolkit';
import { api } from './api';
import authReducer from '@/features/auth/authSlice';

export const store = configureStore({
  reducer: {
    [api.reducerPath]: api.reducer,
    auth: authReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(api.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

- [ ] **Step 6: Create `src/app/api.ts`**

```typescript
import { createApi, fetchBaseQuery, BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { RootState } from './store';
import { logout, setTokens } from '@/features/auth/authSlice';

const baseQuery = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

// Auto-refresh token on 401
const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  let result = await baseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401) {
    const refreshToken = (api.getState() as RootState).auth.refreshToken;
    if (refreshToken) {
      const refreshResult = await baseQuery(
        { url: '/auth/refresh', method: 'POST', body: { refreshToken } },
        api,
        extraOptions,
      );
      if (refreshResult.data) {
        const { accessToken, refreshToken: newRefresh } = (refreshResult.data as any).data;
        api.dispatch(setTokens({ accessToken, refreshToken: newRefresh }));
        result = await baseQuery(args, api, extraOptions);
      } else {
        api.dispatch(logout());
      }
    } else {
      api.dispatch(logout());
    }
  }

  return result;
};

export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Employee', 'Department', 'Attendance', 'Leave', 'Payroll', 'Announcement', 'Recruitment', 'Performance', 'Compliance', 'Organization'],
  endpoints: () => ({}),
});
```

- [ ] **Step 7: Update `src/main.tsx`**

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './app/store';
import App from './App';
import 'react-toastify/dist/ReactToastify.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>,
);
```

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat: bootstrap React 19 web app with RTK Query, TailwindCSS, React Router"
```

---

## Task 2: Auth — Login + Token Management

**Files:**
- Create: `apps/web/src/features/auth/authSlice.ts`
- Create: `apps/web/src/features/auth/authApi.ts`
- Create: `apps/web/src/features/auth/LoginPage.tsx`
- Create: `apps/web/src/hooks/useAuth.ts`

- [ ] **Step 1: Create `authSlice.ts`**

```typescript
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { User } from '@/types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
}

const stored = localStorage.getItem('auth');
const initial: AuthState = stored ? JSON.parse(stored) : { user: null, accessToken: null, refreshToken: null };

const authSlice = createSlice({
  name: 'auth',
  initialState: initial,
  reducers: {
    setAuth(state, action: PayloadAction<{ user: User; accessToken: string; refreshToken: string }>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      localStorage.setItem('auth', JSON.stringify(state));
    },
    setTokens(state, action: PayloadAction<{ accessToken: string; refreshToken: string }>) {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      localStorage.setItem('auth', JSON.stringify(state));
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      localStorage.removeItem('auth');
    },
  },
});

export const { setAuth, setTokens, logout } = authSlice.actions;
export default authSlice.reducer;
```

- [ ] **Step 2: Create `authApi.ts`**

```typescript
import { api } from '@/app/api';

export const authApi = api.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<
      { user: any; accessToken: string; refreshToken: string },
      { email: string; password: string }
    >({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    me: builder.query<any, void>({
      query: () => '/auth/me',
      transformResponse: (res: any) => res.data,
    }),
  }),
});

export const { useLoginMutation, useLogoutMutation, useMeQuery } = authApi;
```

- [ ] **Step 3: Create `LoginPage.tsx`**

```typescript
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useLoginMutation } from './authApi';
import { setAuth } from './authSlice';

const schema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof schema>;

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [login, { isLoading }] = useLoginMutation();

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      const result = await login(data).unwrap();
      dispatch(setAuth({ user: result.user, accessToken: result.accessToken, refreshToken: result.refreshToken }));
      if (result.user.role === 'EMPLOYEE') {
        navigate('/employee/attendance');
      } else {
        navigate('/dashboard');
      }
    } catch {
      toast.error('Invalid email or password');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-[#1E3A5F]">YawayTech HRMS</h1>
          <p className="text-gray-500 mt-1">Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              {...register('email')}
              type="email"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"
              placeholder="admin@company.com"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              {...register('password')}
              type="password"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"
              placeholder="••••••••"
            />
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#1E3A5F] text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-[#15294a] disabled:opacity-50 transition-colors"
          >
            {isLoading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `useAuth.ts`**

```typescript
import { useSelector } from 'react-redux';
import { RootState } from '@/app/store';

export function useAuth() {
  const auth = useSelector((state: RootState) => state.auth);
  return {
    user: auth.user,
    isAuthenticated: !!auth.accessToken,
    isAdmin: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(auth.user?.role ?? ''),
    isEmployee: auth.user?.role === 'EMPLOYEE',
  };
}
```

- [ ] **Step 5: Create `App.tsx` with routing**

```typescript
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { useAuth } from '@/hooks/useAuth';
import LoginPage from '@/features/auth/LoginPage';
import AdminLayout from '@/components/layout/AdminLayout';
import EmployeeLayout from '@/components/layout/EmployeeLayout';

function PrivateRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role ?? '')) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Admin routes */}
        <Route path="/*" element={
          <PrivateRoute roles={['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD']}>
            <AdminLayout />
          </PrivateRoute>
        } />

        {/* Employee routes */}
        <Route path="/employee/*" element={
          <PrivateRoute roles={['EMPLOYEE']}>
            <EmployeeLayout />
          </PrivateRoute>
        } />
      </Routes>
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
    </BrowserRouter>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/auth apps/web/src/hooks/useAuth.ts apps/web/src/App.tsx apps/web/src/main.tsx
git commit -m "feat: add auth slice, login page with form validation, token refresh interceptor"
```

---

## Task 3: Layout + Dynamic Sidebar

**Files:**
- Create: `apps/web/src/components/layout/Sidebar.tsx`
- Create: `apps/web/src/components/layout/Header.tsx`
- Create: `apps/web/src/components/layout/AdminLayout.tsx`
- Create: `apps/web/src/components/layout/EmployeeLayout.tsx`
- Create: `apps/web/src/features/organization/organizationApi.ts`
- Create: `apps/web/src/hooks/useFeatureFlag.ts`

- [ ] **Step 1: Create `organizationApi.ts`**

```typescript
import { api } from '@/app/api';
import { Organization } from '@/types';

export const organizationApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getOrganization: builder.query<Organization, void>({
      query: () => '/organization',
      transformResponse: (res: any) => res.data,
      providesTags: ['Organization'],
    }),
    updateOrganization: builder.mutation<Organization, Partial<Organization>>({
      query: (body) => ({ url: '/organization', method: 'PATCH', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Organization'],
    }),
  }),
});

export const { useGetOrganizationQuery, useUpdateOrganizationMutation } = organizationApi;
```

- [ ] **Step 2: Create `useFeatureFlag.ts`**

```typescript
import { useGetOrganizationQuery } from '@/features/organization/organizationApi';

export function useFeatureFlag(feature: string): boolean {
  const { data: org } = useGetOrganizationQuery();
  if (!org) return true; // default to enabled if not loaded
  return org.featureFlags[feature] !== false;
}
```

- [ ] **Step 3: Create `Sidebar.tsx`**

```typescript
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
  { label: 'Leave', path: '/leave', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: '🏖️' },
  { label: 'Payroll', path: '/payroll', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '💰' },
  { label: 'Shifts', path: '/shifts', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '🕒' },
  { label: 'Expenses', path: '/expenses', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], icon: '🧾' },
  { label: 'Recruitment', path: '/recruitment', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'], feature: 'recruitment', icon: '🔍' },
  { label: 'Performance', path: '/performance', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], feature: 'performance', icon: '⭐' },
  { label: 'Compliance', path: '/compliance', roles: ['SUPER_ADMIN', 'HR_ADMIN'], feature: 'compliance', icon: '📋' },
  { label: 'Announcements', path: '/announcements', roles: ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'], icon: '📢' },
  { label: 'Settings', path: '/settings', roles: ['SUPER_ADMIN', 'HR_ADMIN'], icon: '⚙️' },
];

const EMPLOYEE_NAV: NavItem[] = [
  { label: 'Profile', path: '/employee/profile', roles: ['EMPLOYEE'], icon: '👤' },
  { label: 'Attendance', path: '/employee/attendance', roles: ['EMPLOYEE'], icon: '📅' },
  { label: 'Leave', path: '/employee/leave', roles: ['EMPLOYEE'], icon: '🏖️' },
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
```

- [ ] **Step 4: Create `Header.tsx`**

```typescript
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { logout } from '@/features/auth/authSlice';
import { useGetOrganizationQuery } from '@/features/organization/organizationApi';

export default function Header() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: org } = useGetOrganizationQuery();

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      <span className="text-gray-600 text-sm font-medium">{org?.name}</span>
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-600">{user?.email}</span>
        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-medium">
          {user?.role?.replace('_', ' ')}
        </span>
        <button
          onClick={handleLogout}
          className="text-sm text-gray-500 hover:text-red-600 transition-colors"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
```

- [ ] **Step 5: Create `AdminLayout.tsx`**

```typescript
import { Outlet, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import DashboardPage from '@/features/dashboard/DashboardPage';
import EmployeeListPage from '@/features/employees/EmployeeListPage';
import EmployeeDetailPage from '@/features/employees/EmployeeDetailPage';
import AddEmployeePage from '@/features/employees/AddEmployeePage';
import DepartmentsPage from '@/features/departments/DepartmentsPage';
import AttendanceAdminPage from '@/features/attendance/AttendanceAdminPage';
import LeaveAdminPage from '@/features/leave/LeaveAdminPage';
import PayrollPoliciesPage from '@/features/payroll/PayrollPoliciesPage';
import PayrollGeneratePage from '@/features/payroll/PayrollGeneratePage';
import SalariesPage from '@/features/payroll/SalariesPage';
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
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/layout apps/web/src/features/organization apps/web/src/hooks/useFeatureFlag.ts
git commit -m "feat: add dynamic sidebar (role + feature flag driven), admin and employee layouts"
```

---

## Task 4: Shared UI Components

**Files:**
- Create: `apps/web/src/components/ui/` (all 7 components)

- [ ] **Step 1: Create all UI primitives**

`Button.tsx`:
```typescript
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export default function Button({ variant = 'primary', size = 'md', loading, children, className, ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center rounded-md font-medium transition-colors disabled:opacity-50';
  const variants = {
    primary: 'bg-[#1E3A5F] text-white hover:bg-[#15294a]',
    secondary: 'bg-gray-100 text-gray-700 hover:bg-gray-200',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'text-gray-600 hover:bg-gray-100',
  };
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm', lg: 'px-6 py-3 text-base' };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className ?? ''}`} disabled={loading || props.disabled} {...props}>
      {loading ? <span className="animate-spin mr-2">⟳</span> : null}
      {children}
    </button>
  );
}
```

`Badge.tsx`:
```typescript
type BadgeVariant = 'green' | 'red' | 'yellow' | 'blue' | 'gray';

const COLORS: Record<BadgeVariant, string> = {
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  blue: 'bg-blue-100 text-blue-800',
  gray: 'bg-gray-100 text-gray-700',
};

export default function Badge({ label, variant = 'gray' }: { label: string; variant?: BadgeVariant }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${COLORS[variant]}`}>
      {label}
    </span>
  );
}
```

`Spinner.tsx`:
```typescript
export default function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' };
  return (
    <div className="flex items-center justify-center p-8">
      <div className={`${s[size]} border-4 border-gray-200 border-t-[#1E3A5F] rounded-full animate-spin`} />
    </div>
  );
}
```

`EmptyState.tsx`:
```typescript
export default function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="text-4xl mb-4">📭</div>
      <h3 className="text-lg font-medium text-gray-900">{title}</h3>
      {description && <p className="text-sm text-gray-500 mt-1 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
```

`Modal.tsx`:
```typescript
export default function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
```

`Table.tsx`:
```typescript
interface Column<T> { key: string; header: string; render?: (row: T) => React.ReactNode }

export default function Table<T extends Record<string, any>>({ columns, data, onRowClick }: { columns: Column<T>[]; data: T[]; onRowClick?: (row: T) => void }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {data.map((row, i) => (
            <tr key={i} onClick={() => onRowClick?.(row)} className={onRowClick ? 'cursor-pointer hover:bg-gray-50' : ''}>
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap">
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/ui
git commit -m "feat: add shared UI components (Button, Badge, Modal, Table, Spinner, EmptyState)"
```

---

## Task 5: Employees Feature

**Files:**
- Create: `apps/web/src/features/employees/employeesApi.ts`
- Create: `apps/web/src/features/employees/EmployeeListPage.tsx`
- Create: `apps/web/src/features/employees/AddEmployeePage.tsx`

- [ ] **Step 1: Create `employeesApi.ts`**

```typescript
import { api } from '@/app/api';
import { Employee } from '@/types';

export const employeesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getEmployees: builder.query<Employee[], { departmentId?: string }>({
      query: (params) => ({ url: '/employees', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Employee'],
    }),
    getEmployee: builder.query<Employee, string>({
      query: (id) => `/employees/${id}`,
      transformResponse: (res: any) => res.data,
      providesTags: (_, __, id) => [{ type: 'Employee', id }],
    }),
    createEmployee: builder.mutation<Employee, any>({
      query: (body) => ({ url: '/employees', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    updateEmployee: builder.mutation<Employee, { id: string; data: Partial<Employee> }>({
      query: ({ id, data }) => ({ url: `/employees/${id}`, method: 'PATCH', body: data }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: (_, __, { id }) => [{ type: 'Employee', id }],
    }),
    registerFace: builder.mutation<any, { id: string; imageBase64: string }>({
      query: ({ id, imageBase64 }) => ({ url: `/employees/${id}/face`, method: 'POST', body: { imageBase64 } }),
      transformResponse: (res: any) => res.data,
    }),
  }),
});

export const { useGetEmployeesQuery, useGetEmployeeQuery, useCreateEmployeeMutation, useUpdateEmployeeMutation, useRegisterFaceMutation } = employeesApi;
```

- [ ] **Step 2: Create `EmployeeListPage.tsx`**

```typescript
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetEmployeesQuery } from './employeesApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import { Employee } from '@/types';

export default function EmployeeListPage() {
  const navigate = useNavigate();
  const [deptFilter, setDeptFilter] = useState('');
  const { data: employees, isLoading } = useGetEmployeesQuery({ departmentId: deptFilter || undefined });
  const { data: departments } = useGetDepartmentsQuery();

  const columns = [
    { key: 'employeeCode', header: 'Code' },
    { key: 'name', header: 'Name', render: (row: Employee) => `${row.firstName} ${row.lastName}` },
    { key: 'department', header: 'Department', render: (row: Employee) => row.department?.name ?? '-' },
    {
      key: 'status', header: 'Status',
      render: (row: Employee) => (
        <Badge label={row.status} variant={row.status === 'ACTIVE' ? 'green' : 'gray'} />
      ),
    },
    { key: 'joiningDate', header: 'Joined', render: (row: Employee) => new Date(row.joiningDate).toLocaleDateString('en-IN') },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Employees</h1>
        <Button onClick={() => navigate('/employees/new')}>Add Employee</Button>
      </div>

      <div className="mb-4">
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
        >
          <option value="">All Departments</option>
          {departments?.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {!employees?.length ? (
        <EmptyState title="No employees yet" description="Add your first employee to get started." action={<Button onClick={() => navigate('/employees/new')}>Add Employee</Button>} />
      ) : (
        <Table columns={columns} data={employees} onRowClick={(row) => navigate(`/employees/${row.id}`)} />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create `AddEmployeePage.tsx` with validation**

```typescript
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useCreateEmployeeMutation } from './employeesApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import Button from '@/components/ui/Button';

const schema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email().optional().or(z.literal('')),
  employeeCode: z.string().min(1),
  departmentId: z.string().min(1, 'Select a department'),
  joiningDate: z.string().min(1),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional(),
  panNumber: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function AddEmployeePage() {
  const navigate = useNavigate();
  const [createEmployee, { isLoading }] = useCreateEmployeeMutation();
  const { data: departments } = useGetDepartmentsQuery();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { employmentType: 'FULL_TIME' },
  });

  const onSubmit = async (data: FormData) => {
    try {
      await createEmployee(data).unwrap();
      toast.success('Employee added successfully');
      navigate('/employees');
    } catch {
      toast.error('Failed to add employee');
    }
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Add Employee</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          {[
            { name: 'firstName' as const, label: 'First Name' },
            { name: 'lastName' as const, label: 'Last Name' },
            { name: 'employeeCode' as const, label: 'Employee Code' },
            { name: 'email' as const, label: 'Email', type: 'email' },
            { name: 'phone' as const, label: 'Phone' },
            { name: 'joiningDate' as const, label: 'Joining Date', type: 'date' },
            { name: 'panNumber' as const, label: 'PAN Number' },
            { name: 'password' as const, label: 'Login Password', type: 'password' },
          ].map(({ name, label, type = 'text' }) => (
            <div key={name}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              <input {...register(name)} type={type} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
              {errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}
            </div>
          ))}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
          <select {...register('departmentId')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            <option value="">Select department</option>
            {departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          {errors.departmentId && <p className="text-red-500 text-xs mt-1">{errors.departmentId.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
          <select {...register('employmentType')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
            <option value="FULL_TIME">Full Time</option>
            <option value="PART_TIME">Part Time</option>
            <option value="CONTRACT">Contract</option>
          </select>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={isLoading}>Add Employee</Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/employees')}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/employees
git commit -m "feat: add employees feature with list, add form, and department filter"
```

---

## Task 6: Attendance Feature (Admin + Employee Face Scan)

**Files:**
- Create: `apps/web/src/features/attendance/attendanceApi.ts`
- Create: `apps/web/src/features/attendance/AttendanceAdminPage.tsx`
- Create: `apps/web/src/features/attendance/FaceScanPage.tsx`
- Create: `apps/web/src/features/attendance/components/CheckInTimer.tsx`

- [ ] **Step 1: Create `attendanceApi.ts`**

```typescript
import { api } from '@/app/api';

export const attendanceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    checkIn: builder.mutation<any, { faceImage: string; lat?: number; lng?: number; deviceToken?: string }>({
      query: (body) => ({ url: '/attendance/checkin', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Attendance'],
    }),
    checkOut: builder.mutation<any, { faceImage: string; lat?: number; lng?: number; deviceToken?: string }>({
      query: (body) => ({ url: '/attendance/checkout', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Attendance'],
    }),
    getTodayAttendance: builder.query<any, void>({
      query: () => '/attendance/today',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getMonthlyAttendance: builder.query<any[], { month: string; employeeId?: string }>({
      query: (params) => ({ url: '/attendance/month', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
  }),
});

export const { useCheckInMutation, useCheckOutMutation, useGetTodayAttendanceQuery, useGetMonthlyAttendanceQuery } = attendanceApi;
```

- [ ] **Step 2: Create `FaceScanPage.tsx`**

```typescript
import { useRef, useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { useCheckInMutation, useCheckOutMutation, useGetTodayAttendanceQuery } from './attendanceApi';
import { useGetEmployeeQuery } from '@/features/employees/employeesApi';
import { useAuth } from '@/hooks/useAuth';
import CheckInTimer from './components/CheckInTimer';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';

export default function FaceScanPage() {
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [processing, setProcessing] = useState(false);

  const { data: today, isLoading: todayLoading } = useGetTodayAttendanceQuery();
  const { data: employee } = useGetEmployeeQuery(user?.employeeId ?? '', { skip: !user?.employeeId });
  const [checkIn] = useCheckInMutation();
  const [checkOut] = useCheckOutMutation();

  const isCheckedIn = !!today?.checkIn;
  const isCheckedOut = !!today?.checkOut;

  useEffect(() => {
    if (cameraOn && videoRef.current) {
      navigator.mediaDevices.getUserMedia({ video: true })
        .then((stream) => { if (videoRef.current) videoRef.current.srcObject = stream; })
        .catch(() => toast.error('Camera access denied'));
    }
    return () => {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraOn]);

  const captureAndSubmit = useCallback(async () => {
    if (!canvasRef.current || !videoRef.current) return;
    setProcessing(true);

    const canvas = canvasRef.current;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext('2d')!.drawImage(videoRef.current, 0, 0);
    const faceImage = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];

    let lat: number | undefined;
    let lng: number | undefined;

    if (employee?.attendanceMode === 'GEO_FENCE') {
      try {
        const pos = await new Promise<GeolocationPosition>((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000 }),
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch {
        toast.error('Location access denied. Required for attendance.');
        setProcessing(false);
        return;
      }
    }

    try {
      if (!isCheckedIn) {
        await checkIn({ faceImage, lat, lng }).unwrap();
        toast.success('Checked in successfully!');
      } else {
        await checkOut({ faceImage, lat, lng }).unwrap();
        toast.success('Checked out successfully!');
      }
      setCameraOn(false);
    } catch (err: any) {
      toast.error(err.data?.message ?? 'Face verification failed');
    } finally {
      setProcessing(false);
    }
  }, [isCheckedIn, employee, checkIn, checkOut]);

  if (todayLoading) return <Spinner />;

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Attendance</h1>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="text-center mb-6">
          {isCheckedOut ? (
            <div className="text-green-600 font-medium">You have completed your shift today ✓</div>
          ) : isCheckedIn ? (
            <div>
              <div className="text-blue-600 font-medium mb-2">You are checked in</div>
              <CheckInTimer checkInTime={today.checkIn} />
            </div>
          ) : (
            <div className="text-gray-600">You have not checked in today</div>
          )}
        </div>

        {!isCheckedOut && (
          <>
            {cameraOn ? (
              <div className="space-y-4">
                <video ref={videoRef} autoPlay playsInline className="w-full rounded-lg bg-black" />
                <canvas ref={canvasRef} className="hidden" />
                <div className="flex gap-3">
                  <Button onClick={captureAndSubmit} loading={processing} className="flex-1">
                    {isCheckedIn ? 'Check Out' : 'Check In'}
                  </Button>
                  <Button variant="secondary" onClick={() => setCameraOn(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <Button onClick={() => setCameraOn(true)} className="w-full">
                {isCheckedIn ? 'Open Camera to Check Out' : 'Open Camera to Check In'}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `CheckInTimer.tsx`**

```typescript
import { useState, useEffect } from 'react';

export default function CheckInTimer({ checkInTime }: { checkInTime: string }) {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = Math.floor((Date.now() - new Date(checkInTime).getTime()) / 1000);
      const h = Math.floor(diff / 3600).toString().padStart(2, '0');
      const m = Math.floor((diff % 3600) / 60).toString().padStart(2, '0');
      const s = (diff % 60).toString().padStart(2, '0');
      setElapsed(`${h}:${m}:${s}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [checkInTime]);

  return (
    <div className="text-3xl font-mono font-bold text-[#1E3A5F]">{elapsed}</div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/attendance
git commit -m "feat: add attendance feature with face scan, GPS geo-fence support, and live check-in timer"
```

---

## Task 7: Leave, Payroll, and Remaining Admin Features

For each remaining feature, follow the same pattern:
1. Create `featureApi.ts` with RTK Query endpoints
2. Create page component with Table + loading/empty states
3. Forms use React Hook Form + Zod
4. Commit per feature

- [ ] **Step 1: Leave feature — admin + employee pages**

Create `leaveApi.ts` with: getLeaveRequests, getLeaveTypes, getLeaveBalances, getHolidays, createLeaveRequest, approveLeave, rejectLeave mutations.

`LeaveAdminPage.tsx`: Tabs for Requests / Leave Types / Holidays / Workweek. Requests tab shows pending requests table with Approve/Reject buttons (reject opens modal for rejection note). RTK Query `invalidatesTags: ['Leave']` after each action.

`LeavePortalPage.tsx`: Balance cards (EL/CL/SL remaining as progress bars), apply leave form, request history table.

Commit: `feat: add leave feature (admin approval + employee portal)`

- [ ] **Step 2: Payroll feature**

Create `payrollApi.ts` with: getPolicies, createPolicy, updatePolicy, getSalaries, setSalary, generatePayroll, generateAllPayroll, getPayroll.

`PayrollPoliciesPage.tsx`: List policies, click to expand rules, button to add new policy with rules form.

`PayrollGeneratePage.tsx`: Month picker, "Generate All" button, table showing each employee with status (DRAFT/APPROVED/PAID).

`SalariesPage.tsx`: Table of employees with assigned basic salary and policy.

`PayslipPage.tsx` (employee): Month picker, shows payslip card with earnings/deductions breakdown, Download PDF button.

Commit: `feat: add payroll feature (policies, salary setup, generation, employee payslip)`

- [ ] **Step 3: Recruitment feature**

`JobPostingsPage.tsx`: Table of postings with status badges, create posting form in modal, link to applications page.

`ApplicationsPage.tsx`: Kanban-style columns (APPLIED, SCREENING, INTERVIEW, OFFERED, REJECTED), each column is a vertical list. Move button → dropdown to change status.

Commit: `feat: add recruitment feature (job postings + applications pipeline)`

- [ ] **Step 4: Performance, Compliance, Announcements**

`CyclesPage.tsx`: Table of review cycles, create cycle form, status badge (ACTIVE/COMPLETED), link to reviews.

`ReviewPage.tsx`: Table of reviews for cycle, click to open review form (manager fills goals table + rating, employee acknowledges).

`CompliancePage.tsx`: Table of reports with type, period, status. "Request Report" modal with type/period form. Download button when status=GENERATED.

`AnnouncementsPage.tsx`: List active announcements with priority badges. HR sees create button (form with title, body, priority, optional department, optional expiry).

Commit: `feat: add performance, compliance, and announcements pages`

- [ ] **Step 5: Dashboard with summary cards and charts**

`dashboardApi.ts`: Aggregate queries or use existing endpoints.

`DashboardPage.tsx`:
- Summary cards: Total Active Employees, Present Today (count from attendance), Pending Leave Requests, Payroll Status this month
- AttendancePieChart: Present/Absent/On Leave for today using Recharts PieChart
- ExpenseBarChart: Monthly expense totals using Recharts BarChart

Commit: `feat: add dashboard with summary cards and charts`

---

## Task 8: Docker + Nginx for Production

**Files:**
- Create: `apps/web/Dockerfile`
- Create: `apps/web/nginx.conf`

- [ ] **Step 1: Create `apps/web/nginx.conf`**

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location /api/ {
        proxy_pass http://core-api:3000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

- [ ] **Step 2: Create `apps/web/Dockerfile`**

```dockerfile
FROM node:20-alpine AS builder
RUN npm install -g pnpm
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM nginx:alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

- [ ] **Step 3: Build and verify**

```bash
cd apps/web
pnpm build
```

Expected: `dist/` created, no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/Dockerfile apps/web/nginx.conf
git commit -m "chore: add Dockerfile and nginx config for web frontend production build"
```

---

## Self-Review Checklist

### Spec Coverage
| Requirement | Covered |
|---|---|
| React 19 + Vite + TypeScript | Task 1 |
| RTK Query (replaces manual axios + Redux actions) | Task 1 (api.ts) |
| Feature-folder structure | All tasks |
| Dynamic departments (not hardcoded) | Task 5 (department dropdown from API) |
| Role-based sidebar from JWT role + feature flags | Task 3 |
| Login with JWT + refresh | Task 2 |
| Face scan attendance (with GPS for GEO_FENCE) | Task 6 |
| Live check-in timer | Task 6 (CheckInTimer.tsx) |
| Employee leave portal + admin leave management | Task 7 Step 1 |
| Payroll policies + generation + payslip | Task 7 Step 2 |
| Recruitment pipeline UI | Task 7 Step 3 |
| Performance reviews | Task 7 Step 4 |
| Compliance report request + download | Task 7 Step 4 |
| Announcements with priority | Task 7 Step 4 |
| Dashboard with charts | Task 7 Step 5 |
| Production Docker + nginx | Task 8 |

### Type Consistency
- `Employee.attendanceMode` typed as `'IP_WHITELIST' | 'GEO_FENCE' | 'KIOSK'` — used in FaceScanPage to decide GPS collection
- All RTK Query `transformResponse` unwrap `res.data` consistently (matches Core API `TransformInterceptor` format)
- `useFeatureFlag(feature)` checks `org.featureFlags[feature] !== false` — matches backend behavior (undefined = enabled, false = disabled)
