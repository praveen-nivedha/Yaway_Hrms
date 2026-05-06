import { api } from '@/app/api';

export const worklogApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getWorklogs: builder.query<any[], { date?: string; employeeId?: string }>({
      query: (params) => ({ url: '/worklog', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Worklog'],
    }),
    createWorklog: builder.mutation<any, any>({
      query: (body) => ({ url: '/worklog', method: 'POST', body }),
      invalidatesTags: ['Worklog'],
    }),
    startWorklog: builder.mutation<any, string>({
      query: (id) => ({ url: `/worklog/${id}/start`, method: 'PATCH' }),
      invalidatesTags: ['Worklog'],
    }),
    completeWorklog: builder.mutation<any, string>({
      query: (id) => ({ url: `/worklog/${id}/complete`, method: 'PATCH' }),
      invalidatesTags: ['Worklog'],
    }),
    updateWorklog: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/worklog/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: ['Worklog'],
    }),
    deleteWorklog: builder.mutation<void, string>({
      query: (id) => ({ url: `/worklog/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Worklog'],
    }),
  }),
});

export const {
  useGetWorklogsQuery,
  useCreateWorklogMutation,
  useUpdateWorklogMutation,
  useStartWorklogMutation,
  useCompleteWorklogMutation,
  useDeleteWorklogMutation,
} = worklogApi;
