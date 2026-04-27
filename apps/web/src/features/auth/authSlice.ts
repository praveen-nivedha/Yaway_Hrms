import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
}

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

const stored = localStorage.getItem('auth');
let initial: AuthState = { user: null, accessToken: null, refreshToken: null };
if (stored) {
  const parsed: AuthState = JSON.parse(stored);
  // Drop an expired access token so PrivateRoute redirects to login immediately.
  // Keep the refreshToken so a silent-refresh attempt can be made if wired up.
  if (parsed.accessToken && isTokenExpired(parsed.accessToken)) {
    parsed.accessToken = null;
  }
  initial = parsed;
}

const authSlice = createSlice({
  name: 'auth',
  initialState: initial,
  reducers: {
    setAuth(state, action: PayloadAction<{ user: User; accessToken: string; refreshToken: string }>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      localStorage.setItem('auth', JSON.stringify(state));
    },
    setTokens(state, action: PayloadAction<{ accessToken: string; refreshToken: string }>) {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      localStorage.setItem('auth', JSON.stringify(state));
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      localStorage.removeItem('auth');
    },
  },
});

export const { setAuth, setTokens, logout } = authSlice.actions;
export default authSlice.reducer;
