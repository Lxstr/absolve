// UI state store for transient UI state (no persistence needed)
import { create } from "zustand";

export interface UIState {
  isNavbarVisible: boolean;
  pageTitle: string | null;
}

export interface UIActions {
  setIsNavbarVisible: (visible: boolean) => void;
  setPageTitle: (title: string | null) => void;
}

export const useUI = create<UIState & UIActions>()((set) => ({
  isNavbarVisible: true,
  pageTitle: null,
  setIsNavbarVisible: (isNavbarVisible) => set({ isNavbarVisible }),
  setPageTitle: (pageTitle) => set({ pageTitle }),
}));

