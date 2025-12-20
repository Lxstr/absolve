import { useEffect, useRef } from "react";
import { usePlayer } from "../utils/player";

/**
 * Registers AbsAudioPlayer listeners once and keeps the player store in sync.
 * Should be mounted near the app root (e.g., in +Layout).
 */
export function PlayerManager() {
	const {
		setPlaying,
		setLoading,
		setCurrentTime,
		setDuration,
		setBook,
		setPlaybackSession,
		show,
		hide,
		reset,
	} = usePlayer();

	const hasRestoredRef = useRef(false);
	const loadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const isRestoringRef = useRef(false); // Prevent concurrent restore attempts

	// Helper to clear loading timeout
	const clearLoadingTimeout = () => {
		if (loadingTimeoutRef.current) {
			clearTimeout(loadingTimeoutRef.current);
			loadingTimeoutRef.current = null;
		}
	};

	// Helper to set loading with automatic timeout
	const setLoadingWithTimeout = (loading: boolean) => {
		clearLoadingTimeout();
		setLoading(loading);

		if (loading) {
			// Auto-clear loading state after 15 seconds to prevent infinite loading
			loadingTimeoutRef.current = setTimeout(() => {
				console.warn(
					"[PlayerManager] Loading timeout - clearing loading state",
				);
				setLoading(false);
				loadingTimeoutRef.current = null;
			}, 15000);
		}
	};

	// Separate effect to restore playback session on mount (runs once)
	useEffect(() => {
		if (hasRestoredRef.current || isRestoringRef.current) return;

		const restoreSession = async () => {
			isRestoringRef.current = true; // Mark as in progress

			// Wait for Capacitor to be ready
			if (typeof window !== "undefined" && "Capacitor" in window) {
				await import("@capacitor/core");
				await new Promise((resolve) => setTimeout(resolve, 100));
			}

			// Get persisted state directly from store
			const state = usePlayer.getState();

			if (state.book?.id) {
				hasRestoredRef.current = true;

				try {
					const { AbsAudioPlayer } = await import("../plugins/capacitor");
					// Don't pass startTime on restore - let the native player use the session's
					// currentTime from the database. The session is loaded from the database
					// with the correct playback position.
					const result = await AbsAudioPlayer.prepareLibraryItem({
						libraryItemId: state.book.id,
						playWhenReady: false, // Don't auto-play on restore
						// startTime: undefined - let native player use session's currentTime
						playbackRate: state.playbackRate || 1,
					});

					if (result?.error) {
						console.error(
							"[PlayerManager] Failed to restore playback session:",
							result.error,
						);
					} else {
						// Show the player UI since we have a valid session
						show();
					}
				} catch (error) {
					console.error(
						"[PlayerManager] Error restoring playback session:",
						error,
					);
				}
			} else {
				hasRestoredRef.current = true; // No session to restore
			}

			isRestoringRef.current = false; // Done
		};

		restoreSession();
	}, [show]); // Only depends on show function

	// Register event listeners
	useEffect(() => {
		let onPlayingUpdateListener: { remove: () => void } | null = null;
		let onPlaybackClosedListener: { remove: () => void } | null = null;
		let onPlaybackFailedListener: { remove: () => void } | null = null;
		let onMetadataListener: { remove: () => void } | null = null;
		let onPlaybackSessionListener: { remove: () => void } | null = null;
		let lastSessionId: string | null = null; // Track last session to prevent duplicates

		const setup = async () => {
			// Wait for Capacitor to be ready (especially on first launch)
			if (typeof window !== "undefined" && "Capacitor" in window) {
				await import("@capacitor/core");
				// Give Capacitor a moment to initialize
				await new Promise((resolve) => setTimeout(resolve, 100));
			}

			const { AbsAudioPlayer } = await import("../plugins/capacitor");

			onPlayingUpdateListener = await AbsAudioPlayer.addListener(
				"onPlayingUpdate",
				(data: { value: boolean }) => {
					setPlaying(data.value);
					if (data.value) {
						clearLoadingTimeout();
						setLoading(false);
						show();
					}
				},
			);

			onMetadataListener = await AbsAudioPlayer.addListener(
				"onMetadata",
				(data: {
					duration: number;
					currentTime: number;
					playerState: number;
				}) => {
					if (typeof data.duration === "number") setDuration(data.duration);
					if (typeof data.currentTime === "number") {
						const currentStoreTime = usePlayer.getState().currentTime;
						const reportedTime = data.currentTime;

						// Ignore stale metadata: zero or very low times when we're already at a higher position
						// This prevents the "flash to zero" when audio reloads during skips
						if (currentStoreTime > 5 && reportedTime < 1) {
							return;
						}

						// Ignore large backward jumps (stale metadata during track reload)
						if (reportedTime < currentStoreTime - 2) {
							return;
						}

						setCurrentTime(data.currentTime);
					}
					// playerState READY/PLAYING => stop loading
					if (data.playerState !== undefined && data.playerState !== 0) {
						clearLoadingTimeout();
						setLoading(false);
					}
				},
			);

			onPlaybackSessionListener = await AbsAudioPlayer.addListener(
				"onPlaybackSession",
				async (session: any) => {
					// Deduplicate - ignore if same session ID
					if (session?.id && session.id === lastSessionId) {
						return;
					}

					lastSessionId = session?.id || null;
					setPlaybackSession(session);
					// Best-effort derive book info for mini/expanded players
					if (session) {
						const title =
							session.displayTitle ||
							session.mediaMetadata?.title ||
							session.bookName ||
							"Unknown";
						const author =
							session.displayAuthor ||
							session.mediaMetadata?.author ||
							session.author ||
							undefined;
						let coverUrl =
							session.cover ||
							session.mediaMetadata?.coverUrl ||
							session.mediaMetadata?.cover ||
							undefined;
						const id =
							session.libraryItemId ||
							session.mediaId ||
							session.id ||
							"unknown";

						// If no coverUrl in session, use the API cover endpoint
						// Audiobookshelf provides covers at /api/items/{id}/cover
						if (!coverUrl && id && id !== "unknown") {
							coverUrl = `/api/items/${id}/cover`;
						}

						setBook({
							id,
							title,
							author,
							coverUrl,
						});
						show();
					}
					clearLoadingTimeout();
					setLoading(false);
				},
			);

			onPlaybackClosedListener = await AbsAudioPlayer.addListener(
				"onPlaybackClosed",
				() => {
					clearLoadingTimeout();
					setLoading(false);
					setPlaying(false);
					hide();
					reset();
				},
			);

			onPlaybackFailedListener = await AbsAudioPlayer.addListener(
				"onPlaybackFailed",
				() => {
					clearLoadingTimeout();
					setLoading(false);
					setPlaying(false);
				},
			);
		};

		setup();

		return () => {
			clearLoadingTimeout();
			onPlayingUpdateListener?.remove();
			onPlaybackSessionListener?.remove();
			onMetadataListener?.remove();
			onPlaybackClosedListener?.remove();
			onPlaybackFailedListener?.remove();
		};
	}, [
		hide,
		reset,
		setBook,
		setCurrentTime,
		setDuration,
		setLoading,
		setPlaybackSession,
		setPlaying,
		show,
	]);

	return null;
}
