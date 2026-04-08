import { api } from '@/app/api';

export const auditApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAuditLogs: builder.query<{ logs: any[]; total: number }, { page?: number; limit?: number; entity?: string; userId?: string; from?: string; to?: string }>({
      query: (params) => ({ url: '/audit-logs', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['AuditLog'],
    }),
  }),
});

export const { useGetAuditLogsQuery } = auditApi;
