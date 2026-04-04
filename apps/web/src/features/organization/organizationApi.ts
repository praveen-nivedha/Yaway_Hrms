import { api } from '@/app/api';
import type { Organization } from '@/types';

export const organizationApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getOrganization: builder.query<Organization, void>({
      query: () => '/organization',
      transformResponse: (res: any) => res.data,
      providesTags: ['Organization'],
    }),
    updateOrganization: builder.mutation<Organization, Partial<Organization>>({
      query: (body) => ({ url: '/organization', method: 'PATCH', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Organization'],
    }),
  }),
});

export const { useGetOrganizationQuery, useUpdateOrganizationMutation } = organizationApi;
