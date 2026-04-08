import { api } from '@/app/api';
import type { Employee, EmployeeSeparation, User } from '@/types';

export interface EmployeeOffboardingContext {
  employee: Employee;
  directReports: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    status: Employee['status'];
    department?: { name: string } | null;
  }>;
  eligibleManagers: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
  }>;
  latestSeparation?: EmployeeSeparation | null;
  settlementPreview: {
    salary: {
      basicSalaryPaise: number;
      grossSalaryPaise: number;
    } | null;
    finalPayrollMonth: number;
    finalPayrollYear: number;
    leaveEncashments: Array<{
      leaveTypeId: string;
      leaveTypeName: string;
      remainingDays: number;
      amountPaise: number;
    }>;
    totalLeaveEncashmentPaise: number;
    pendingAdvanceRecoveryPaise: number;
    projectedSettlementPaise: number;
  };
}

export const employeesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getEmployees: builder.query<Employee[], { departmentId?: string; status?: string }>({
      query: (params) => ({ url: '/employees', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Employee'],
    }),
    getEmployee: builder.query<Employee, string>({
      query: (id) => `/employees/${id}`,
      transformResponse: (res: any) => res.data,
      providesTags: (_result, _error, id) => [{ type: 'Employee', id }],
    }),
    getEmployeeOffboarding: builder.query<EmployeeOffboardingContext, string>({
      query: (id) => `/employees/${id}/offboarding`,
      transformResponse: (res: any) => res.data,
      providesTags: (_result, _error, id) => [{ type: 'Employee', id }],
    }),
    getEmployeeSeparations: builder.query<
      EmployeeSeparation[],
      { type?: EmployeeSeparation['type']; settlementStatus?: EmployeeSeparation['settlementStatus'] }
    >({
      query: (params) => ({ url: '/employees/offboarding/records', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Employee'],
    }),
    createEmployee: builder.mutation<Employee, any>({
      query: (body) => ({ url: '/employees', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    onboardEmployee: builder.mutation<Employee, any>({
      query: (body) => ({ url: '/employees/onboard', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    updateEmployee: builder.mutation<Employee, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/employees/${id}`, method: 'PATCH', body: data }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    updateEmployeeStatus: builder.mutation<
      Employee,
      { id: string; status: Employee['status']; reason?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/employees/${id}/status`, method: 'PATCH', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    offboardEmployee: builder.mutation<
      { employee: Employee; separation: EmployeeSeparation },
      {
        id: string;
        type: 'RESIGNED' | 'TERMINATED';
        effectiveDate: string;
        lastWorkingDate?: string;
        reason: string;
        clearanceNotes?: string;
        settlementStatus?: EmployeeSeparation['settlementStatus'];
        settlementNotes?: string;
        accessRevoked?: boolean;
        assetsReturned?: boolean;
        knowledgeTransferNotes?: string;
        reassignReportsToEmployeeId?: string;
      }
    >({
      query: ({ id, ...body }) => ({ url: `/employees/${id}/offboarding`, method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    reinstateEmployee: builder.mutation<
      Employee,
      { id: string; reason: string; effectiveDate?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/employees/${id}/reinstate`, method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    setEmployeeRole: builder.mutation<User, { id: string; role: User['role'] }>({
      query: ({ id, role }) => ({ url: `/employees/${id}/role`, method: 'PATCH', body: { role } }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    getOrgTree: builder.query<any[], void>({
      query: () => '/employees/tree',
      transformResponse: (res: any) => res.data,
      providesTags: ['Employee'],
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useGetEmployeeQuery,
  useGetEmployeeOffboardingQuery,
  useGetEmployeeSeparationsQuery,
  useCreateEmployeeMutation,
  useOnboardEmployeeMutation,
  useUpdateEmployeeMutation,
  useUpdateEmployeeStatusMutation,
  useOffboardEmployeeMutation,
  useReinstateEmployeeMutation,
  useSetEmployeeRoleMutation,
  useGetOrgTreeQuery,
} = employeesApi;
