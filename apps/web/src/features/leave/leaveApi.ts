import { api } from '@/app/api';

export const leaveApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getLeaveRequests: builder.query<any[], { status?: string; employeeId?: string }>({
      query: (params) => ({ url: '/leave/requests', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    getLeaveTypes: builder.query<any[], void>({
      query: () => '/leave/types',
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    createLeaveType: builder.mutation<any, any>({
      query: (body) => ({ url: '/leave/types', method: 'POST', body }),
      invalidatesTags: ['Leave'],
    }),
    updateLeaveType: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/leave/types/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: ['Leave'],
    }),
    deleteLeaveType: builder.mutation<void, string>({
      query: (id) => ({ url: `/leave/types/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Leave'],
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
    createHoliday: builder.mutation<any, any>({
      query: (body) => ({ url: '/leave/holidays', method: 'POST', body }),
      invalidatesTags: ['Leave'],
    }),
    deleteHoliday: builder.mutation<void, string>({
      query: (id) => ({ url: `/leave/holidays/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Leave'],
    }),
    getWorkweek: builder.query<any, void>({
      query: () => '/leave/workweek',
      transformResponse: (res: any) => res.data,
      providesTags: ['Leave'],
    }),
    setWorkweek: builder.mutation<any, any>({
      query: (body) => ({ url: '/leave/workweek', method: 'PUT', body }),
      invalidatesTags: ['Leave'],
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
    carryForward: builder.mutation<any, { year: number }>({
      query: (body) => ({ url: '/leave/carry-forward', method: 'POST', body }),
      invalidatesTags: ['Leave'],
    }),
  }),
});

export const {
  useGetLeaveRequestsQuery,
  useGetLeaveTypesQuery,
  useCreateLeaveTypeMutation,
  useUpdateLeaveTypeMutation,
  useDeleteLeaveTypeMutation,
  useGetLeaveBalancesQuery,
  useGetHolidaysQuery,
  useCreateHolidayMutation,
  useDeleteHolidayMutation,
  useGetWorkweekQuery,
  useSetWorkweekMutation,
  useCreateLeaveRequestMutation,
  useApproveLeaveMutation,
  useRejectLeaveMutation,
  useEncashLeaveMutation,
  useCarryForwardMutation,
} = leaveApi;
