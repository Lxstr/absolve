// Player store for global playback state
import { create } from "zustand";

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

export const usePlayer = create<PlayerState & PlayerActions>((set) => ({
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
}));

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
