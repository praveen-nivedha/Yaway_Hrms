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
    getReviews: builder.query<any[], string>({
      query: (cycleId) => ({ url: '/performance/reviews', params: { cycleId } }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Performance'],
    }),
    submitReview: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/performance/reviews/${id}/goals`, method: 'PATCH', body: data }),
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
  useGetReviewsQuery,
  useSubmitReviewMutation,
  useAcknowledgeReviewMutation,
} = performanceApi;
