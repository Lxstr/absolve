import { useEffect, useRef } from "react";
import { MiniPlayer } from "./MiniPlayer";
import { ExpandedPlayer } from "./ExpandedPlayer";
import { usePlayer } from "../utils/player";

/**
 * Main Player component - handles AbsAudioPlayer events and renders mini/expanded views
 */
export function Player() {
  const {
    isPlaying,
    setPlaying,
    setLoading,
    setCurrentTime,
    setDuration,
    setBook,
    setCurrentChapter,
    setChapters,
  } = usePlayer();

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  // Set up AbsAudioPlayer event listeners
  useEffect(() => {
    const listeners: Array<{ remove: () => void }> = [];

    async function setupListeners() {
      try {
        const { AbsAudioPlayer } = await import("../plugins/capacitor");

        // Playing state updates
        const playingListener = await AbsAudioPlayer.addListener(
          "onPlayingUpdate",
          (data: { value: boolean }) => {
            setPlaying(data.value);
            if (data.value) {
              setLoading(false);
            }
          },
        );
        listeners.push(playingListener);

        // Metadata updates (player state, duration, etc.)
        const metadataListener = await AbsAudioPlayer.addListener(
          "onMetadata",
          (data: {
            duration?: number;
            currentTime?: number;
            playerState?: number;
          }) => {
            if (data.duration) setDuration(data.duration);
            if (data.currentTime !== undefined)
              setCurrentTime(data.currentTime);
            // PlayerState.READY = 2
            if (data.playerState === 2) {
              setLoading(false);
            }
          },
        );
        listeners.push(metadataListener);

        // Playback session (book info)
        const sessionListener = await AbsAudioPlayer.addListener(
          "onPlaybackSession",
          (data: {
            libraryItemId?: string;
            title?: string;
            author?: string;
            coverUrl?: string;
            currentTime?: number;
            duration?: number;
            currentChapter?: string;
            chapters?: Array<{ title: string; start: number; end: number }>;
          }) => {
            if (data.libraryItemId) {
              setBook({
                id: data.libraryItemId,
                title: data.title || "Unknown",
                author: data.author,
                coverUrl: data.coverUrl,
              });

              // Fetch chapters from API if not provided
              if (data.chapters?.length) {
                setChapters(data.chapters);
              } else {
                // Fetch chapters asynchronously
                (async () => {
                  try {
                    const { authenticatedHttp } = await import("../utils/http");
                    const { getToken } = await import("../utils/session");
                    const token = getToken();
                    if (token) {
                      const response = await authenticatedHttp.get<{
                        chapters?: Array<{
                          title: string;
                          start: number;
                          end: number;
                        }>;
                      }>(`/api/items/${data.libraryItemId}?expanded=1`, token);
                      if (response.data?.chapters) {
                        setChapters(response.data.chapters);
                      }
                    }
                  } catch (err) {
                    console.error("[Player] Failed to fetch chapters:", err);
                  }
                })();
              }
            }
            if (data.duration) setDuration(data.duration);
            if (data.currentTime !== undefined)
              setCurrentTime(data.currentTime);
            if (data.currentChapter) setCurrentChapter(data.currentChapter);
          },
        );
        listeners.push(sessionListener);

        // Playback closed
        const closedListener = await AbsAudioPlayer.addListener(
          "onPlaybackClosed",
          () => {
            setPlaying(false);
            setLoading(false);
          },
        );
        listeners.push(closedListener);

        // Playback failed
        const failedListener = await AbsAudioPlayer.addListener(
          "onPlaybackFailed",
          (data: { value: string }) => {
            console.error("Playback failed:", data.value);
            setLoading(false);
          },
        );
        listeners.push(failedListener);
      } catch (error) {
        // AbsAudioPlayer not available (web)
        console.log("[Player] AbsAudioPlayer not available:", error);
      }
    }

    setupListeners();

    return () => {
      for (const l of listeners) {
        l.remove();
      }
    };
  }, [
    setPlaying,
    setLoading,
    setCurrentTime,
    setDuration,
    setBook,
    setCurrentChapter,
    setChapters,
  ]);

  return (
    <>
      <MiniPlayer />
      <ExpandedPlayer />
    </>
  );
}
