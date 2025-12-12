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
  let responseData: unknown;
  
  try {
    responseData = contentType?.includes("json") 
      ? await res.json() 
      : await res.text();
  } catch (e) {
    responseData = await res.text();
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
