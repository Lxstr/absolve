// HTTP client for client-side app
// Dev: uses Vite proxy (/api -> server)
// Prod/Native: uses serverUrl directly
// Native: uses CapacitorHttp for better Android/iOS compatibility

import { useAuthModal, useSession } from "./session";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface HttpOptions {
  headers?: Record<string, string>;
  params?: Record<string, string>;
}

interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  headers?: Record<string, string>;
}

type InternalHttpOptions = HttpOptions & {
  data?: unknown;
  token?: string;
  _retryAuth?: boolean;
};

type RefreshResponse = {
  user?: {
    accessToken?: string;
    refreshToken?: string;
  };
};

async function tryRefreshAccessToken(): Promise<string | null> {
  const refreshToken = useSession.getState().refreshToken;
  if (!refreshToken) return null;

  const refreshPath = "/auth/refresh";
  const url = buildUrl(refreshPath);

  try {
    const isNative = await isNativePlatform();

    if (isNative) {
      const { CapacitorHttp } = await import("@capacitor/core");
      const res = await CapacitorHttp.request({
        method: "POST",
        url,
        headers: {
          "Content-Type": "application/json",
          "x-refresh-token": refreshToken,
        },
        data: "{}",
      });

      const payload = res.data as RefreshResponse;
      const newAccessToken = payload?.user?.accessToken;
      const newRefreshToken = payload?.user?.refreshToken;
      if (!newAccessToken) return null;

      useSession.getState().setSession({
        token: newAccessToken,
        refreshToken: newRefreshToken || refreshToken,
      });
      return newAccessToken;
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-refresh-token": refreshToken,
      },
      body: "{}",
    });

    if (!res.ok) return null;
    const payload = (await res.json()) as RefreshResponse;
    const newAccessToken = payload?.user?.accessToken;
    const newRefreshToken = payload?.user?.refreshToken;
    if (!newAccessToken) return null;

    useSession.getState().setSession({
      token: newAccessToken,
      refreshToken: newRefreshToken || refreshToken,
    });
    return newAccessToken;
  } catch {
    return null;
  }
}

// Cache platform detection result (platform doesn't change during runtime)
let cachedIsNative: boolean | null = null;
let platformDetectionPromise: Promise<boolean> | null = null;

// Check if we're running in a native Capacitor environment
async function isNativePlatform(): Promise<boolean> {
  // Return cached result if available
  if (cachedIsNative !== null) {
    return cachedIsNative;
  }

  // If detection is already in progress, return the existing promise
  if (platformDetectionPromise) {
    return platformDetectionPromise;
  }

  // Start detection
  platformDetectionPromise = (async () => {
    try {
      const { Capacitor } = await import("@capacitor/core");
      const isNative = Capacitor.isNativePlatform();
      cachedIsNative = isNative;
      return isNative;
    } catch {
      cachedIsNative = false;
      return false;
    }
  })();

  return platformDetectionPromise;
}

// Build full URL from path
function buildUrl(path: string): string {
  // If path is already a full URL (http:// or https://), return as-is
  // This allows login modal to pass full URLs before serverUrl is set
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  
  const p = path.startsWith("/") ? path : `/${path}`;
  
  // Dev: paths are proxied directly (see vite.config.ts)
  if (import.meta.env.DEV) {
    return p;
  }
  
  // Prod/Native: use stored server URL
  const serverUrl = useSession.getState().serverUrl;
  if (!serverUrl) throw new Error("Server URL not configured");
  return `${serverUrl}${p}`;
}

// Core request function using CapacitorHttp for native platforms
async function requestNative<T>(
  method: HttpMethod,
  url: string,
  options: InternalHttpOptions = {},
): Promise<HttpResponse<T>> {
  const { CapacitorHttp } = await import("@capacitor/core");
  const { headers = {}, params, data, token, _retryAuth } = options;
  
  // Add query params to URL
  let fullUrl = url;
  if (params) {
    const searchParams = new URLSearchParams(params);
    fullUrl += `${fullUrl.includes("?") ? "&" : "?"}${searchParams.toString()}`;
  }

  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;

  try {
    const response = await CapacitorHttp.request({
      method,
      url: fullUrl,
      headers: reqHeaders,
      data: data ? JSON.stringify(data) : undefined,
    });

    if (response.status === 304) {
      return { data: undefined as T, status: 304 };
    }

    // Parse response data
    let responseData: unknown;
    
    if (typeof response.data === "string") {
      try {
        responseData = JSON.parse(response.data);
      } catch {
        responseData = response.data;
      }
    } else {
      responseData = response.data;
    }

    // Attempt token refresh once on 401
    if (response.status === 401 && !_retryAuth) {
      const newToken = await tryRefreshAccessToken();
      if (newToken) {
        return requestNative<T>(method, url, { ...options, token: newToken, _retryAuth: true });
      }
      // Refresh failed -> force reauth
      useSession.getState().reset();
      useAuthModal.getState().openReauth();
    }

    if (response.status >= 400) {
      // Try to extract a meaningful error message
      let errorMessage = `HTTP ${response.status}`;
      if (typeof responseData === "string") {
        errorMessage = responseData;
      } else if (responseData && typeof responseData === "object") {
        const errorObj = responseData as { error?: string; message?: string };
        errorMessage = errorObj.error || errorObj.message || errorMessage;
      }
      throw new Error(errorMessage);
    }

    return { 
      data: responseData as T, 
      status: response.status,
      headers: response.headers as Record<string, string>,
    };
  } catch (error) {
    // Handle network errors
    if (error instanceof Error) {
      if (error.message.includes("Failed to fetch") || error.message.includes("NetworkError")) {
        throw new Error("Failed to connect to server. Please check your connection and server URL.");
      }
      throw error;
    }
    throw new Error("Unknown error occurred");
  }
}

// Core request function using fetch for web
async function requestWeb<T>(
  method: HttpMethod,
  path: string,
  options: InternalHttpOptions = {},
): Promise<HttpResponse<T>> {
  const { headers = {}, params, data, token, _retryAuth } = options;
  
  let url = buildUrl(path);
  if (params) {
    url += `${url.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;
  }

  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;

  // Dev-only logging to help diagnose 401s without leaking token contents
  if (import.meta.env.DEV) {
    console.debug("[http] →", {
      method,
      url,
      hasToken: !!token,
      tokenLength: token?.length ?? 0,
      hasAuthorizationHeader: "Authorization" in reqHeaders,
      headerKeys: Object.keys(reqHeaders),
    });
  }

  const res = await fetch(url, {
    method,
    headers: reqHeaders,
    body: data ? JSON.stringify(data) : undefined,
  });

  const responseHeaders: Record<string, string> = {};
  try {
    res.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });
  } catch {
    // ignore - headers iteration can fail in some environments
  }

  if (import.meta.env.DEV) {
    console.debug("[http] ←", { method, url, status: res.status });
  }

  if (res.status === 304) {
    return { data: undefined as T, status: 304, headers: responseHeaders };
  }

  const contentType = res.headers.get("content-type");
  let responseData: unknown;
  
  try {
    responseData = contentType?.includes("json") 
      ? await res.json() 
      : await res.text();
  } catch {
    responseData = await res.text();
  }

  // Attempt token refresh once on 401
  if (res.status === 401 && !_retryAuth) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      return requestWeb<T>(method, path, { ...options, token: newToken, _retryAuth: true });
    }
    // Refresh failed -> force reauth
    useSession.getState().reset();
    useAuthModal.getState().openReauth();
  }

  if (!res.ok) {
    // Try to extract a meaningful error message
    let errorMessage = res.statusText || `HTTP ${res.status}`;
    if (typeof responseData === "string") {
      errorMessage = responseData;
    } else if (responseData && typeof responseData === "object") {
      const errorObj = responseData as { error?: string; message?: string };
      errorMessage = errorObj.error || errorObj.message || errorMessage;
    }
    throw new Error(`HTTP ${res.status}: ${errorMessage}`);
  }

  return { data: responseData as T, status: res.status, headers: responseHeaders };
}

// Core request function - routes to native or web implementation
async function request<T>(
  method: HttpMethod,
  path: string,
  options: InternalHttpOptions = {},
): Promise<HttpResponse<T>> {
  const isNative = await isNativePlatform();
  
  if (isNative) {
    // For native, build URL first, then use CapacitorHttp
    const url = buildUrl(path);
    return requestNative<T>(method, url, options);
  } else {
    // For web, use fetch
    return requestWeb<T>(method, path, options);
  }
}

// Public API
export const api = {
  get: <T = unknown>(path: string, options?: HttpOptions) =>
    request<T>("GET", path, options),

  post: <T = unknown>(path: string, data?: unknown, options?: HttpOptions) =>
    request<T>("POST", path, { ...options, data }),

  put: <T = unknown>(path: string, data?: unknown, options?: HttpOptions) =>
    request<T>("PUT", path, { ...options, data }),

  patch: <T = unknown>(path: string, data?: unknown, options?: HttpOptions) =>
    request<T>("PATCH", path, { ...options, data }),

  delete: <T = unknown>(path: string, options?: HttpOptions) =>
    request<T>("DELETE", path, options),

  auth: (token: string) => ({
    get: <T = unknown>(path: string, options?: HttpOptions) =>
      request<T>("GET", path, { ...options, token }),
    post: <T = unknown>(path: string, data?: unknown, options?: HttpOptions) =>
      request<T>("POST", path, { ...options, data, token }),
    put: <T = unknown>(path: string, data?: unknown, options?: HttpOptions) =>
      request<T>("PUT", path, { ...options, data, token }),
    patch: <T = unknown>(path: string, data?: unknown, options?: HttpOptions) =>
      request<T>("PATCH", path, { ...options, data, token }),
    delete: <T = unknown>(path: string, options?: HttpOptions) =>
      request<T>("DELETE", path, { ...options, token }),
  }),
};

// Legacy exports
export const http = api;
export const authenticatedHttp = {
  get: <T>(path: string, token: string, options?: HttpOptions) => api.auth(token).get<T>(path, options),
  post: <T>(path: string, token: string, data?: unknown, options?: HttpOptions) => api.auth(token).post<T>(path, data, options),
  put: <T>(path: string, token: string, data?: unknown, options?: HttpOptions) => api.auth(token).put<T>(path, data, options),
  patch: <T>(path: string, token: string, data?: unknown, options?: HttpOptions) => api.auth(token).patch<T>(path, data, options),
  delete: <T>(path: string, token: string, options?: HttpOptions) => api.auth(token).delete<T>(path, options),
};
