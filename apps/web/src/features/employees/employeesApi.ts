import { api } from '@/app/api';
import type { Employee, User } from '@/types';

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
    setEmployeeRole: builder.mutation<User, { id: string; role: User['role'] }>({
      query: ({ id, role }) => ({ url: `/employees/${id}/role`, method: 'PATCH', body: { role } }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Employee'],
    }),
    getOrgTree: builder.query<any[], void>({
      query: () => '/employees/tree',
      transformResponse: (res: any) => res.data,
      providesTags: ['Employee'],
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useGetEmployeeQuery,
  useCreateEmployeeMutation,
  useUpdateEmployeeMutation,
  useSetEmployeeRoleMutation,
  useGetOrgTreeQuery,
} = employeesApi;
