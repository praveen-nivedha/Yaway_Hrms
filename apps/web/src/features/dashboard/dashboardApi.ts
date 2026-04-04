import { api } from '@/app/api';

export const dashboardApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getDashboardStats: builder.query<any, void>({
      query: () => '/attendance/today/summary',
      transformResponse: (res: any) => res.data,
    }),
  }),
});

export const { useGetDashboardStatsQuery } = dashboardApi;
