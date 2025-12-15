import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useState, useEffect } from "react";

// ============================================================================
// Session Store (persisted)
// ============================================================================

// State interface
export type SessionState = {
  token: string | null;
  refreshToken: string | null;
  username: string | null;
  serverUrl: string | null;
  userId: string | null;
};

// Actions interface
export type SessionActions = {
  setToken: (token: string | null) => void;
  setRefreshToken: (refreshToken: string | null) => void;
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
  refreshToken: null,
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
      setRefreshToken: (refreshToken) => set({ refreshToken }),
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

/** Read persisted session from localStorage (without waiting for hydration) */
const getPersistedSession = (): SessionState | null => {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("absolve-session");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed?.state ?? null;
  } catch {
    return null;
  }
};

/** Get persisted username (store first, fallback to localStorage) */
export const getUsername = (): string | null => {
  const fromStore = useSession.getState().username;
  if (fromStore) return fromStore;
  return getPersistedSession()?.username ?? null;
};

/** Get persisted serverUrl (store first, fallback to localStorage) */
export const getServerUrl = (): string | null => {
  const fromStore = useSession.getState().serverUrl;
  if (fromStore) return fromStore;
  return getPersistedSession()?.serverUrl ?? null;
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
  getUser: getUsername,
  getUserId: () => useSession.getState().userId,
  getServerUrl,
};
