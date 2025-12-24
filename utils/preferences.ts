// Player preferences store with Capacitor Preferences persistence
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

// Available skip values (in seconds), null = disabled
export const SKIP_VALUES = [5, 10, 15, 20, 30, 40, 50, 60] as const;
export type SkipValue = (typeof SKIP_VALUES)[number] | null;

export const formatSkipValue = (value: SkipValue) => {
  if (value === null) return "None";
  return `${value}s`;
};

// Secondary control types
export type SecondaryControlType = "speed" | "timer" | "chapters" | "bookmark";

// Font types
export type FontType = "system" | "hyperlegible" | "source-sans";

export interface PlayerPreferences {
  // Expanded player skip controls
  skipBackward: SkipValue;
  skipForward: SkipValue;
  // Mini player skip controls
  miniSkipBackward: SkipValue;
  miniSkipForward: SkipValue;
  // Display options
  showChapterProgress: boolean;
  showTotalProgress: boolean;
  showCurrentChapter: boolean;
  showTitle: boolean;
  showAuthor: boolean;
  showPlayerTitle: boolean;
  showPlayerAuthor: boolean;
  showNextPreviousButtons: boolean;
  showSecondaryControls: boolean;
  secondaryControlsOnScreen: SecondaryControlType[];
  secondaryControlsInMenu: SecondaryControlType[];
  secondaryControlsPosition: "top" | "bottom";
  einkMode: boolean;
  showBorders: boolean;
  showCards: boolean;
  fontFamily: FontType;
  fontSize: number; // Base font size in pixels (scales all rem-based sizes)
  showTabBarText: boolean; // Show text labels in tab bar (mobile footer)
  minCardSize: number; // Minimum card size in pixels for horizontal book scrolls
  collapseSeries: boolean; // Collapse series into single entries in library view
}

export interface PlayerPreferencesActions {
  setSkipBackward: (value: SkipValue) => void;
  setSkipForward: (value: SkipValue) => void;
  setMiniSkipBackward: (value: SkipValue) => void;
  setMiniSkipForward: (value: SkipValue) => void;
  setShowChapterProgress: (value: boolean) => void;
  setShowTotalProgress: (value: boolean) => void;
  setShowCurrentChapter: (value: boolean) => void;
  setShowTitle: (value: boolean) => void;
  setShowAuthor: (value: boolean) => void;
  setShowPlayerTitle: (value: boolean) => void;
  setShowPlayerAuthor: (value: boolean) => void;
  setShowSecondaryControls: (value: boolean) => void;
  setShowNextPreviousButtons: (value: boolean) => void;
  setSecondaryControlsOnScreen: (value: SecondaryControlType[]) => void;
  setSecondaryControlsInMenu: (value: SecondaryControlType[]) => void;
  setSecondaryControlsPosition: (value: "top" | "bottom") => void;
  setEinkMode: (value: boolean) => void;
  setShowBorders: (value: boolean) => void;
  setShowCards: (value: boolean) => void;
  setFontFamily: (value: FontType) => void;
  setFontSize: (value: number) => void;
  setShowTabBarText: (value: boolean) => void;
  setMinCardSize: (value: number) => void;
  setCollapseSeries: (value: boolean) => void;
}

const defaultPreferences: PlayerPreferences = {
  skipBackward: 30,
  skipForward: 30,
  miniSkipBackward: 30,
  miniSkipForward: null,
  showChapterProgress: true,
  showTotalProgress: true,
  showCurrentChapter: true,
  showNextPreviousButtons: true,
  showTitle: true,
  showAuthor: true,
  showPlayerTitle: true,
  showPlayerAuthor: true,
  showSecondaryControls: false,
  secondaryControlsOnScreen: ["speed", "timer", "chapters", "bookmark"],
  secondaryControlsInMenu: [],
  secondaryControlsPosition: "bottom",
  einkMode: false,
  showBorders: true,
  showCards: false,
  fontFamily: "source-sans",
  fontSize: 16, // Default 16px (18px on mobile via CSS media query)
  showTabBarText: true, // Show text labels in tab bar by default
  minCardSize: 120, // Default minimum card size in pixels
  collapseSeries: false, // Don't collapse series by default
};

export const usePlayerPreferences = create<PlayerPreferences & PlayerPreferencesActions>()(
  persist(
    (set) => ({
      ...defaultPreferences,
      setSkipBackward: (skipBackward) => set({ skipBackward }),
      setSkipForward: (skipForward) => set({ skipForward }),
      setMiniSkipBackward: (miniSkipBackward) => set({ miniSkipBackward }),
      setMiniSkipForward: (miniSkipForward) => set({ miniSkipForward }),
      setShowChapterProgress: (showChapterProgress) => set({ showChapterProgress }),
      setShowTotalProgress: (showTotalProgress) => set({ showTotalProgress }),
      setShowCurrentChapter: (showCurrentChapter) => set({ showCurrentChapter }),
      setShowTitle: (showTitle) => set({ showTitle }),
      setShowAuthor: (showAuthor) => set({ showAuthor }),
      setShowPlayerTitle: (showPlayerTitle) => set({ showPlayerTitle }),
      setShowPlayerAuthor: (showPlayerAuthor) => set({ showPlayerAuthor }),
      setShowSecondaryControls: (showSecondaryControls) => set({ showSecondaryControls }),
      setShowNextPreviousButtons: (showNextPreviousButtons) => set({ showNextPreviousButtons }),
      setSecondaryControlsOnScreen: (secondaryControlsOnScreen) => set({ secondaryControlsOnScreen }),
      setSecondaryControlsInMenu: (secondaryControlsInMenu) => set({ secondaryControlsInMenu }),
      setSecondaryControlsPosition: (secondaryControlsPosition) => set({ secondaryControlsPosition }),
      setEinkMode: (einkMode) => set({ einkMode }),
      setShowBorders: (showBorders) => set({ showBorders }),
      setShowCards: (showCards) => set({ showCards }),
      setFontFamily: (fontFamily) => set({ fontFamily }),
      setFontSize: (fontSize) => set({ fontSize }),
      setShowTabBarText: (showTabBarText) => set({ showTabBarText }),
      setMinCardSize: (minCardSize) => set({ minCardSize }),
      setCollapseSeries: (collapseSeries) => set({ collapseSeries }),
    }),
    {
      name: "absolve-player-preferences",
      storage: createJSONStorage(() => capacitorStorage),
    },
  ),
);
