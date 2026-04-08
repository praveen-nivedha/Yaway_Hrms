import { api } from '@/app/api';
import type { Department } from '@/types';

export const departmentsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getDepartments: builder.query<Department[], void>({
      query: () => '/departments',
      transformResponse: (res: any) => res.data,
      providesTags: ['Department'],
    }),
    createDepartment: builder.mutation<Department, any>({
      query: (body) => ({ url: '/departments', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Department'],
    }),
    updateDepartment: builder.mutation<Department, { id: string; data: Partial<Department> }>({
      query: ({ id, data }) => ({ url: `/departments/${id}`, method: 'PATCH', body: data }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Department', 'Employee'],
    }),
  }),
});

export const { useGetDepartmentsQuery, useCreateDepartmentMutation, useUpdateDepartmentMutation } = departmentsApi;
