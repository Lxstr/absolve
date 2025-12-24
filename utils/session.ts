import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useState, useEffect } from "react";
import { setSecure, getSecure, removeSecure } from "./secureStorage";
import { Preferences } from "@capacitor/preferences";
import { tryRefreshAccessToken, isTokenExpiredOrExpiringSoon } from "./http";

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
// Tokens are stored in secure storage, non-sensitive data in localStorage
export const useSession = create<SessionStore>()(
  persist(
    (set) => ({
      ...defaultSessionState,
      setToken: async (token) => {
        set({ token });
        if (token) {
          await setSecure("absolve_access_token", token);
          // Log token expiry
          logTokenExpiry("access_token", token);
        } else {
          await removeSecure("absolve_access_token");
        }
      },
      setRefreshToken: async (refreshToken) => {
        set({ refreshToken });
        // Only store refresh token on native (mobile apps need it for x-refresh-token header)
        // On web, refresh token is in HTTP-only cookie, so we don't need to store it
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            if (refreshToken) {
              await setSecure("absolve_refresh_token", refreshToken);
              logTokenExpiry("refresh_token", refreshToken);
            } else {
              await removeSecure("absolve_refresh_token");
            }
          }
          // On web, refresh token is in cookie - no need to store
        } catch {
          // Ignore platform check errors
        }
      },
      setUsername: async (username) => {
        set({ username });
        // Store in Capacitor Preferences on native for better persistence
        // On web, Zustand persist middleware will automatically save to localStorage
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            if (username) {
              await Preferences.set({ key: "absolve_username", value: username });
            } else {
              await Preferences.remove({ key: "absolve_username" });
            }
          }
        } catch (error) {
          console.warn("[session] Failed to store username:", error);
        }
      },
      setServerUrl: async (serverUrl) => {
        set({ serverUrl });
        // Store in Capacitor Preferences on native for better persistence
        // On web, Zustand persist middleware will automatically save to localStorage
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            if (serverUrl) {
              await Preferences.set({ key: "absolve_server_url", value: serverUrl });
            } else {
              await Preferences.remove({ key: "absolve_server_url" });
            }
          }
        } catch (error) {
          console.warn("[session] Failed to store serverUrl:", error);
        }
      },
      setUserId: (userId) => set({ userId }),
      setSession: async (session) => {
        set(session);
        // Store tokens in secure storage
        if (session.token) {
          await setSecure("absolve_access_token", session.token);
          logTokenExpiry("access_token", session.token);
        }
        // Only store refresh token on native (web uses HTTP-only cookie)
        if (session.refreshToken !== undefined) {
          try {
            const { Capacitor } = await import("@capacitor/core");
            if (Capacitor.isNativePlatform()) {
              if (session.refreshToken) {
                await setSecure("absolve_refresh_token", session.refreshToken);
                logTokenExpiry("refresh_token", session.refreshToken);
              } else {
                await removeSecure("absolve_refresh_token");
              }
            }
            // On web, refresh token is in cookie - no need to store
          } catch {
            // Ignore platform check errors
          }
        }
        if (session.token === null) {
          await removeSecure("absolve_access_token");
        }
        // Store username/serverUrl in Preferences on native
        // On web, Zustand persist middleware will automatically save to localStorage
        if (session.username !== undefined) {
          try {
            const { Capacitor } = await import("@capacitor/core");
            if (Capacitor.isNativePlatform()) {
              if (session.username) {
                await Preferences.set({ key: "absolve_username", value: session.username });
              } else {
                await Preferences.remove({ key: "absolve_username" });
              }
            }
          } catch (error) {
            console.warn("[session] Failed to store username:", error);
          }
        }
        if (session.serverUrl !== undefined) {
          try {
            const { Capacitor } = await import("@capacitor/core");
            if (Capacitor.isNativePlatform()) {
              if (session.serverUrl) {
                await Preferences.set({ key: "absolve_server_url", value: session.serverUrl });
              } else {
                await Preferences.remove({ key: "absolve_server_url" });
              }
            }
          } catch (error) {
            console.warn("[session] Failed to store serverUrl:", error);
          }
        }
      },
      reset: async () => {
        set(defaultSessionState);
        await removeSecure("absolve_access_token");
        // Only clear refresh token on native (web uses cookie which is cleared by server)
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            await removeSecure("absolve_refresh_token");
          }
        } catch {
          // Ignore
        }
        // Clear Preferences on native
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            await Preferences.remove({ key: "absolve_username" });
            await Preferences.remove({ key: "absolve_server_url" });
          }
        } catch (error) {
          console.warn("[session] Failed to clear Preferences:", error);
        }
        // Clear persisted state in localStorage (web)
        try {
          if (typeof window !== "undefined") {
            localStorage.removeItem("absolve-session");
          }
        } catch (error) {
          console.warn("[session] Failed to clear localStorage:", error);
        }
      },
    }),
    {
      name: "absolve-session",
      // Only persist non-sensitive data to localStorage
      partialize: (state) => ({
        username: state.username,
        serverUrl: state.serverUrl,
        userId: state.userId,
        // Don't persist tokens - they go to secure storage
        token: null,
        refreshToken: null,
      }),
      // Ensure immediate persistence on web (no debounce)
      skipHydration: false,
    },
  ),
);

// Helper function to log token expiry
function logTokenExpiry(tokenType: "access_token" | "refresh_token", token: string) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return;
    
    const payload = JSON.parse(atob(parts[1]));
    const exp = payload.exp;
    if (!exp) return;
    
    const expiryDate = new Date(exp * 1000);
    const now = new Date();
    const timeUntilExpiry = expiryDate.getTime() - now.getTime();
    const minutesUntilExpiry = Math.floor(timeUntilExpiry / 1000 / 60);
    const hoursUntilExpiry = Math.floor(minutesUntilExpiry / 60);
    const daysUntilExpiry = Math.floor(hoursUntilExpiry / 24);
    
    let timeString: string;
    if (daysUntilExpiry > 0) {
      timeString = `${daysUntilExpiry} day${daysUntilExpiry !== 1 ? "s" : ""}`;
    } else if (hoursUntilExpiry > 0) {
      timeString = `${hoursUntilExpiry} hour${hoursUntilExpiry !== 1 ? "s" : ""}`;
    } else if (minutesUntilExpiry > 0) {
      timeString = `${minutesUntilExpiry} minute${minutesUntilExpiry !== 1 ? "s" : ""}`;
    } else {
      timeString = "EXPIRED";
    }
    
    console.log(`[token] ${tokenType} expires: ${expiryDate.toLocaleString()} (${timeString} from now)`);
  } catch {
    // Silently fail if token parsing fails
  }
}

// Hook to track when Zustand has rehydrated from localStorage AND initial auth check is complete
export const useHasHydrated = () => {
  const [hydrated, setHydrated] = useState(useSession.persist.hasHydrated());
  const [authCheckComplete, setAuthCheckComplete] = useState(false);

  useEffect(() => {
    console.log("[session] useHasHydrated hook mounted, hasHydrated:", useSession.persist.hasHydrated());
    
    async function runTokenRestoration() {
      
      // Load username/serverUrl from Capacitor Preferences on native
      let loadedUsername: string | null = null;
      let loadedServerUrl: string | null = null;
      try {
        const { Capacitor } = await import("@capacitor/core");
        if (Capacitor.isNativePlatform()) {
          const usernameResult = await Preferences.get({ key: "absolve_username" });
          const serverUrlResult = await Preferences.get({ key: "absolve_server_url" });
          
          loadedUsername = usernameResult.value || null;
          loadedServerUrl = serverUrlResult.value || null;
          
          if (loadedUsername || loadedServerUrl) {
            useSession.setState({
              username: loadedUsername,
              serverUrl: loadedServerUrl,
            });
          }
        }
      } catch (error) {
        console.warn("[session] Failed to load from Preferences:", error);
      }
      
      // Load tokens from secure storage after hydration
      // Only reload if we have persisted session data (username/serverUrl) indicating we were logged in
      // If persisted state is empty/null, it means we logged out, so don't reload tokens
      // Check both: loaded values from Preferences (native) and localStorage (for web)
      const storeState = useSession.getState();
      const persistedSession = getPersistedSession();
      // Use loaded values directly (source of truth for native) OR check localStorage (for web)
      const hasPersistedSession = 
        (loadedUsername || loadedServerUrl) || // From Preferences (native) - directly use loaded values
        (persistedSession && (persistedSession.username || persistedSession.serverUrl)); // From localStorage (web)
      
      const token = await getSecure("absolve_access_token");
      const serverUrl = loadedServerUrl || storeState.serverUrl || (persistedSession?.serverUrl || null);
      const username = loadedUsername || storeState.username || (persistedSession?.username || null);
      
      console.log("[session] Hydration check:", {
        hasPersistedSession,
        hasToken: !!token,
        loadedUsername,
        loadedServerUrl,
        tokenFromSecureStorage: !!token,
      });
      
      // Only reload token if:
      // 1. Token exists in secure storage AND
      // 2. We have persisted session data (indicating we were logged in, not logged out)
      if (token && hasPersistedSession) {
        // Only load refresh token on native (web uses HTTP-only cookie)
        let refreshToken = null;
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            refreshToken = await getSecure("absolve_refresh_token");
          }
        } catch {
          // Ignore
        }
        
        console.log("[session] Restoring token from secure storage");
        // Use setState directly to restore in-memory state without re-saving to secure storage
        // (we just loaded from secure storage, so no need to save again)
        useSession.setState({
          token: token,
          refreshToken: refreshToken,
          username: username || undefined,
          serverUrl: serverUrl || undefined,
        });
        console.log("[session] Token restored successfully");
      } else if (!hasPersistedSession && token) {
        // If no persisted session (logged out) but secure storage still has token,
        // clear secure storage to prevent reload on next hydration
        await removeSecure("absolve_access_token");
        try {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            await removeSecure("absolve_refresh_token");
          }
        } catch {
          // Ignore
        }
      }
      
      // If we have a serverUrl (or are in dev mode with proxy) but no valid access token (or it's expired),
      // attempt to refresh using the refresh token
      // - Web: Uses HTTP-only cookie (automatically sent)
      // - Native: Uses refresh token from secure storage in x-refresh-token header
      const isDev = import.meta.env.DEV;
      const shouldAttemptRefresh = (serverUrl || isDev) && hasPersistedSession; // Only if we have session data
      
      if (shouldAttemptRefresh) {
        const currentToken = token || useSession.getState().token;
        const needsRefresh = !currentToken || (currentToken && isTokenExpiredOrExpiringSoon(currentToken));
        
        if (needsRefresh) {
          console.log("[session] No valid access token on startup, attempting silent refresh...");
          try {
            const newToken = await tryRefreshAccessToken();
            if (newToken) {
              console.log("[session] Silent refresh successful");
              // Token is already set by tryRefreshAccessToken
            } else {
              console.log("[session] Silent refresh failed - refresh token may have expired");
              // Don't clear session here - let the app show login modal if needed
            }
          } catch (error) {
            console.warn("[session] Error during silent refresh:", error);
            // Don't clear session here - let the app show login modal if needed
          }
        }
      }
      
      // Mark auth check as complete - now it's safe to check if we need to show login modal
      setAuthCheckComplete(true);
    }
    
    // Check if hydration is already complete (might have happened before listener was set up)
    const alreadyHydrated = useSession.persist.hasHydrated();
    if (alreadyHydrated) {
      console.log("[session] Hydration already complete, running token restoration immediately");
      setHydrated(true);
      // Run the restoration logic immediately
      runTokenRestoration();
    } else {
      // Set up listener for when hydration completes
      console.log("[session] Setting up hydration listener, waiting for Zustand to finish...");
      const unsub = useSession.persist.onFinishHydration(async () => {
        console.log("[session] Zustand hydration finished, starting token restoration");
        setHydrated(true);
        await runTokenRestoration();
      });
      return unsub;
    }
  }, []);

  return hydrated && authCheckComplete;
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
export const useIsAuthenticated = () => {
  const token = useSession((state) => state.token);
  return !!token;
};

// ============================================================================
// Auth Utilities
// ============================================================================

/** Check if authenticated */
export const checkAuth = async (): Promise<boolean> => {
  const token = await getToken();
  return !!token;
};

/** Get the auth token (from secure storage) */
export const getToken = async (): Promise<string | null> => {
  // Try secure storage first
  const secureToken = await getSecure("absolve_access_token");
  if (secureToken) {
    // Sync to store for reactive updates
    const currentToken = useSession.getState().token;
    if (currentToken !== secureToken) {
      useSession.setState({ token: secureToken });
      // Log expiry when token is loaded
      logTokenExpiry("access_token", secureToken);
    }
    return secureToken;
  }
  // Fallback to store (for backwards compatibility during migration)
  const fallbackToken = useSession.getState().token;
  if (fallbackToken) {
    logTokenExpiry("access_token", fallbackToken);
  }
  return fallbackToken;
};

/** Get token synchronously (for backwards compatibility) */
export const getTokenSync = (): string | null => {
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

/** Get persisted username (store first, fallback to Preferences/localStorage) */
export const getUsername = async (): Promise<string | null> => {
  const fromStore = useSession.getState().username;
  if (fromStore) return fromStore;
  
  // Try Capacitor Preferences on native
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const result = await Preferences.get({ key: "absolve_username" });
      if (result.value) return result.value;
    }
  } catch (error) {
    console.warn("[session] Failed to get username from Preferences:", error);
  }
  
  // Fallback to localStorage
  return getPersistedSession()?.username ?? null;
};

/** Get persisted serverUrl (store first, fallback to Preferences/localStorage) */
export const getServerUrl = async (): Promise<string | null> => {
  const fromStore = useSession.getState().serverUrl;
  if (fromStore) return fromStore;
  
  // Try Capacitor Preferences on native
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const result = await Preferences.get({ key: "absolve_server_url" });
      if (result.value) return result.value;
    }
  } catch (error) {
    console.warn("[session] Failed to get serverUrl from Preferences:", error);
  }
  
  // Fallback to localStorage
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
  getTokenSync,
  clearAuth,
  getUser: getUsername,
  getUserId: () => useSession.getState().userId,
  getServerUrl,
};
