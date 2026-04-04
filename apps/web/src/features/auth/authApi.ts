import { api } from '@/app/api';

export const authApi = api.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<
      { user: any; accessToken: string; refreshToken: string },
      { email: string; password: string }
    >({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      transformResponse: (res: any) => res.data,
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    me: builder.query<any, void>({
      query: () => '/auth/me',
      transformResponse: (res: any) => res.data,
    }),
  }),
});

export const { useLoginMutation, useLogoutMutation, useMeQuery } = authApi;
