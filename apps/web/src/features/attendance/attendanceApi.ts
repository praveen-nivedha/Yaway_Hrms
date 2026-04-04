import { api } from '@/app/api';
import type { AttendanceDay } from '@/types';

export const attendanceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    checkIn: builder.mutation<any, { latitude?: number; longitude?: number; ipAddress?: string }>({
      query: (body) => ({ url: '/attendance/check-in', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Attendance'],
    }),
    checkOut: builder.mutation<any, void>({
      query: () => ({ url: '/attendance/check-out', method: 'POST' }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Attendance'],
    }),
    getMyAttendance: builder.query<AttendanceDay[], { month: string }>({
      query: (params) => ({ url: '/attendance/my', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getTodayStatus: builder.query<any, void>({
      query: () => '/attendance/today',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getMonthlyAttendance: builder.query<any[], { month: string; employeeId?: string }>({
      query: (params) => ({ url: '/attendance/monthly', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getTodaySummary: builder.query<any, void>({
      query: () => '/attendance/today/summary',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
  }),
});

export const {
  useCheckInMutation,
  useCheckOutMutation,
  useGetMyAttendanceQuery,
  useGetTodayStatusQuery,
  useGetMonthlyAttendanceQuery,
  useGetTodaySummaryQuery,
} = attendanceApi;
