// Secure storage wrapper
// Uses @aparajita/capacitor-secure-storage on native (iOS Keychain/Android Keystore)
// Falls back to encrypted localStorage on web using Web Crypto API

/**
 * Simple encryption for web using Web Crypto API
 * This provides actual encryption, not just obfuscation
 */
async function encryptWeb(value: string): Promise<string> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    // Fallback if Web Crypto not available (very old browsers)
    return btoa(value);
  }

  try {
    // Generate a key from a fixed password (derived from app context)
    // In production, you might want to derive this from user-specific data
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("absolve-secure-storage-key-v1"),
      { name: "PBKDF2" },
      false,
      ["deriveKey"],
    );

    const key = await window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: new TextEncoder().encode("absolve-salt-v1"),
        iterations: 100000,
        hash: "SHA-256",
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt"],
    );

    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(value),
    );

    // Combine IV + encrypted data and encode as base64
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(encrypted), iv.length);

    return btoa(String.fromCharCode(...combined));
  } catch (error) {
    console.error("[secureStorage] Encryption failed, using base64 fallback:", error);
    return btoa(value);
  }
}

async function decryptWeb(encrypted: string): Promise<string> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return atob(encrypted);
  }

  try {
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("absolve-secure-storage-key-v1"),
      { name: "PBKDF2" },
      false,
      ["deriveKey"],
    );

    const key = await window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: new TextEncoder().encode("absolve-salt-v1"),
        iterations: 100000,
        hash: "SHA-256",
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );

    const combined = Uint8Array.from(atob(encrypted), (c) => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decrypted = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );

    return new TextDecoder().decode(decrypted);
  } catch (error) {
    console.error("[secureStorage] Decryption failed, trying base64 fallback:", error);
    try {
      return atob(encrypted);
    } catch {
      throw new Error("Failed to decrypt value");
    }
  }
}

/**
 * Check if we're running on a native platform
 */
async function isNativePlatform(): Promise<boolean> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Get storage key for a specific server/username combination
 */
function getStorageKey(serverUrl: string, username: string, keyType: string): string {
  const baseKey = `${serverUrl}@${username}@${keyType}`;
  // Create a safe key name (no special chars that might cause issues)
  return btoa(baseKey)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

/**
 * Store a value securely
 * - Native: Uses @aparajita/capacitor-secure-storage (iOS Keychain/Android Keystore)
 * - Web: Uses encrypted localStorage
 */
export async function setSecure(
  key: string,
  value: string,
): Promise<boolean> {
  try {
    // Validate input
    if (!value || typeof value !== "string") {
      console.error(`[secureStorage] Invalid value for key "${key}": value must be a non-empty string`);
      return false;
    }

    const isNative = await isNativePlatform();

    if (isNative) {
      // Use native secure storage plugin
      const { SecureStorage } = await import("@aparajita/capacitor-secure-storage");
      await SecureStorage.set(key, value);
      return true;
    } else {
      // Web: Encrypt and store in localStorage
      const encrypted = await encryptWeb(value);
      localStorage.setItem(`secure_${key}`, encrypted);
      return true;
    }
  } catch (error) {
    console.error(`[secureStorage] Failed to set key "${key}":`, error);
    return false;
  }
}

/**
 * Retrieve a value securely
 */
export async function getSecure(key: string): Promise<string | null> {
  try {
    const isNative = await isNativePlatform();

    if (isNative) {
      const { SecureStorage } = await import("@aparajita/capacitor-secure-storage");
      const result = await SecureStorage.get( key as string );
      if (!result) return null;
      
      // Check if result is an object with data property (plugin format)
      if (typeof result === "object" && "data" in result) {
        const data = (result as { data: string }).data;
        if (!data) return null;
        // The data is JSON-encoded, parse it to get the actual value
        try {
          const parsed = JSON.parse(data);
          return typeof parsed === "string" ? parsed : data;
        } catch {
          return data;
        }
      }
      
      // Check if result is an object with value property (alternative plugin format)
      if (typeof result === "object" && "value" in result) {
        return (result as { value: string }).value || null;
      }
      
      // Otherwise assume result is the value directly
      return typeof result === "string" ? result : null;
    } else {
      // Web: Decrypt from localStorage
      const encrypted = localStorage.getItem(`secure_${key}`);
      if (!encrypted) return null;
      return await decryptWeb(encrypted);
    }
  } catch (error) {
    // Plugin throws error if key doesn't exist - that's fine
    if (error instanceof Error && (
      error.message.includes("not found") || 
      error.message.includes("not exist") ||
      error.message.includes("null")
    )) {
      return null;
    }
    return null;
  }
}

/**
 * Remove a value securely
 */
export async function removeSecure(key: string): Promise<boolean> {
  try {
    const isNative = await isNativePlatform();

    if (isNative) {
      const { SecureStorage } = await import("@aparajita/capacitor-secure-storage");
      await SecureStorage.remove( key as string );
      return true;
    } else {
      localStorage.removeItem(`secure_${key}`);
      return true;
    }
  } catch (error) {
    console.error(`[secureStorage] Failed to remove key "${key}":`, error);
    return false;
  }
}

/**
 * Check if a key exists
 */
export async function hasSecure(key: string): Promise<boolean> {
  const value = await getSecure(key);
  return value !== null;
}

// ============================================================================
// Convenience functions for common use cases
// ============================================================================

/**
 * Store password for a server/username combination
 */
export async function storePassword(
  serverUrl: string,
  username: string,
  password: string,
): Promise<boolean> {
  const key = getStorageKey(serverUrl, username, "password");
  return setSecure(key, password);
}

/**
 * Get stored password
 */
export async function getStoredPassword(
  serverUrl: string,
  username: string,
): Promise<string | null> {
  const key = getStorageKey(serverUrl, username, "password");
  return getSecure(key);
}

/**
 * Remove stored password
 */
export async function removeStoredPassword(
  serverUrl: string,
  username: string,
): Promise<boolean> {
  const key = getStorageKey(serverUrl, username, "password");
  return removeSecure(key);
}

/**
 * Store refresh token securely
 */
export async function storeRefreshToken(
  serverUrl: string,
  username: string,
  refreshToken: string,
): Promise<boolean> {
  const key = getStorageKey(serverUrl, username, "refreshToken");
  return setSecure(key, refreshToken);
}

/**
 * Get stored refresh token
 */
export async function getStoredRefreshToken(
  serverUrl: string,
  username: string,
): Promise<string | null> {
  const key = getStorageKey(serverUrl, username, "refreshToken");
  return getSecure(key);
}

