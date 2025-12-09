// HTTP client utility for making API requests
// Uses CapacitorHttp when available (native), falls back to fetch (web)

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface HttpOptions {
  headers?: Record<string, string>;
  params?: Record<string, string>;
  data?: unknown;
}

interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  headers?: Record<string, string>;
}

// Lazy-loaded Capacitor modules to avoid import issues on web
let capacitorLoaded = false;
let isNative = false;
let CapacitorHttp: typeof import("@capacitor/core").CapacitorHttp | null = null;

async function loadCapacitor(): Promise<boolean> {
  if (capacitorLoaded) return isNative;
  
  try {
    const { Capacitor, CapacitorHttp: Http } = await import("@capacitor/core");
    isNative = Capacitor.isNativePlatform();
    CapacitorHttp = Http;
    capacitorLoaded = true;
    console.log("[http] Capacitor loaded, isNative:", isNative);
    return isNative;
  } catch {
    console.log("[http] Capacitor not available, using fetch");
    capacitorLoaded = true;
    isNative = false;
    return false;
  }
}

/**
 * Makes an HTTP request using fetch (web) or CapacitorHttp (native)
 */
async function fetchRequest<T = unknown>(
  method: HttpMethod,
  url: string,
  options: HttpOptions = {},
): Promise<HttpResponse<T>> {
  const { headers = {}, params, data } = options;

  // Build URL with query params
  let fullUrl = url;
  if (params && Object.keys(params).length > 0) {
    const searchParams = new URLSearchParams(params);
    fullUrl = `${url}${url.includes("?") ? "&" : "?"}${searchParams.toString()}`;
  }

  const fetchOptions: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  };

  if (data && (method === "POST" || method === "PUT" || method === "PATCH")) {
    fetchOptions.body = JSON.stringify(data);
  }

  console.log("[http] Fetching:", method, fullUrl);
  const response = await fetch(fullUrl, fetchOptions);
  console.log("[http] Response status:", response.status);

  // Handle 304 Not Modified - return with status but no data
  if (response.status === 304) {
    return {
      data: undefined as T,
      status: 304,
      headers: Object.fromEntries(response.headers.entries()),
    };
  }

  // Handle non-JSON responses
  const contentType = response.headers.get("content-type");
  let responseData: T;
  
  if (contentType?.includes("application/json")) {
    responseData = await response.json();
  } else {
    responseData = (await response.text()) as unknown as T;
  }

  if (!response.ok) {
    const errorMessage = typeof responseData === "string" 
      ? responseData 
      : JSON.stringify(responseData) || response.statusText;
    throw new Error(`HTTP ${response.status}: ${errorMessage}`);
  }

  return {
    data: responseData,
    status: response.status,
    headers: Object.fromEntries(response.headers.entries()),
  };
}

/**
 * Makes an HTTP request using CapacitorHttp (native only)
 */
async function capacitorRequest<T = unknown>(
  method: HttpMethod,
  url: string,
  options: HttpOptions = {},
): Promise<HttpResponse<T>> {
  if (!CapacitorHttp) {
    throw new Error("CapacitorHttp not loaded");
  }

  const { headers = {}, params, data } = options;

  // Build URL with query params
  let fullUrl = url;
  if (params && Object.keys(params).length > 0) {
    const searchParams = new URLSearchParams(params);
    fullUrl = `${url}${url.includes("?") ? "&" : "?"}${searchParams.toString()}`;
  }

  const response = await CapacitorHttp.request({
    method,
    url: fullUrl,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    data: data as Record<string, unknown>,
  });

  if (response.status >= 400) {
    const errorMessage = typeof response.data === "string"
      ? response.data
      : JSON.stringify(response.data) || "Request failed";
    throw new Error(`HTTP ${response.status}: ${errorMessage}`);
  }

  return {
    data: response.data as T,
    status: response.status,
    headers: response.headers as Record<string, string>,
  };
}

/**
 * Makes an HTTP request using CapacitorHttp (native) or fetch (web)
 */
export async function httpRequest<T = unknown>(
  method: HttpMethod,
  url: string,
  options: HttpOptions = {},
): Promise<HttpResponse<T>> {
  console.log("[http] httpRequest called:", method, url);
  
  // Check if we should use Capacitor
  const useCapacitor = await loadCapacitor();
  console.log("[http] useCapacitor:", useCapacitor);

  if (useCapacitor && CapacitorHttp) {
    try {
      console.log("[http] Using CapacitorHttp");
      return await capacitorRequest<T>(method, url, options);
    } catch (error) {
      console.error("[http] CapacitorHttp request failed:", error);
      throw error;
    }
  }

  // Use fetch for web
  try {
    console.log("[http] Using fetch");
    return await fetchRequest<T>(method, url, options);
  } catch (error) {
    console.error("[http] Fetch request failed:", error);
    throw error;
  }
}

/**
 * HTTP client with convenience methods
 */
export const http = {
  get: <T = unknown>(url: string, options?: Omit<HttpOptions, "data">) =>
    httpRequest<T>("GET", url, options),

  post: <T = unknown>(url: string, data?: unknown, options?: Omit<HttpOptions, "data">) =>
    httpRequest<T>("POST", url, { ...options, data }),

  put: <T = unknown>(url: string, data?: unknown, options?: Omit<HttpOptions, "data">) =>
    httpRequest<T>("PUT", url, { ...options, data }),

  patch: <T = unknown>(url: string, data?: unknown, options?: Omit<HttpOptions, "data">) =>
    httpRequest<T>("PATCH", url, { ...options, data }),

  delete: <T = unknown>(url: string, options?: Omit<HttpOptions, "data">) =>
    httpRequest<T>("DELETE", url, options),
};

/**
 * Creates an authenticated HTTP request by automatically adding the Bearer token
 */
export async function authenticatedRequest<T = unknown>(
  method: HttpMethod,
  url: string,
  token: string,
  options: HttpOptions = {},
): Promise<HttpResponse<T>> {
  return httpRequest<T>(method, url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });
}

/**
 * Authenticated HTTP client convenience methods
 */
export const authenticatedHttp = {
  get: <T = unknown>(url: string, token: string, options?: Omit<HttpOptions, "data">) =>
    authenticatedRequest<T>("GET", url, token, options),

  post: <T = unknown>(
    url: string,
    token: string,
    data?: unknown,
    options?: Omit<HttpOptions, "data">,
  ) => authenticatedRequest<T>("POST", url, token, { ...options, data }),

  put: <T = unknown>(
    url: string,
    token: string,
    data?: unknown,
    options?: Omit<HttpOptions, "data">,
  ) => authenticatedRequest<T>("PUT", url, token, { ...options, data }),

  patch: <T = unknown>(
    url: string,
    token: string,
    data?: unknown,
    options?: Omit<HttpOptions, "data">,
  ) => authenticatedRequest<T>("PATCH", url, token, { ...options, data }),

  delete: <T = unknown>(url: string, token: string, options?: Omit<HttpOptions, "data">) =>
    authenticatedRequest<T>("DELETE", url, token, options),
};
