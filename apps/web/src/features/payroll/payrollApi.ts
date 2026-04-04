import { api } from '@/app/api';

export const payrollApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getPolicies: builder.query<any[], void>({
      query: () => '/payroll/policies',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    createPolicy: builder.mutation<any, any>({
      query: (body) => ({ url: '/payroll/policies', method: 'POST', body }),
      invalidatesTags: ['Payroll'],
    }),
    getSalaries: builder.query<any[], void>({
      query: () => '/payroll/salaries',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    setSalary: builder.mutation<any, { employeeId: string; data: any }>({
      query: ({ employeeId, data }) => ({ url: `/payroll/salaries/${employeeId}`, method: 'PUT', body: data }),
      invalidatesTags: ['Payroll'],
    }),
    generatePayroll: builder.mutation<any, { employeeId: string; month: number; year: number }>({
      query: ({ employeeId, ...body }) => ({ url: `/payroll/generate/${employeeId}`, method: 'POST', body }),
      invalidatesTags: ['Payroll'],
    }),
    generateAllPayroll: builder.mutation<any, { month: number; year: number }>({
      query: (body) => ({ url: '/payroll/generate/all', method: 'POST', body }),
      invalidatesTags: ['Payroll'],
    }),
    getPayrolls: builder.query<any[], { month: number; year: number }>({
      query: (params) => ({ url: '/payroll/generated', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    getMyPayrolls: builder.query<any[], void>({
      query: () => '/payroll/my',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    approvePayroll: builder.mutation<any, string>({
      query: (id) => ({ url: `/payroll/generated/${id}/approve`, method: 'PATCH' }),
      invalidatesTags: ['Payroll'],
    }),
  }),
});

export const {
  useGetPoliciesQuery,
  useCreatePolicyMutation,
  useGetSalariesQuery,
  useSetSalaryMutation,
  useGeneratePayrollMutation,
  useGenerateAllPayrollMutation,
  useGetPayrollsQuery,
  useGetMyPayrollsQuery,
  useApprovePayrollMutation,
} = payrollApi;
