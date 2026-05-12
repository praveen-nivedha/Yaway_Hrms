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
    updatePolicy: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/payroll/policies/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: ['Payroll'],
    }),
    deletePolicy: builder.mutation<void, string>({
      query: (id) => ({ url: `/payroll/policies/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Payroll'],
    }),
    getSalaries: builder.query<any[], void>({
      query: () => '/payroll/salaries',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    setSalary: builder.mutation<any, { employeeId: string; data: any }>({
      query: ({ employeeId, data }) => ({ url: `/payroll/salary/${employeeId}`, method: 'POST', body: data }),
      invalidatesTags: ['Payroll'],
    }),
    generatePayroll: builder.mutation<any, { employeeId: string; month: string }>({
      query: ({ employeeId, month }) => ({ url: '/payroll/generate', method: 'POST', params: { employeeId, month } }),
      invalidatesTags: ['Payroll'],
    }),
    generateAllPayroll: builder.mutation<{ generated: number; total: number; errors: { employeeId: string; error: string }[] }, { month: string }>({
      query: ({ month }) => ({ url: '/payroll/generate/all', method: 'POST', params: { month } }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Payroll'],
    }),
    getPayrolls: builder.query<any[], { month?: string }>({
      query: (params) => ({ url: '/payroll/generated', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    getMyPayrolls: builder.query<any[], void>({
      query: () => '/payroll/my',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    getPayslipUrl: builder.query<{ url: string }, string>({
      query: (id) => `/payroll/payslip/${id}/url`,
      transformResponse: (res: any) => res.data,
      keepUnusedDataFor: 0,
    }),
    approvePayroll: builder.mutation<any, string>({
      query: (id) => ({ url: `/payroll/${id}/approve`, method: 'PATCH' }),
      invalidatesTags: ['Payroll'],
    }),
    requestAdvance: builder.mutation<any, { amount: number; reason?: string; totalMonths?: number; deductFromMonth?: number; deductFromYear?: number }>({
      query: (body) => ({ url: '/payroll/advance', method: 'POST', body }),
      invalidatesTags: ['Payroll'],
    }),
    getMyAdvances: builder.query<any[], void>({
      query: () => '/payroll/advances/my',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    getAllAdvances: builder.query<any[], void>({
      query: () => '/payroll/advances',
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    approveAdvance: builder.mutation<any, string>({
      query: (id) => ({ url: `/payroll/advances/${id}/approve`, method: 'PATCH' }),
      invalidatesTags: ['Payroll'],
    }),
    rejectAdvance: builder.mutation<any, string>({
      query: (id) => ({ url: `/payroll/advances/${id}/reject`, method: 'PATCH' }),
      invalidatesTags: ['Payroll'],
    }),
  }),
});

export const {
  useGetPoliciesQuery,
  useCreatePolicyMutation,
  useUpdatePolicyMutation,
  useDeletePolicyMutation,
  useGetSalariesQuery,
  useSetSalaryMutation,
  useGeneratePayrollMutation,
  useGenerateAllPayrollMutation,
  useGetPayrollsQuery,
  useGetMyPayrollsQuery,
  useGetPayslipUrlQuery,
  useApprovePayrollMutation,
  useRequestAdvanceMutation,
  useGetMyAdvancesQuery,
  useGetAllAdvancesQuery,
  useApproveAdvanceMutation,
  useRejectAdvanceMutation,
} = payrollApi;
