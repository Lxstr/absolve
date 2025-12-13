// Utility to build full image URLs for cover images
// Based on the original app's getLibraryItemCoverSrc implementation

import { useSession } from "./session";

/**
 * Hook to get image URL builder function
 * Reacts to serverUrl and token changes
 * 
 * Usage: const useImageUrl = useImageUrl();
 *        const url = useImageUrl(coverUrl, { timestamp: updatedAt });
 */
export function useImageUrl() {
	const serverUrl = useSession((s) => s.serverUrl);
	const token = useSession((s) => s.token);

	return (
		path: string,
		options?: {
			timestamp?: number | string;
			addToken?: boolean;
		},
	) => {
		// If path is already a full URL, return as-is
		if (path.startsWith("http://") || path.startsWith("https://")) {
			return path;
		}

		// Ensure path starts with /
		const p = path.startsWith("/") ? path : `/${path}`;

		// Dev: paths are proxied directly
		if (import.meta.env.DEV) {
			if (options?.timestamp) {
				return `${p}?ts=${options.timestamp}`;
			}
			return p;
		}

		// Build full URL with server address
		if (!serverUrl) {
			console.warn("Server URL not configured, using relative path for image");
			return p;
		}

		const url = new URL(`${serverUrl}${p}`);
		// Preserve existing query params
		const urlQuery = new URLSearchParams(url.search);

		if (options?.timestamp) {
			urlQuery.append("ts", String(options.timestamp));
		}

		if (options?.addToken && token) {
			urlQuery.append("token", token);
		}

		// Set query params (preserving existing ones)
		url.search = urlQuery.toString();

		return url.toString();
	};
}

