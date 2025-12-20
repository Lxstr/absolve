// UI state store for transient UI state (no persistence needed)
import { create } from "zustand";

export interface UIState {
  isNavbarVisible: boolean;
}

export interface UIActions {
  setIsNavbarVisible: (visible: boolean) => void;
}

export const useUI = create<UIState & UIActions>()((set) => ({
  isNavbarVisible: true,
  setIsNavbarVisible: (isNavbarVisible) => set({ isNavbarVisible }),
}));
