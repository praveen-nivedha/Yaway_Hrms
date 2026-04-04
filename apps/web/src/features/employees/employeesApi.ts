import { api } from '@/app/api';
import type { Employee } from '@/types';

export const employeesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getEmployees: builder.query<Employee[], { departmentId?: string; status?: string }>({
      query: (params) => ({ url: '/employees', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Employee'],
    }),
    getEmployee: builder.query<Employee, string>({
      query: (id) => `/employees/${id}`,
      transformResponse: (res: any) => res.data,
      providesTags: (_result, _error, id) => [{ type: 'Employee', id }],
    }),
    createEmployee: builder.mutation<Employee, any>({
      query: (body) => ({ url: '/employees', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    updateEmployee: builder.mutation<Employee, { id: string; data: any }>({
      query: ({ id, data }) => ({ url: `/employees/${id}`, method: 'PATCH', body: data }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
  }),
});

export const { useGetEmployeesQuery, useGetEmployeeQuery, useCreateEmployeeMutation, useUpdateEmployeeMutation } = employeesApi;
