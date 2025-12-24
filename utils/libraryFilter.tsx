// Library filter state store (transient UI state)
import { create } from "zustand";

export interface LibraryFilterState {
  authorId: string | null;
  seriesId: string | null;
  collectionId: string | null;
  collapseSeries: boolean;
}

export interface LibraryFilterActions {
  setAuthorId: (id: string | null) => void;
  setSeriesId: (id: string | null) => void;
  setCollectionId: (id: string | null) => void;
  setCollapseSeries: (collapse: boolean) => void;
  clearFilters: () => void;
}

export const useLibraryFilter = create<
  LibraryFilterState & LibraryFilterActions
>()((set) => ({
  authorId: null,
  seriesId: null,
  collectionId: null,
  collapseSeries: false,
  setAuthorId: (id) => set({ authorId: id }),
  setSeriesId: (id) => set({ seriesId: id }),
  setCollectionId: (id) => set({ collectionId: id }),
  setCollapseSeries: (collapse) => set({ collapseSeries: collapse }),
  clearFilters: () =>
    set({
      authorId: null,
      seriesId: null,
      collectionId: null,
      collapseSeries: false,
    }),
}));

// Helper function to build API filter string
export function getApiFilterString(filters: LibraryFilterState): string {
  const filterParts: string[] = [];

  if (filters.authorId) {
    // Base64 encode the author ID as per API pattern
    const encoded = btoa(filters.authorId);
    filterParts.push(`authors.${encoded}`);
  }

  if (filters.seriesId) {
    const encoded = btoa(filters.seriesId);
    filterParts.push(`series.${encoded}`);
  }

  if (filters.collectionId) {
    const encoded = btoa(filters.collectionId);
    filterParts.push(`collections.${encoded}`);
  }

  return filterParts.join(",");
}

