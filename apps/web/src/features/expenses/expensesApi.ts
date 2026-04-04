import { api } from '@/app/api';

export const expensesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getExpenses: builder.query<any[], { status?: string }>({
      query: (params) => ({ url: '/expenses', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Payroll'],
    }),
    createExpense: builder.mutation<any, any>({
      query: (body) => ({ url: '/expenses', method: 'POST', body }),
      invalidatesTags: ['Payroll'],
    }),
    approveExpense: builder.mutation<any, string>({
      query: (id) => ({ url: `/expenses/${id}/approve`, method: 'PATCH' }),
      invalidatesTags: ['Payroll'],
    }),
    rejectExpense: builder.mutation<any, string>({
      query: (id) => ({ url: `/expenses/${id}/reject`, method: 'PATCH' }),
      invalidatesTags: ['Payroll'],
    }),
  }),
});

export const {
  useGetExpensesQuery,
  useCreateExpenseMutation,
  useApproveExpenseMutation,
  useRejectExpenseMutation,
} = expensesApi;
