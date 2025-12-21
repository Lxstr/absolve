import { create } from "zustand";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

// ============================================================================
// Pull-to-Refresh Store (Zustand)
// ============================================================================

export type PullToRefreshState = {
  refreshTrigger: number; // Timestamp to trigger refresh
};

export type PullToRefreshActions = {
  triggerRefresh: () => void;
};

export type PullToRefreshStore = PullToRefreshState & PullToRefreshActions;

export const usePullToRefreshStore = create<PullToRefreshStore>((set) => ({
  refreshTrigger: 0,
  triggerRefresh: () => set({ refreshTrigger: Date.now() }),
}));

// ============================================================================
// Hook to listen for pull-to-refresh and invalidate queries
// ============================================================================

/**
 * Hook to listen for pull-to-refresh events and invalidate specific queries
 * @param queryKeys - Array of query keys or query key prefixes to invalidate
 * @param onRefresh - Optional callback to run when refresh is triggered
 */
export function usePullToRefresh(
  queryKeys?: Array<string | readonly unknown[]>,
  onRefresh?: () => void | Promise<void>,
) {
  const queryClient = useQueryClient();
  const refreshTrigger = usePullToRefreshStore((state) => state.refreshTrigger);

  useEffect(() => {
    if (refreshTrigger === 0) return; // Skip initial mount

    const handleRefresh = async () => {
      // If specific query keys are provided, invalidate only those
      if (queryKeys && queryKeys.length > 0) {
        for (const key of queryKeys) {
          // Handle both string prefixes and full query key arrays
          if (typeof key === "string") {
            await queryClient.invalidateQueries({ queryKey: [key] });
          } else {
            await queryClient.invalidateQueries({ queryKey: key });
          }
        }
      } else {
        // If no keys provided, invalidate all queries (fallback behavior)
        await queryClient.invalidateQueries();
      }

      // Run custom refresh callback if provided
      if (onRefresh) {
        await onRefresh();
      }
    };

    handleRefresh();
  }, [refreshTrigger, queryClient, queryKeys, onRefresh]);
}

