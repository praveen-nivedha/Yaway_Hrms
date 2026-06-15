import { api } from '@/app/api';
import type { AttendanceDay } from '@/types';

export const attendanceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    checkIn: builder.mutation<any, { lat?: number; lng?: number; deviceToken?: string }>({
      query: (body) => ({ url: '/attendance/checkin', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Attendance'],
    }),
    checkOut: builder.mutation<any, void>({
      query: () => ({ url: '/attendance/checkout', method: 'POST', body: {} }),
      transformResponse: (res: any) => res.data,
      invalidatesTags: ['Attendance'],
    }),
    getMyAttendance: builder.query<AttendanceDay[], { month: string; employeeId?: string }>({
      query: (params) => ({ url: '/attendance/month', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getTodayStatus: builder.query<any, void>({
      query: () => '/attendance/today',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getMonthlyAttendance: builder.query<any[], { month: string; employeeId?: string }>({
      query: (params) => ({ url: '/attendance/month', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getTodaySummary: builder.query<any, void>({
      query: () => '/attendance/today',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    submitCorrection: builder.mutation<any, { date: string; requestedCheckIn?: string; requestedCheckOut?: string; reason: string }>({
      query: (body) => ({ url: '/attendance/correction', method: 'POST', body }),
      invalidatesTags: ['Attendance'],
    }),
    getMyCorrections: builder.query<any[], void>({
      query: () => '/attendance/corrections/mine',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getCorrections: builder.query<any[], { status?: string }>({
      query: (params) => ({ url: '/attendance/corrections', params }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    reviewCorrection: builder.mutation<any, { id: string; status: 'APPROVED' | 'REJECTED'; reviewNote?: string }>({
      query: ({ id, ...body }) => ({ url: `/attendance/corrections/${id}/review`, method: 'PATCH', body }),
      invalidatesTags: ['Attendance'],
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
  useSubmitCorrectionMutation,
  useGetMyCorrectionsQuery,
  useGetCorrectionsQuery,
  useReviewCorrectionMutation,
} = attendanceApi;
