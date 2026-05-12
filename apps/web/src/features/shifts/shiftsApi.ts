import { api } from '@/app/api';

export const shiftsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getShiftTypes: builder.query<any[], void>({
      query: () => '/shifts/types',
      transformResponse: (res: any) => res.data,
      providesTags: ['Shift'],
    }),
    createShiftType: builder.mutation<any, any>({
      query: (body) => ({ url: '/shifts/types', method: 'POST', body }),
      invalidatesTags: ['Shift'],
    }),
    updateShiftType: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/shifts/types/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: ['Shift'],
    }),
    deleteShiftType: builder.mutation<void, string>({
      query: (id) => ({ url: `/shifts/types/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Shift'],
    }),
    getAssignments: builder.query<any[], void>({
      query: () => '/shifts/assignments',
      transformResponse: (res: any) => res.data,
      providesTags: ['Shift'],
    }),
    createAssignment: builder.mutation<any, any>({
      query: (body) => ({ url: '/shifts/assignments', method: 'POST', body }),
      invalidatesTags: ['Shift'],
    }),
    deleteAssignment: builder.mutation<void, string>({
      query: (id) => ({ url: `/shifts/assignments/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Shift'],
    }),
    getEmployeeShift: builder.query<any, { employeeId: string; date: string }>({
      query: ({ employeeId, date }) => `/shifts/employee/${employeeId}?date=${date}`,
      transformResponse: (res: any) => res.data ?? res,
    }),
  }),
});

export const {
  useGetShiftTypesQuery,
  useCreateShiftTypeMutation,
  useUpdateShiftTypeMutation,
  useDeleteShiftTypeMutation,
  useGetAssignmentsQuery,
  useCreateAssignmentMutation,
  useDeleteAssignmentMutation,
  useGetEmployeeShiftQuery,
} = shiftsApi;
