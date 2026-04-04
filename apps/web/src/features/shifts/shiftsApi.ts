import { api } from '@/app/api';

export const shiftsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getShiftTypes: builder.query<any[], void>({
      query: () => '/shifts/types',
      transformResponse: (res: any) => res.data,
    }),
    createShiftType: builder.mutation<any, any>({
      query: (body) => ({ url: '/shifts/types', method: 'POST', body }),
    }),
    getAssignments: builder.query<any[], void>({
      query: () => '/shifts/assignments',
      transformResponse: (res: any) => res.data,
    }),
    createAssignment: builder.mutation<any, any>({
      query: (body) => ({ url: '/shifts/assignments', method: 'POST', body }),
    }),
  }),
});

export const {
  useGetShiftTypesQuery,
  useCreateShiftTypeMutation,
  useGetAssignmentsQuery,
  useCreateAssignmentMutation,
} = shiftsApi;
