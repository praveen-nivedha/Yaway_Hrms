import { api } from '@/app/api';

export const performanceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getCycles: builder.query<any[], void>({
      query: () => '/performance/cycles',
      transformResponse: (res: any) => res.data,
      providesTags: ['Performance'],
    }),
    createCycle: builder.mutation<any, any>({
      query: (body) => ({ url: '/performance/cycles', method: 'POST', body }),
      invalidatesTags: ['Performance'],
    }),
    completeCycle: builder.mutation<any, string>({
      query: (id) => ({ url: `/performance/cycles/${id}/complete`, method: 'PATCH' }),
      invalidatesTags: ['Performance'],
    }),
    getReviews: builder.query<any[], string>({
      query: (cycleId) => ({ url: '/performance/reviews', params: { cycleId } }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Performance'],
    }),
    submitReview: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/performance/reviews/${id}/goals`, method: 'PATCH', body: data }),
      invalidatesTags: ['Performance'],
    }),
    assignReviewer: builder.mutation<any, { id: string; reviewerId: string }>({
      query: ({ id, reviewerId }) => ({ url: `/performance/reviews/${id}/reviewer`, method: 'PATCH', body: { reviewerId } }),
      invalidatesTags: ['Performance'],
    }),
    acknowledgeReview: builder.mutation<any, string>({
      query: (id) => ({ url: `/performance/reviews/${id}/acknowledge`, method: 'PATCH' }),
      invalidatesTags: ['Performance'],
    }),
  }),
});

export const {
  useGetCyclesQuery,
  useCreateCycleMutation,
  useCompleteCycleMutation,
  useGetReviewsQuery,
  useSubmitReviewMutation,
  useAssignReviewerMutation,
  useAcknowledgeReviewMutation,
} = performanceApi;
