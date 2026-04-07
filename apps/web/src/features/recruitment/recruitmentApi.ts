import { api } from '@/app/api';

export const recruitmentApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getPostings: builder.query<any[], void>({
      query: () => '/recruitment/postings',
      transformResponse: (res: any) => res.data,
      providesTags: ['Recruitment'],
    }),
    createPosting: builder.mutation<any, any>({
      query: (body) => ({ url: '/recruitment/postings', method: 'POST', body }),
      invalidatesTags: ['Recruitment'],
    }),
    getApplications: builder.query<any[], string>({
      query: (postingId) => `/recruitment/postings/${postingId}/applications`,
      transformResponse: (res: any) => res.data,
      providesTags: ['Recruitment'],
    }),
    createApplication: builder.mutation<any, { postingId: string; data: any }>({
      query: ({ postingId, data }) => ({ url: `/recruitment/postings/${postingId}/applications`, method: 'POST', body: data }),
      invalidatesTags: ['Recruitment'],
    }),
    updateApplicationStatus: builder.mutation<any, { id: string; status: string }>({
      query: ({ id, status }) => ({ url: `/recruitment/applications/${id}/status`, method: 'PATCH', body: { status } }),
      invalidatesTags: ['Recruitment'],
    }),
    getRounds: builder.query<any[], string>({
      query: (applicationId) => `/recruitment/applications/${applicationId}/rounds`,
      transformResponse: (res: any) => res.data,
      providesTags: ['Recruitment'],
    }),
    addRound: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({
        url: `/recruitment/applications/${id}/rounds`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Recruitment'],
    }),
  }),
});

export const {
  useGetPostingsQuery,
  useCreatePostingMutation,
  useGetApplicationsQuery,
  useCreateApplicationMutation,
  useUpdateApplicationStatusMutation,
  useGetRoundsQuery,
  useAddRoundMutation,
} = recruitmentApi;
