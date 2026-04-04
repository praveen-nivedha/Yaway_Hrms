import { api } from '@/app/api';

export const complianceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getReports: builder.query<any[], void>({
      query: () => '/compliance/reports',
      transformResponse: (res: any) => res.data,
      providesTags: ['Compliance'],
    }),
    requestReport: builder.mutation<any, any>({
      query: (body) => ({ url: '/compliance/reports', method: 'POST', body }),
      invalidatesTags: ['Compliance'],
    }),
  }),
});

export const { useGetReportsQuery, useRequestReportMutation } = complianceApi;
