import { useEffect, useRef, useCallback } from "react";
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
    setCurrentChapter,
    setChapters,
    setPlaybackSession,
    isPlaying,
    show,
    hide,
    reset,
  } = usePlayer();

  const hasRestoredRef = useRef(false);
  const loadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isRestoringRef = useRef(false); // Prevent concurrent restore attempts
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Helper to clear loading timeout
  const clearLoadingTimeout = useCallback(() => {
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
      loadingTimeoutRef.current = null;
    }
  }, []);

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
        async (session: {
          id?: string;
          libraryItemId?: string;
          mediaId?: string;
          displayTitle?: string;
          mediaMetadata?: {
            title?: string;
            author?: string;
            coverUrl?: string;
            cover?: string;
          };
          bookName?: string;
          displayAuthor?: string;
          author?: string;
          cover?: string;
          chapters?: Array<{ title: string; start: number; end: number }>;
          currentChapter?: string;
          duration?: number;
          currentTime?: number;
        }) => {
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

            // Handle chapters
            if (session.chapters?.length) {
              setChapters(session.chapters);
            } else if (id && id !== "unknown") {
              // Fetch chapters asynchronously
              (async () => {
                try {
                  const { authenticatedHttp } = await import("../utils/http");
                  const { getToken } = await import("../utils/session");
                  const token = await getToken();
                  if (token) {
                    const response = await authenticatedHttp.get<{
                      chapters?: Array<{
                        title: string;
                        start: number;
                        end: number;
                      }>;
                    }>(`/api/items/${id}?expanded=1`, token);
                    if (response.data?.chapters) {
                      setChapters(response.data.chapters);
                    }
                  }
                } catch (err) {
                  console.error(
                    "[PlayerManager] Failed to fetch chapters:",
                    err,
                  );
                }
              })();
            }

            // Handle current chapter
            if (session.currentChapter) {
              setCurrentChapter(session.currentChapter);
            }

            // Handle duration and current time from session
            if (session.duration) setDuration(session.duration);
            if (session.currentTime !== undefined) {
              setCurrentTime(session.currentTime);
            }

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
    clearLoadingTimeout,
    hide,
    reset,
    setBook,
    setCurrentTime,
    setDuration,
    setCurrentChapter,
    setChapters,
    setLoading,
    setPlaybackSession,
    setPlaying,
    show,
  ]);

  // Poll for current time while playing
  useEffect(() => {
    if (!isPlaying) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      return;
    }

    async function pollTime() {
      try {
        const { AbsAudioPlayer } = await import("../plugins/capacitor");
        const result = await AbsAudioPlayer.getCurrentTime();
        if (result?.value !== undefined) {
          setCurrentTime(result.value);
        }
      } catch {
        // Ignore errors
      }
    }

    // Poll every 500ms while playing
    pollIntervalRef.current = setInterval(pollTime, 500);
    pollTime(); // Initial poll

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [isPlaying, setCurrentTime]);

  return null;
}
