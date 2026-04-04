import { api } from '@/app/api';

export const worklogApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getWorklogs: builder.query<any[], { date?: string }>({
      query: (params) => ({ url: '/worklog', params }),
      transformResponse: (res: any) => res.data,
    }),
    createWorklog: builder.mutation<any, any>({
      query: (body) => ({ url: '/worklog', method: 'POST', body }),
    }),
    startWorklog: builder.mutation<any, string>({
      query: (id) => ({ url: `/worklog/${id}/start`, method: 'PATCH' }),
    }),
    completeWorklog: builder.mutation<any, string>({
      query: (id) => ({ url: `/worklog/${id}/complete`, method: 'PATCH' }),
    }),
  }),
});

export const {
  useGetWorklogsQuery,
  useCreateWorklogMutation,
  useStartWorklogMutation,
  useCompleteWorklogMutation,
} = worklogApi;
