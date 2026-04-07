import { api } from '@/app/api';

export const notificationsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getInbox: builder.query<{ notifications: any[]; unreadCount: number }, void>({
      query: () => '/notifications/inbox',
      transformResponse: (res: any) => res.data,
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<any, string>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation<any, void>({
      query: () => ({ url: '/notifications/read-all', method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),
  }),
});

export const {
  useGetInboxQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = notificationsApi;
