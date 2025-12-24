// Player store for global playback state
import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import { Preferences } from "@capacitor/preferences";

// Capacitor Preferences storage adapter for Zustand
const capacitorStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const { value } = await Preferences.get({ key: name });
    return value;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await Preferences.set({ key: name, value });
  },
  removeItem: async (name: string): Promise<void> => {
    await Preferences.remove({ key: name });
  },
};

export interface PlayingBook {
  id: string;
  title: string;
  author?: string;
  coverUrl?: string;
}

export interface PlayerState {
  // Current book
  book: PlayingBook | null;
  playbackSession: any | null;
  
  // Playback state
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number; // seconds
  duration: number; // seconds
  playbackRate: number;
  
  // Chapter info
  currentChapter?: string;
  chapters?: Array<{ title: string; start: number; end: number }>;
  
  // UI state
  isExpanded: boolean;
  isVisible: boolean;
}

export interface PlayerActions {
  // Set current book
  setBook: (book: PlayingBook | null) => void;
  
  // Playback controls
  setPlaying: (playing: boolean) => void;
  setLoading: (loading: boolean) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setPlaybackRate: (rate: number) => void;
  
  // Chapter
  setCurrentChapter: (chapter: string) => void;
  setChapters: (chapters: Array<{ title: string; start: number; end: number }>) => void;
  setPlaybackSession: (session: any | null) => void;
  
  // UI
  expand: () => void;
  collapse: () => void;
  toggle: () => void;
  show: () => void;
  hide: () => void;
  
  // Reset
  reset: () => void;
}

const initialState: PlayerState = {
  book: null,
  playbackSession: null,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  playbackRate: 1,
  currentChapter: undefined,
  chapters: undefined,
  isExpanded: false,
  isVisible: false,
};

export const usePlayer = create<PlayerState & PlayerActions>()(
  persist(
    (set) => ({
      ...initialState,
      
      setBook: (book) => set({ book, isVisible: !!book }),
      
      setPlaying: (isPlaying) => set({ isPlaying }),
      setLoading: (isLoading) => set({ isLoading }),
      setCurrentTime: (currentTime) => set({ currentTime }),
      setDuration: (duration) => set({ duration }),
      setPlaybackRate: (playbackRate) => set({ playbackRate }),
      
      setCurrentChapter: (currentChapter) => set({ currentChapter }),
      setChapters: (chapters) => set({ chapters }),
      setPlaybackSession: (playbackSession) => set({ playbackSession }),
      
      expand: () => set({ isExpanded: true }),
      collapse: () => set({ isExpanded: false }),
      toggle: () => set((s) => ({ isExpanded: !s.isExpanded })),
      show: () => set({ isVisible: true }),
      hide: () => set({ isVisible: false }),
      
      reset: () => set(initialState),
    }),
    {
      name: "absplayer-player",
      storage: createJSONStorage(() => capacitorStorage),
      // Only persist essential display state, not transient playback state
      partialize: (state) => ({
        book: state.book,
        isVisible: state.isVisible,
        chapters: state.chapters,
      }),
    }
  )
);

// Utility to format time as HH:MM:SS or MM:SS
export function formatTime(seconds: number): string {
  if (!seconds || Number.isNaN(seconds)) return "0:00";
  
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Calculate progress percentage
export function getProgress(current: number, total: number): number {
  if (!total) return 0;
  return Math.min(100, (current / total) * 100);
}

// Get previous chapter start time (or beginning if in first chapter)
export function getPreviousChapterTime(
  currentTime: number,
  chapters?: Array<{ start: number; end: number }>
): number {
  if (!chapters?.length) return 0;
  
  // Find current chapter index
  const currentIndex = chapters.findIndex(
    (ch) => currentTime >= ch.start && currentTime < ch.end
  );
  
  // If we're more than 3 seconds into the chapter, go to start of current chapter
  // Otherwise go to previous chapter
  if (currentIndex > 0) {
    const currentChapter = chapters[currentIndex];
    if (currentTime - currentChapter.start > 3) {
      return currentChapter.start;
    }
    return chapters[currentIndex - 1].start;
  }
  
  // If in first chapter or not found, go to beginning
  return chapters[0]?.start ?? 0;
}

// Get next chapter start time (or stay at current if last chapter)
export function getNextChapterTime(
  currentTime: number,
  chapters?: Array<{ start: number; end: number }>
): number | null {
  if (!chapters?.length) return null;
  
  // Find current chapter index
  const currentIndex = chapters.findIndex(
    (ch) => currentTime >= ch.start && currentTime < ch.end
  );
  
  // If there's a next chapter, return its start time
  if (currentIndex >= 0 && currentIndex < chapters.length - 1) {
    return chapters[currentIndex + 1].start;
  }
  
  // Already in last chapter or not found
  return null;
}

/**
 * Helper function to add timeout to a promise
 */
function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage: string
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    ),
  ]);
}

// Guard to prevent multiple simultaneous prepareLibraryItem calls
let preparingPromise: Promise<void> | null = null;

/**
 * Unified function to play/pause a book or start a new listening session.
 * 
 * If the book is the currently playing book, it will toggle play/pause.
 * If the book is different, it will start a new listening session.
 * 
 * @param bookId - The ID of the book to play
 * @param bookInfo - Optional book information (title, author, coverUrl, chapters)
 * @returns Promise that resolves when the operation completes
 */
export async function playBook(
  bookId: string,
  bookInfo?: {
    title?: string;
    author?: string;
    coverUrl?: string;
    chapters?: Array<{ title: string; start: number; end: number }>;
  }
): Promise<void> {
  if (!bookId) {
    console.warn("[playBook] Cannot play: missing bookId");
    return;
  }

  const state = usePlayer.getState();
  const isCurrentlyPlaying = state.book?.id === bookId && state.isPlaying;

  try {
    const { AbsAudioPlayer } = await import("../plugins/capacitor");

    if (isCurrentlyPlaying) {
      // If this is the currently playing book, just toggle play/pause
      await AbsAudioPlayer.playPause();
    } else {
      // Prevent multiple simultaneous prepare calls
      // If already preparing, wait for that to complete first
      if (preparingPromise) {
        console.log("[playBook] Already preparing, waiting for current operation to complete...");
        try {
          await preparingPromise;
        } catch {
          // Ignore errors from previous prepare - we'll try again below
        }
        // After waiting, check if the state has changed (book might now be playing)
        const updatedState = usePlayer.getState();
        if (updatedState.book?.id === bookId) {
          // Book is now loaded, just toggle play/pause if needed
          if (updatedState.isPlaying) {
            return; // Already playing
          }
          await AbsAudioPlayer.playPause();
          return;
        }
      }

      // Start preparing and store the promise
      preparingPromise = (async () => {
        try {
          // Start a new listening session for this book
          // Add timeout to prevent hanging if server doesn't respond (30 seconds)
          const result = await withTimeout(
            AbsAudioPlayer.prepareLibraryItem({
              libraryItemId: bookId,
              playWhenReady: true,
              playbackRate: state.playbackRate || 1,
            }),
            30000, // 30 second timeout
            "Server request timed out. Please check your connection and try again."
          );

          if (result?.error) {
            console.error("[playBook] Failed to prepare playback:", result.error);
            usePlayer.getState().setPlaying(false);
            usePlayer.getState().setLoading(false);
            throw new Error(result.error);
          }

          // Update player state with book information
          const { setBook, setChapters, setLoading } = usePlayer.getState();
          setBook({
            id: bookId,
            title: bookInfo?.title || "Unknown",
            author: bookInfo?.author,
            coverUrl: bookInfo?.coverUrl,
          });

          // Set chapters if available
          if (bookInfo?.chapters) {
            setChapters(bookInfo.chapters);
          }

          // Set loading state - PlayerManager will clear this when playback starts
          setLoading(true);
        } finally {
          // Clear the preparing state
          preparingPromise = null;
        }
      })();

      await preparingPromise;
    }
  } catch (error) {
    // Clear preparing state on error
    preparingPromise = null;
    
    console.error("[playBook] Error playing book:", error);
    usePlayer.getState().setPlaying(false);
    usePlayer.getState().setLoading(false);
    throw error;
  }
}