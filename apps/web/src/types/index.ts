export interface User {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'HR_ADMIN' | 'HR_MANAGER' | 'DEPT_HEAD' | 'EMPLOYEE';
  organizationId: string;
  employeeId?: string;
  isActive?: boolean;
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
  headEmployeeId?: string | null;
  headEmployee?: { id: string; firstName: string; lastName: string; employeeCode: string } | null;
}

export interface EmployeeUserSummary {
  id?: string;
  email: string;
  role: User['role'];
  isActive: boolean;
}

export interface EmployeeSeparation {
  id: string;
  type: 'RESIGNED' | 'TERMINATED';
  effectiveDate: string;
  lastWorkingDate?: string | null;
  reason: string;
  clearanceNotes?: string | null;
  settlementStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'WAIVED';
  settlementNotes?: string | null;
  accessRevoked: boolean;
  assetsReturned: boolean;
  knowledgeTransferNotes?: string | null;
  reassignReportsToEmployeeId?: string | null;
  completedAt?: string | null;
  reinstatedAt?: string | null;
  reinstatementReason?: string | null;
  createdAt: string;
  updatedAt: string;
  reassignReportsTo?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
  initiatedByUser?: {
    id: string;
    email: string;
  } | null;
  reinstatedByUser?: {
    id: string;
    email: string;
  } | null;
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
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
  attendanceMode: 'IP_WHITELIST' | 'GEO_FENCE' | 'KIOSK';
  joiningDate: string;
  dateOfBirth?: string | null;
  panNumber?: string;
  aadharNumber?: string;
  pfNumber?: string;
  esiNumber?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankName?: string;
  faceEncoding?: string | null;
  user?: EmployeeUserSummary | null;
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
