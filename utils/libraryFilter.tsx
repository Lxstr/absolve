// Library filter state store (transient UI state)
import { create } from "zustand";

export interface LibraryFilterState {
  authorId: string | null;
  seriesId: string | null;
  collectionId: string | null;
  narrator: string | null;
  publisher: string | null;
  tag: string | null;
  genre: string | null;
  language: string | null;
  progress: string | null;
}

export interface LibraryFilterActions {
  setAuthorId: (id: string | null) => void;
  setSeriesId: (id: string | null) => void;
  setCollectionId: (id: string | null) => void;
  setNarrator: (value: string | null) => void;
  setPublisher: (value: string | null) => void;
  setTag: (value: string | null) => void;
  setGenre: (value: string | null) => void;
  setLanguage: (value: string | null) => void;
  setProgress: (value: string | null) => void;
  clearFilters: () => void;
}

// Helper to clear all filters except the one being set
const clearAllExcept = (
  set: (state: Partial<LibraryFilterState>) => void,
  keepKey: keyof LibraryFilterState,
  value: string | null,
) => {
  const clearedState: Partial<LibraryFilterState> = {
    authorId: null,
    seriesId: null,
    collectionId: null,
    narrator: null,
    publisher: null,
    tag: null,
    genre: null,
    language: null,
    progress: null,
  };
  clearedState[keepKey] = value;
  set(clearedState);
};

export const useLibraryFilter = create<
  LibraryFilterState & LibraryFilterActions
>()((set) => ({
  authorId: null,
  seriesId: null,
  collectionId: null,
  narrator: null,
  publisher: null,
  tag: null,
  genre: null,
  language: null,
  progress: null,
  setAuthorId: (id) => clearAllExcept(set, "authorId", id),
  setSeriesId: (id) => clearAllExcept(set, "seriesId", id),
  setCollectionId: (id) => clearAllExcept(set, "collectionId", id),
  setNarrator: (value) => clearAllExcept(set, "narrator", value),
  setPublisher: (value) => clearAllExcept(set, "publisher", value),
  setTag: (value) => clearAllExcept(set, "tag", value),
  setGenre: (value) => clearAllExcept(set, "genre", value),
  setLanguage: (value) => clearAllExcept(set, "language", value),
  setProgress: (value) => clearAllExcept(set, "progress", value),
  clearFilters: () =>
    set({
      authorId: null,
      seriesId: null,
      collectionId: null,
      narrator: null,
      publisher: null,
      tag: null,
      genre: null,
      language: null,
      progress: null,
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

  if (filters.narrator) {
    // Narrator ID from API is already URL-encoded, use it directly
    filterParts.push(`narrators.${filters.narrator}`);
  }

  if (filters.publisher) {
    const encoded = btoa(filters.publisher);
    filterParts.push(`publisher.${encoded}`);
  }

  if (filters.tag) {
    const encoded = btoa(filters.tag);
    filterParts.push(`tags.${encoded}`);
  }

  if (filters.genre) {
    const encoded = btoa(filters.genre);
    filterParts.push(`genres.${encoded}`);
  }

  if (filters.language) {
    const encoded = btoa(filters.language);
    filterParts.push(`language.${encoded}`);
  }

  if (filters.progress) {
    // Progress filter: "not-started", "in-progress", "finished"
    filterParts.push(`progress.${filters.progress}`);
  }

  return filterParts.join(",");
}

