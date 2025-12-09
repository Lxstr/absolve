// Shared authentication utilities for Audiobookshelf API
// All components should use these to ensure consistent auth handling via QueryClient provider

import { http } from "./http";

// Hardcoded credentials - TODO: move to environment variables
const USERNAME = "lex";
const PASSWORD = "miniml888";

// Shared auth query key - all components use this same key to share the auth token
export const authQueryKey = ["audiobookshelf", "auth"] as const;

// Authentication query function - shared across all components
// Each page can use this with useQuery to get the auth token
export async function authenticate(): Promise<string> {
  console.log("[auth] Starting authentication...");
  try {
    const response = await http.post<{
      user?: { accessToken?: string; token?: string };
    }>("/api/audiobookshelf/login", {
      username: USERNAME,
      password: PASSWORD,
    }, {
      headers: {
        "x-return-tokens": "true",
      },
    });

    console.log("[auth] Response status:", response.status);
    console.log("[auth] Response data:", response.data);

    const token = response.data.user?.accessToken || response.data.user?.token;

    if (!token) {
      console.error("[auth] No token in response:", response.data);
      throw new Error("No token received");
    }

    console.log("[auth] Authentication successful, token:", token.substring(0, 10) + "...");
    return token;
  } catch (error) {
    console.error("[auth] Authentication failed:", error);
    throw error;
  }
}

