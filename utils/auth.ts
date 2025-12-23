// Shared authentication utilities for Audiobookshelf API

import { useEffect } from "react";
import { useSession, useAuthModal, getToken } from "./session";
import { http } from "./http";

// Shared auth query key - for React Query cache compatibility
export const authQueryKey = ["absplayer", "auth"] as const;

interface LoginResponse {
  user?: {
    id?: string;
    username?: string;
    accessToken?: string;
    token?: string;
    refreshToken?: string;
  };
}

/**
 * Authenticate with username/password
 * Stores token in Zustand session store
 */
export async function authenticate(
  username: string,
  password: string,
  serverUrl?: string,
): Promise<string> {
  console.log("[auth] Starting authentication...");
  
  const loginUrl = serverUrl 
    ? `${serverUrl}/login`
    : "/login";

  // According to Audiobookshelf JWT spec:
  // - Web: Refresh token is in HTTP-only cookie (automatic)
  // - Mobile: Use x-return-tokens header to get refresh token in response body
  let isNative = false;
  try {
    const { Capacitor } = await import("@capacitor/core");
    isNative = Capacitor.isNativePlatform();
  } catch {
    // Not native
  }

  const loginHeaders: Record<string, string> = {};
  if (isNative) {
    // Mobile: Request tokens in response body for secure storage
    loginHeaders["x-return-tokens"] = "true";
  }
  // Web: No header needed, refresh token comes in cookie automatically

  const response = await http.post<LoginResponse>(loginUrl, {
    username,
    password,
  }, {
    headers: loginHeaders,
  });

  console.log("[auth] Response status:", response.status);

  const token = response.data.user?.accessToken || response.data.user?.token;
  const refreshToken = response.data.user?.refreshToken;
  const userId = response.data.user?.id;
  const returnedUsername = response.data.user?.username;

  if (!token) {
    console.error("[auth] No token in response:", response.data);
    throw new Error("No token received");
  }

  // Store in session
  useSession.getState().setSession({
    token,
    refreshToken: refreshToken || null,
    username: returnedUsername || username,
    userId: userId || null,
    serverUrl: serverUrl || null,
  });

  console.log("[auth] Authentication successful");
  return token;
}

/**
 * Hook to get auth token reactively
 * Opens login modal if no token exists
 */
export function useAuth() {
  const token = useSession((s) => s.token);
  const { openLogin, openReauth } = useAuthModal();

  // Open login modal if no token
  useEffect(() => {
    if (!token) {
      openLogin();
    }
  }, [token, openLogin]);

  return {
    token,
    isAuthenticated: !!token,
    requireAuth: () => {
      if (!token) {
        openLogin();
        return false;
      }
      return true;
    },
    requireReauth: () => {
      openReauth();
    },
  };
}

/**
 * Hook for authenticated queries
 * Returns token and handles auth state
 */
export function useAuthToken() {
  const token = useSession((s) => s.token);
  const isAuthenticated = !!token;
  
  return { token, isAuthenticated };
}

/**
 * Get token synchronously (for use outside React)
 * Returns null if not authenticated
 */
export { getToken };

/**
 * Logout - calls server logout endpoint and clears session
 * According to Audiobookshelf spec:
 * - Web: Refresh token in cookie is cleared by server
 * - Mobile: Send refresh token in x-refresh-token header to invalidate on server
 */
export async function logout(): Promise<void> {
  try {
    const { getSecure } = await import("./secureStorage");
    const { getServerUrl } = await import("./session");
    
    // Check if native platform
    let isNative = false;
    try {
      const { Capacitor } = await import("@capacitor/core");
      isNative = Capacitor.isNativePlatform();
    } catch {
      // Not native
    }
    
    const serverUrl = await getServerUrl();
    if (serverUrl) {
      
      if (isNative) {
        // Mobile: Send refresh token in header to invalidate on server
        const refreshToken = await getSecure("absolve_refresh_token");
        if (refreshToken) {
          try {
            const { CapacitorHttp } = await import("@capacitor/core");
            await CapacitorHttp.request({
              method: "POST",
              url: `${serverUrl}/logout`,
              headers: {
                "Content-Type": "application/json",
                "x-refresh-token": refreshToken,
              },
              data: "{}",
            });
          } catch (error) {
            console.warn("[auth] Logout request failed (non-critical):", error);
          }
        }
      } else {
        // Web: Cookie is automatically sent and cleared by server
        try {
          await fetch(`${serverUrl}/logout`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include", // Include refresh token cookie
          });
        } catch (error) {
          console.warn("[auth] Logout request failed (non-critical):", error);
        }
      }
    }
  } catch (error) {
    console.warn("[auth] Logout error (non-critical):", error);
  } finally {
    // Always clear local session regardless of server response
    useSession.getState().reset();
  }
}

/**
 * Check if a response indicates auth failure (401/403)
 * Opens reauth modal if needed
 */
export function handleAuthError(status: number) {
  if (status === 401 || status === 403) {
    useAuthModal.getState().openReauth();
    return true;
  }
  return false;
}
