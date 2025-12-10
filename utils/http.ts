// HTTP client for client-side app
// Dev: uses Vite proxy (/api -> server)
// Prod/Native: uses serverUrl directly

import { useSession } from "./session";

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

// Build full URL from path
function buildUrl(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  
  // Dev: paths are proxied directly (see vite.config.ts)
  if (import.meta.env.DEV) {
    return p;
  }
  
  // Prod: use stored server URL (rehydrate fallback)
  let serverUrl = useSession.getState().serverUrl;

  // If state is not yet hydrated (e.g., immediately after refresh), try localStorage
  if (!serverUrl && typeof window !== "undefined") {
    const persisted = localStorage.getItem("absolve-session");
    if (persisted) {
      try {
        const parsed = JSON.parse(persisted);
        serverUrl = parsed?.state?.serverUrl ?? null;
      } catch {
        // ignore parse errors
      }
    }
  }

  if (!serverUrl) throw new Error("Server URL not configured");
  return `${serverUrl}${p}`;
}

// Core request function
async function request<T>(
  method: HttpMethod,
  path: string,
  options: HttpOptions & { data?: unknown; token?: string } = {},
): Promise<HttpResponse<T>> {
  const { headers = {}, params, data, token } = options;
  
  let url = buildUrl(path);
  if (params) {
    url += `${url.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;
  }

  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;

  const res = await fetch(url, {
    method,
    headers: reqHeaders,
    body: data ? JSON.stringify(data) : undefined,
  });

  if (res.status === 304) {
    return { data: undefined as T, status: 304 };
  }

  const contentType = res.headers.get("content-type");
  const responseData = contentType?.includes("json") 
    ? await res.json() 
    : await res.text();

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${responseData || res.statusText}`);
  }

  return { data: responseData as T, status: res.status };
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
