// Utility to build full image URLs for cover images
// Based on the original app's getLibraryItemCoverSrc implementation

import { useSession } from "./session";

/**
 * Builds a full URL for a cover image
 * - In dev: returns relative path (works with Vite proxy)
 * - In web prod: returns relative path
 * - In native: returns full URL with server address
 * 
 * Similar to the original app's getLibraryItemCoverSrc:
 * - Always builds full URLs (not just in native)
 * - Adds timestamp for cache busting
 * - Optionally adds token if server requires it
 */
export function buildImageUrl(
	path: string,
	options?: {
		timestamp?: number | string;
		addToken?: boolean;
	},
): string {
	// If path is already a full URL, return as-is
	if (path.startsWith("http://") || path.startsWith("https://")) {
		return path;
	}

	// Ensure path starts with /
	const p = path.startsWith("/") ? path : `/${path}`;

	// Dev: paths are proxied directly (see vite.config.ts)
	if (import.meta.env.DEV) {
		// Still add timestamp for cache busting in dev
		if (options?.timestamp) {
			return `${p}?ts=${options.timestamp}`;
		}
		return p;
	}

	// Get server URL
	const serverUrl = useSession.getState().serverUrl;
	if (!serverUrl) {
		console.warn("Server URL not configured, using relative path for image");
		return p;
	}

	// Build full URL (like original app)
	const url = new URL(`${serverUrl}${p}`);
	const urlQuery = new URLSearchParams();

	// Add timestamp for cache busting (like original app)
	if (options?.timestamp) {
		urlQuery.append("ts", String(options.timestamp));
	}

	// Add token if required (like original app - though v2.17.0+ doesn't need it)
	if (options?.addToken) {
		const token = useSession.getState().token;
		if (token) {
			urlQuery.append("token", token);
		}
	}

	// Append query params if any
	if (urlQuery.toString()) {
		url.search = urlQuery.toString();
	}

	return url.toString();
}

/**
 * Hook to get image URL builder function
 * Reacts to serverUrl and token changes
 * 
 * Usage: const buildImageUrl = useImageUrl();
 *        const url = buildImageUrl(coverUrl, { timestamp: updatedAt });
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
		const urlQuery = new URLSearchParams();

		if (options?.timestamp) {
			urlQuery.append("ts", String(options.timestamp));
		}

		if (options?.addToken && token) {
			urlQuery.append("token", token);
		}

		if (urlQuery.toString()) {
			url.search = urlQuery.toString();
		}

		return url.toString();
	};
}

