import { Container, Box, Text } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { usePageContext } from "vike-react/usePageContext";
import { useSession } from "../../../utils/session";
import { usePullToRefresh } from "../../../utils/pullToRefresh";
import { useState, useMemo, useEffect, useRef } from "react";
import { useUI } from "../../../utils/ui";
import type { Book } from "../../../utils/types";
import { usePlayerPreferences } from "../../../utils/preferences";
import { getApiSortField, type SortField } from "../../../utils/librarySort";
import { VerticalBookGrid } from "../../../components/vertical-book-grid/VerticalBookGrid";

const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

// Grid calculation constants
const GRID_PADDING = 32; // Container padding (16px * 2)
const GRID_GAP = 16; // md spacing between cards
const NAVBAR_WIDTH = 150; // Navbar width on desktop
const DESKTOP_BREAKPOINT = 640; // "sm" breakpoint
const MIN_COLS = 2;
const MAX_COLS = 10;

// Calculate available width from window (cached)
function getEstimatedAvailableWidth(): number {
  if (typeof window === "undefined") return 0;
  const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
  const navbarWidth = isDesktop ? NAVBAR_WIDTH : 0;
  return window.innerWidth - navbarWidth - GRID_PADDING;
}

// Calculate grid columns from available width and card size
function calculateGridCols(availableWidth: number, minCardSize: number): number {
  const cols = Math.floor((availableWidth + GRID_GAP) / (minCardSize + GRID_GAP));
  return Math.max(MIN_COLS, Math.min(cols, MAX_COLS));
}

// Query keys
const queryKeys = {
  series: (seriesId: string) => ["absplayer", "series", seriesId] as const,
  books: (
    username: string | null,
    endpoint: string,
    sort: string,
    desc: number,
    filter: string,
    limit: number,
    collapseSeries: boolean,
  ) =>
    [
      "absplayer",
      "books",
      username,
      endpoint,
      sort,
      desc,
      filter,
      limit,
      collapseSeries,
    ] as const,
};

// Fetch series details
async function fetchSeriesDetails({
  seriesId,
  token,
}: {
  seriesId: string;
  token: string;
}): Promise<{
  id: string;
  name: string;
  nameIgnorePrefix?: string;
  description?: string;
  numBooks?: number;
}> {
  const { authenticatedHttp } = await import("../../../utils/http");
  const seriesUrl = `/api/libraries/${LIBRARY_ID}/series`;

  const response = await authenticatedHttp.get<{
    results?: Array<{
      id: string;
      name: string;
      nameIgnorePrefix?: string;
      description?: string;
      numBooks?: number;
    }>;
  }>(seriesUrl, token, {
    params: {
      minified: "1",
      limit: "10000",
    },
  });

  const series = response.data.results?.find((s) => s.id === seriesId);
  if (!series) {
    throw new Error("Series not found");
  }

  return series;
}

// Books query function with ETag support (reused from library page)
async function fetchBooks({
  pageParam = 0,
  token,
  limit = 20,
  etag,
  sortField,
  sortDesc,
  filter,
  endpoint,
  selection = "results",
  collapseSeries = false,
}: {
  pageParam?: number;
  token: string;
  limit?: number;
  etag?: string;
  sortField?: SortField | string;
  sortDesc?: number;
  filter?: string;
  endpoint?: string;
  selection?: string;
  collapseSeries?: boolean;
}): Promise<{
  books: Book[];
  total: number;
  nextPage: number | null;
  etag?: string;
} | null> {
  const { authenticatedHttp } = await import("../../../utils/http");
  const booksUrl = `/api/${endpoint}`;

  const headers: Record<string, string> = {};
  if (etag) {
    headers["If-None-Match"] = etag;
  }

  // Use sortField directly if it's a string (for sequence), otherwise convert via getApiSortField
  const apiSortField =
    typeof sortField === "string"
      ? sortField
      : sortField
        ? getApiSortField(sortField as SortField)
        : "";

  const params: Record<string, string> = {
    limit: limit.toString(),
    page: pageParam.toString(),
    expanded: "1",
    minified: "1",
    sort: apiSortField,
    desc: (sortDesc || 0).toString(),
  };

  if (filter) {
    params.filter = filter;
  }

  if (collapseSeries) {
    params.collapseseries = "1";
  }

  const response = await authenticatedHttp.get<{
    results?: Array<{
      id: string;
      updatedAt?: string;
      media?: {
        metadata?: {
          title?: string;
          authorName?: string;
          authors?: Array<{ name?: string }>;
          publishedYear?: string;
        };
      };
      title?: string;
      userMediaProgress?: {
        id: string;
        libraryItemId: string;
        episodeId: string | null;
        duration: number;
        progress: number;
        currentTime: number;
        isFinished: boolean;
        hideFromContinueListening?: boolean;
        lastUpdate: number;
        startedAt: number;
        finishedAt: number | null;
      };
    }>;
    total?: number;
  }>(booksUrl, token, {
    params,
    headers,
  });

  if (response.status === 304) {
    return null;
  }

  const data = response.data;
  const responseEtag =
    response.headers?.["etag"] || response.headers?.["ETag"] || undefined;

  const items =
    ((data as Record<string, unknown>)?.[selection] as typeof data.results) ||
    [];

  type LibraryItem = {
    id: string;
    updatedAt?: string;
    media?: {
      metadata?: {
        title?: string;
        authorName?: string;
        authors?: Array<{ name?: string }>;
        publishedYear?: string;
      };
    };
    title?: string;
    userMediaProgress?: {
      id: string;
      libraryItemId: string;
      episodeId: string | null;
      duration: number;
      progress: number;
      currentTime: number;
      isFinished: boolean;
      hideFromContinueListening?: boolean;
      lastUpdate: number;
      startedAt: number;
      finishedAt: number | null;
    };
  };

  const books = items.map((item: LibraryItem) => ({
    id: item.id,
    title: item.media?.metadata?.title || item.title || "Unknown Title",
    author:
      item.media?.metadata?.authorName ||
      item.media?.metadata?.authors?.[0]?.name,
    publishedYear: item.media?.metadata?.publishedYear,
    coverUrl: item.id ? `/api/items/${item.id}/cover` : undefined,
    updatedAt: item.updatedAt,
    userMediaProgress: item.userMediaProgress,
  }));

  const total = data.total || items.length;
  const hasMore = (pageParam + 1) * limit < total;
  const nextPage = hasMore ? pageParam + 1 : null;

  return { books, total, nextPage, etag: responseEtag };
}

export default function Page() {
  const pageContext = usePageContext();
  const seriesId = pageContext.routeParams?.id;
  const { token, username } = useSession();
  const queryClient = useQueryClient();
  // Always sort by sequence for series pages
  const sortField = "sequence";
  const sortDesc = 0; // ascending
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const pageSize = 20;
  const endpoint = `libraries/${LIBRARY_ID}/items`;
  const minCardSize = usePlayerPreferences((s) => s.minCardSize);
  const { ref: containerRef, width: containerWidth } = useElementSize();
  
  // Cache estimated window width to avoid recalculating on every render
  const estimatedWidthRef = useRef<number | null>(null);
  
  useEffect(() => {
    // Update cached estimate on mount and window resize
    estimatedWidthRef.current = getEstimatedAvailableWidth();
    
    const handleResize = () => {
      estimatedWidthRef.current = getEstimatedAvailableWidth();
    };
    
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Calculate grid columns based on minCardSize and available width
  // Memoized with stable calculation function
  const gridCols = useMemo(() => {
    // Use measured width if available, otherwise use cached estimate
    const availableWidth = containerWidth && containerWidth > 0
      ? containerWidth - GRID_PADDING
      : estimatedWidthRef.current ?? getEstimatedAvailableWidth();

    if (availableWidth <= 0) {
      return 3; // SSR or invalid width fallback
    }

    return calculateGridCols(availableWidth, minCardSize);
  }, [minCardSize, containerWidth]);

  // Build filter string for series
  const filterString = useMemo(() => {
    if (!seriesId) return "";
    const encoded = btoa(seriesId);
    return `series.${encoded}`;
  }, [seriesId]);

  // Listen for pull-to-refresh
  usePullToRefresh([
    ["absplayer", "series", seriesId || ""],
    ["absplayer", "books"],
  ]);

  // Fetch series details
  const {
    data: series,
    isLoading: isLoadingSeries,
    error: seriesError,
  } = useQuery({
    queryKey: queryKeys.series(seriesId || ""),
    queryFn: async () => {
      if (!token) throw new Error("No token available");
      if (!seriesId) throw new Error("Series ID is required");
      return fetchSeriesDetails({ seriesId, token });
    },
    enabled: !!seriesId && !!token,
    retry: 2,
  });

  const setPageTitle = useUI((state) => state.setPageTitle);

  // Set page title when series data is loaded
  useEffect(() => {
    if (series?.name) {
      setPageTitle(series.name);
    } else {
      setPageTitle(null);
    }
    return () => {
      setPageTitle(null);
    };
  }, [series?.name, setPageTitle]);

  // Infinite query for books in series
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: isLoadingBooks,
    error: booksError,
  } = useInfiniteQuery<{
    books: Book[];
    total: number;
    nextPage: number | null;
    etag?: string;
  }>({
    queryKey: queryKeys.books(
      username,
      endpoint,
      sortField,
      sortDesc,
      filterString,
      pageSize,
      false, // Don't collapse series on series page
    ),
    enabled: !!token && !!seriesId,
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    queryFn: async ({ pageParam }) => {
      if (!token) throw new Error("No token available");

      const queryData = queryClient.getQueryData<{
        pages: Array<{
          books: Book[];
          total: number;
          nextPage: number | null;
          etag?: string;
        }>;
      }>(
        queryKeys.books(
          username,
          endpoint,
          sortField,
          sortDesc,
          filterString,
          pageSize,
          false,
        ),
      );

      const etag = queryData?.pages?.[pageParam as number]?.etag;
      const cachedPage = queryData?.pages?.[pageParam as number];

      const result = await fetchBooks({
        pageParam: pageParam as number,
        token,
        etag,
        limit: pageSize,
        sortField,
        sortDesc,
        filter: filterString || undefined,
        endpoint,
        selection: "results",
        collapseSeries: false,
      });

      if (result === null) {
        if (cachedPage) {
          return cachedPage;
        }
        return (await fetchBooks({
          pageParam: pageParam as number,
          token,
          limit: pageSize,
          sortField,
          sortDesc,
          filter: filterString || undefined,
          endpoint,
          selection: "results",
          collapseSeries: false,
        })) as {
          books: Book[];
          total: number;
          nextPage: number | null;
          etag?: string;
        };
      }

      return result;
    },
  });

  // Flatten all pages into a single array of books
  const books =
    data?.pages.flatMap((page: { books: Book[] }) => page.books) ?? [];

  const isLoading = isLoadingSeries || isLoadingBooks;

  if (!token) {
    return (
      <Container className="mx-auto max-w-full! px-4! py-8!">
        <Box>Please log in to view series.</Box>
      </Container>
    );
  }

  if (seriesError || booksError) {
    return (
      <Container className="mx-auto max-w-full! px-4! py-8!">
        <Box>
          {seriesError instanceof Error
            ? seriesError.message
            : booksError instanceof Error
              ? booksError.message
              : "Error loading series. Please try again."}
        </Box>
      </Container>
    );
  }

  return (
    <Container ref={containerRef} className="mx-auto max-w-full! px-4! py-4!">
      {/* Series Description (if available) */}
      {series?.description && (
        <Box mb="md">
          <Text c="dimmed" size="sm">
            {series.description}
          </Text>
        </Box>
      )}

      {/* Books Grid */}
      <VerticalBookGrid
        books={books}
        isLoading={isLoading}
        gridCols={gridCols}
        minCardSize={minCardSize}
        openMenuId={openMenuId}
        onMenuChange={(opened, bookId) => {
          setOpenMenuId(opened ? bookId : null);
        }}
        hasNextPage={hasNextPage ?? false}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={fetchNextPage}
      />
    </Container>
  );
}
