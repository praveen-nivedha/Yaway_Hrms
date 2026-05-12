import { api } from '@/app/api';

export interface InAppNotification {
  id: string;
  title: string;
  body?: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationLog {
  id: string;
  event: string;
  channel: string;
  status: string;
  error?: string;
  sentAt?: string;
  createdAt: string;
  employeeId?: string;
}

export const notificationsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getInbox: builder.query<{ notifications: InAppNotification[]; unreadCount: number }, void>({
      query: () => '/notifications/inbox',
      transformResponse: (res: any) => ({
        ...res.data,
        notifications: (res.data.notifications ?? []).map((n: any) => ({
          ...n,
          isRead: n.readAt !== null && n.readAt !== undefined,
        })),
      }),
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
    getNotificationLogs: builder.query<NotificationLog[], void>({
      query: () => '/notifications/log',
      transformResponse: (res: any) => res.data,
      providesTags: ['Notifications'],
    }),
  }),
});

export const {
  useGetInboxQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetNotificationLogsQuery,
} = notificationsApi;
