// Library sort state store (transient UI state)
import { create } from "zustand";

export type SortField =
  | "addedAt"
  | "fileModified"
  | "title"
  | "author"
  | "publishedYear";
export type SortDirection = "asc" | "desc";

// Map user-friendly field names to API format (JavaScript object notation)
export const SORT_FIELD_MAP: Record<SortField, string> = {
  addedAt: "addedAt",
  fileModified: "mtimeMs",
  title: "media.metadata.title",
  author: "media.metadata.authorName",
  publishedYear: "media.metadata.publishedYear",
};

export interface LibrarySortState {
  sortField: SortField;
  sortDesc: number; // 0 for asc, 1 for desc
}

export interface LibrarySortActions {
  setSortField: (field: SortField) => void;
  setSortDirection: (direction: SortDirection) => void;
  toggleSortDirection: () => void;
}

export const useLibrarySort = create<LibrarySortState & LibrarySortActions>()(
  (set) => ({
    sortField: "addedAt",
    sortDesc: 1, // 1 = desc, 0 = asc
    setSortField: (field) => set({ sortField: field }),
    setSortDirection: (direction) =>
      set({ sortDesc: direction === "desc" ? 1 : 0 }),
    toggleSortDirection: () =>
      set((state) => ({ sortDesc: state.sortDesc === 1 ? 0 : 1 })),
  }),
);

// Helper function to get the API sort field value
export function getApiSortField(field: SortField): string {
  return SORT_FIELD_MAP[field];
}

