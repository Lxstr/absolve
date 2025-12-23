import { useState, useEffect } from "react";
import {
  Modal,
  TextInput,
  PasswordInput,
  Button,
  Stack,
  Text,
  Alert,
  Checkbox,
} from "@mantine/core";
import { Icon } from "@iconify/react";
import {
  useAuthModal,
  useSession,
  getUsername,
  getServerUrl,
} from "../utils/session";
import { http } from "../utils/http";
import { AbsDatabase } from "../plugins/capacitor/AbsDatabase";
import { useMediaQuery } from "@mantine/hooks";
import {
  storePassword,
  getStoredPassword,
  removeStoredPassword,
} from "../utils/secureStorage";

interface LoginResponse {
  user?: {
    id?: string;
    username?: string;
    accessToken?: string;
    token?: string;
    refreshToken?: string;
  };
  serverVersion?: string;
  version?: string;
}

export function LoginModal() {
  const { isOpen, isLoading, error, mode, close, setLoading, setError } =
    useAuthModal();
  const { setSession } = useSession();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState("");
  const [rememberPassword, setRememberPassword] = useState(false);

  // When modal opens, load stored password if available
  useEffect(() => {
    if (!isOpen) return;
    
    // Load username and serverUrl (async from Preferences/localStorage)
    (async () => {
      const fallbackUsername = (await getUsername()) || "";
      const fallbackServer = (await getServerUrl()) || "";
      if (fallbackUsername) setUsername(fallbackUsername);
      if (fallbackServer) setServer(fallbackServer);
      
      // Load stored password if credentials match
      if (fallbackUsername && fallbackServer) {
        const stored = await getStoredPassword(fallbackServer, fallbackUsername);
        if (stored) {
          setPassword(stored);
          setRememberPassword(true);
        }
      }
    })();
    // Intentionally depends only on `isOpen` to avoid re-sync loops while editing fields
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username || !password) {
      setError("Please enter username and password");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Use server URL if provided, otherwise use default API proxy
      let serverUrl = server.trim();

      // Add protocol if missing (default to https)
      if (
        serverUrl &&
        !serverUrl.startsWith("http://") &&
        !serverUrl.startsWith("https://")
      ) {
        serverUrl = `https://${serverUrl}`;
      }

      // Remove trailing slash
      if (serverUrl.endsWith("/")) {
        serverUrl = serverUrl.slice(0, -1);
      }

      // Check platform: native has no CORS, dev web uses proxy
      const isNative =
        typeof window !== "undefined" &&
        "Capacitor" in window &&
        (
          window as { Capacitor?: { isNativePlatform?: () => boolean } }
        ).Capacitor?.isNativePlatform?.();

      const isDev = import.meta.env.DEV;

      // Native/Prod: direct server URL
      // Dev web: proxy (to avoid CORS during development)
      let loginUrl: string;
      if (isNative || !isDev) {
        if (!serverUrl) {
          setError("Server URL is required");
          setLoading(false);
          return;
        }
        loginUrl = `${serverUrl}/login`;
      } else {
        // Dev mode with proxy
        loginUrl = "/login";
      }

      console.log("[login] Attempting login to:", loginUrl);
      console.log("[login] With credentials:", {
        username,
        passwordLength: password.length,
      });

      let responseData: LoginResponse;
      try {
        // According to Audiobookshelf JWT spec:
        // - Web: Refresh token is in HTTP-only cookie (automatic)
        // - Mobile: Use x-return-tokens header to get refresh token in response body
        const loginHeaders: Record<string, string> = {};
        if (isNative) {
          // Mobile: Request tokens in response body for secure storage
          loginHeaders["x-return-tokens"] = "true";
        }
        // Web: No header needed, refresh token comes in cookie automatically

        const response = await http.post<LoginResponse>(
          loginUrl,
          {
            username,
            password,
          },
          {
            headers: loginHeaders,
          },
        );
        responseData = response.data;
      } catch (err) {
        console.error("[login] Login request failed:", err);
        // Try to extract error message from response
        let errorMessage = "Login failed";
        if (err instanceof Error) {
          // Check if error message contains JSON response
          const match = err.message.match(/\{.*\}/);
          if (match) {
            try {
              const errorData = JSON.parse(match[0]);
              errorMessage =
                errorData.error || errorData.message || errorMessage;
            } catch {
              // If not JSON, use the error message as-is
              errorMessage = err.message.includes("401")
                ? "Invalid username or password"
                : err.message;
            }
          } else {
            errorMessage = err.message.includes("401")
              ? "Invalid username or password"
              : err.message;
          }
        }
        setError(errorMessage);
        setLoading(false);
        return;
      }

      console.log("[login] Response received:", responseData);

      const token = responseData.user?.accessToken || responseData.user?.token;
      const userId = responseData.user?.id;
      const returnedUsername = responseData.user?.username;
      const refreshToken = responseData.user?.refreshToken;
      const serverVersion =
        responseData.serverVersion || responseData.version || "";

      if (!token) {
        setError("Login failed - no token received");
        setLoading(false);
        return;
      }

      // Update session store (save normalized server URL)
      await setSession({
        token,
        refreshToken: refreshToken || null,
        username: returnedUsername || username,
        userId: userId || null,
        serverUrl: serverUrl || null,
      });

      // Save or remove password based on "Remember password" checkbox
      if (rememberPassword && serverUrl) {
        await storePassword(serverUrl, returnedUsername || username, password);
      } else if (serverUrl) {
        await removeStoredPassword(serverUrl, returnedUsername || username);
      }

      // Save server connection config to native storage (for Android plugin)
      try {
        // Generate ID similar to Android: base64 URL-safe encoded "address@username"
        // Android uses Base64.URL_SAFE | Base64.NO_WRAP
        const idString = `${serverUrl}@${returnedUsername || username}`;
        const configId = btoa(idString)
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=/g, "");

        const serverConnectionConfig = {
          id: configId,
          index: 0, // Will be updated by native plugin if needed
          name: `${serverUrl} (${returnedUsername || username})`,
          userId: userId || "",
          username: returnedUsername || username,
          version: serverVersion,
          token: token,
          refreshToken: refreshToken || null,
          address: serverUrl,
          customHeaders: null,
        };

        await AbsDatabase.setCurrentServerConnectionConfig(
          serverConnectionConfig,
        );
        console.log("[login] Saved server connection config to native storage");
      } catch (err) {
        console.error("[login] Failed to save server connection config:", err);
        // Don't fail login if this fails, but log it
      }

      // Clear form and close modal
      setUsername("");
      setPassword("");
      close();
    } catch (err) {
      console.error("[login] Login failed:", err);
      const message = err instanceof Error ? err.message : "Login failed";
      setError(message);
    }
  };

  const title =
    mode === "reauth" ? "Session Expired" : "Login to Audiobookshelf";

  const description =
    mode === "reauth"
      ? "Your session has expired. Please log in again."
      : "Enter your Audiobookshelf server credentials.";

  const isMobile = useMediaQuery("(max-width: 768px)");

  return (
    <Modal
      opened={isOpen}
      onClose={close}
      title={title}
      fullScreen={isMobile}
      maw="300px"
      centered
      closeOnClickOutside={mode !== "reauth"}
      closeOnEscape={mode !== "reauth"}
      withCloseButton={mode !== "reauth"}
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            {description}
          </Text>

          {error && (
            <Alert
              color="red"
              icon={<Icon icon="lucide:alert-circle" />}
              title="Error"
            >
              {error}
            </Alert>
          )}

          <TextInput
            label="Server URL"
            value={server}
            required
            onChange={(e) => {
              const value = e.target.value
                .replace(/\s/g, "") // Remove all spaces
                .toLowerCase(); // Force lowercase
              setServer(value);
            }}
            leftSection={<Icon icon="lucide:server" width={16} />}
          />

          <TextInput
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            leftSection={<Icon icon="lucide:user" width={16} />}
            autoFocus
          />

          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            leftSection={<Icon icon="lucide:lock" width={16} />}
          />

          <Checkbox
            label="Remember password"
            checked={rememberPassword}
            onChange={(e) => setRememberPassword(e.currentTarget.checked)}
          />

          <Button
            type="submit"
            loading={isLoading}
            fullWidth
            leftSection={!isLoading && <Icon icon="lucide:log-in" width={16} />}
          >
            {isLoading ? "Logging in..." : "Login"}
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
