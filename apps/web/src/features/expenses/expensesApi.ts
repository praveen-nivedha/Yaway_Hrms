import { api } from '@/app/api';

export const expensesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getExpenses: builder.query<any[], { status?: string }>({
      query: (params) => ({ url: '/expenses', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Expense'],
    }),
    createExpense: builder.mutation<any, any>({
      query: (body) => ({ url: '/expenses', method: 'POST', body }),
      invalidatesTags: ['Expense'],
    }),
    deleteExpense: builder.mutation<void, string>({
      query: (id) => ({ url: `/expenses/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Expense'],
    }),
    approveExpense: builder.mutation<any, string>({
      query: (id) => ({ url: `/expenses/${id}/approve`, method: 'PATCH' }),
      invalidatesTags: ['Expense'],
    }),
    rejectExpense: builder.mutation<any, string>({
      query: (id) => ({ url: `/expenses/${id}/reject`, method: 'PATCH' }),
      invalidatesTags: ['Expense'],
    }),
    reimburseExpense: builder.mutation<any, string>({
      query: (id) => ({ url: `/expenses/${id}/reimburse`, method: 'PATCH' }),
      invalidatesTags: ['Expense'],
    }),
  }),
});

export const {
  useGetExpensesQuery,
  useCreateExpenseMutation,
  useDeleteExpenseMutation,
  useApproveExpenseMutation,
  useRejectExpenseMutation,
  useReimburseExpenseMutation,
} = expensesApi;
