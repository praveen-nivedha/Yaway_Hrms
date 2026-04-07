import { api } from '@/app/api';

export const leaveApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getLeaveRequests: builder.query<any[], { status?: string }>({
      query: (params) => ({ url: '/leave/requests', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    getLeaveTypes: builder.query<any[], void>({
      query: () => '/leave/types',
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    getLeaveBalances: builder.query<any[], { employeeId?: string }>({
      query: (params) => ({ url: '/leave/balances', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    getHolidays: builder.query<any[], void>({
      query: () => '/leave/holidays',
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    createLeaveRequest: builder.mutation<any, any>({
      query: (body) => ({ url: '/leave/request', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Leave'],
    }),
    approveLeave: builder.mutation<any, string>({
      query: (id) => ({ url: `/leave/requests/${id}/approve`, method: 'PATCH' }),
      invalidatesTags: ['Leave'],
    }),
    rejectLeave: builder.mutation<any, { id: string; rejectionNote: string }>({
      query: ({ id, rejectionNote }) => ({ url: `/leave/requests/${id}/reject`, method: 'PATCH', body: { rejectionNote } }),
      invalidatesTags: ['Leave'],
    }),
    encashLeave: builder.mutation<any, { leaveTypeId: string; days: number }>({
      query: (body) => ({ url: '/leave/encashment', method: 'POST', body }),
      invalidatesTags: ['Leave'],
    }),
  }),
});

export const {
  useGetLeaveRequestsQuery,
  useGetLeaveTypesQuery,
  useGetLeaveBalancesQuery,
  useGetHolidaysQuery,
  useCreateLeaveRequestMutation,
  useApproveLeaveMutation,
  useRejectLeaveMutation,
  useEncashLeaveMutation,
} = leaveApi;
