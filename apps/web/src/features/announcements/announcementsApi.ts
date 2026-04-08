import { api } from '@/app/api';

export const announcementsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAnnouncements: builder.query<any[], void>({
      query: () => '/announcements',
      transformResponse: (res: any) => res.data,
      providesTags: ['Announcement'],
    }),
    createAnnouncement: builder.mutation<any, any>({
      query: (body) => ({ url: '/announcements', method: 'POST', body }),
      invalidatesTags: ['Announcement'],
    }),
    expireAnnouncement: builder.mutation<any, string>({
      query: (id) => ({ url: `/announcements/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Announcement'],
    }),
    markAnnouncementRead: builder.mutation<any, string>({
      query: (id) => ({ url: `/announcements/${id}/read`, method: 'POST' }),
      invalidatesTags: ['Announcement'],
    }),
    getAnnouncementReadCount: builder.query<{ readCount: number }, string>({
      query: (id) => `/announcements/${id}/read-count`,
      transformResponse: (res: any) => res.data,
      providesTags: ['Announcement'],
    }),
  }),
});

export const {
  useGetAnnouncementsQuery,
  useCreateAnnouncementMutation,
  useExpireAnnouncementMutation,
  useMarkAnnouncementReadMutation,
  useGetAnnouncementReadCountQuery,
} = announcementsApi;
