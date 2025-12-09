import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useState, useEffect } from "react";

// ============================================================================
// Session Store (persisted)
// ============================================================================

// State interface
export type SessionState = {
  token: string | null;
  username: string | null;
  serverUrl: string | null;
  userId: string | null;
};

// Actions interface
export type SessionActions = {
  setToken: (token: string | null) => void;
  setUsername: (username: string | null) => void;
  setServerUrl: (serverUrl: string | null) => void;
  setUserId: (userId: string | null) => void;
  setSession: (session: Partial<SessionState>) => void;
  reset: () => void;
};

// Combined store type
export type SessionStore = SessionState & SessionActions;

// Initial state
export const defaultSessionState: SessionState = {
  token: null,
  username: null,
  serverUrl: null,
  userId: null,
};

// Store creation with persistence to localStorage
// TODO: Use secure storage for native (Keychain/Keystore)
export const useSession = create<SessionStore>()(
  persist(
    (set) => ({
      ...defaultSessionState,
      setToken: (token) => set({ token }),
      setUsername: (username) => set({ username }),
      setServerUrl: (serverUrl) => set({ serverUrl }),
      setUserId: (userId) => set({ userId }),
      setSession: (session) => set(session),
      reset: () => set(defaultSessionState),
    }),
    {
      name: "absolve-session",
    },
  ),
);

// Hook to track when Zustand has rehydrated from localStorage
export const useHasHydrated = () => {
  const [hydrated, setHydrated] = useState(useSession.persist.hasHydrated());

  useEffect(() => {
    const unsub = useSession.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);

  return hydrated;
};

// ============================================================================
// Auth Modal Store (not persisted)
// ============================================================================

export type AuthModalState = {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  mode: "login" | "reauth";
};

export type AuthModalActions = {
  openLogin: () => void;
  openReauth: () => void;
  close: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
};

export type AuthModalStore = AuthModalState & AuthModalActions;

export const useAuthModal = create<AuthModalStore>((set) => ({
  isOpen: false,
  isLoading: false,
  error: null,
  mode: "login",
  openLogin: () => set({ isOpen: true, mode: "login", error: null }),
  openReauth: () => set({ isOpen: true, mode: "reauth", error: null }),
  close: () => set({ isOpen: false, isLoading: false, error: null }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error, isLoading: false }),
}));

// ============================================================================
// Selector Hooks
// ============================================================================

export const useToken = () => useSession((state) => state.token);
export const useUsername = () => useSession((state) => state.username);
export const useIsAuthenticated = () => useSession((state) => !!state.token);

// ============================================================================
// Auth Utilities
// ============================================================================

/** Check if authenticated */
export const checkAuth = (): boolean => {
  return !!useSession.getState().token;
};

/** Get the auth token */
export const getToken = (): string | null => {
  return useSession.getState().token;
};

/** Set auth session */
export const setAuthSession = (token: string, username?: string, userId?: string) => {
  useSession.getState().setSession({
    token,
    username: username || null,
    userId: userId || null,
  });
};

/** Clear all auth data */
export const clearAuth = () => {
  useSession.getState().reset();
};

// Auth status object for easy access
export const authStatus = {
  isAuthenticated: checkAuth,
  getToken,
  clearAuth,
  getUser: () => useSession.getState().username,
  getUserId: () => useSession.getState().userId,
  getServerUrl: () => useSession.getState().serverUrl,
};
