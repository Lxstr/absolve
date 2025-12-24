import { BookCard } from "../../components/book-card/BookCard";
import { Container, SimpleGrid, Box, Skeleton } from "@mantine/core";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { useSession } from "../../utils/session";
import { usePullToRefresh } from "../../utils/pullToRefresh";
import { useState, useEffect, useRef, useMemo } from "react";
import type { Book } from "../../utils/types";
import { usePlayerPreferences } from "../../utils/preferences";
import {
  useLibrarySort,
  getApiSortField,
  type SortField,
} from "../../utils/librarySort";
import {
  useLibraryFilter,
  getApiFilterString,
} from "../../utils/libraryFilter";

const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

// Query keys
const queryKeys = {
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

// Books query function with ETag support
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
  sortField?: SortField;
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
  const { authenticatedHttp } = await import("../../utils/http");
  const booksUrl = `/api/${endpoint}`;

  const headers: Record<string, string> = {};
  // Add If-None-Match header if we have an ETag (conditional request)
  if (etag) {
    headers["If-None-Match"] = etag;
  }

  // Convert user-friendly sort field to API format
  const apiSortField = sortField ? getApiSortField(sortField as SortField) : "";

  const params: Record<string, string> = {
    limit: limit.toString(),
    page: pageParam.toString(),
    expanded: "1",
    minified: "1",
    sort: apiSortField,
    desc: (sortDesc || 0).toString(),
  };

  // Add filter parameter if provided
  if (filter) {
    params.filter = filter;
  }

  // Add collapseSeries parameter if enabled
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
      collapsedSeries?: {
        id: string;
        name: string;
        nameIgnorePrefix?: string;
        sequence?: string | null;
        numBooks?: number;
        libraryItemIds?: string[];
      };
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

  // Handle 304 Not Modified - return null to signal "use cached data"
  if (response.status === 304) {
    return null;
  }

  const data = response.data;
  const responseEtag =
    response.headers?.["etag"] || response.headers?.["ETag"] || undefined;

  // Use dynamic property access: "results" for library items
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
    collapsedSeries?: {
      id: string;
      name: string;
      nameIgnorePrefix?: string;
      sequence?: string | null;
      numBooks?: number;
      libraryItemIds?: string[];
    };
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

  const books = items.map((item: LibraryItem) => {
    // Handle collapsed series - use series name and ID
    if (item.collapsedSeries) {
      // Use the first book's cover from the series
      const firstBookId = item.collapsedSeries.libraryItemIds?.[0] || item.id;
      return {
        id: item.collapsedSeries.id,
        title: item.collapsedSeries.name,
        author: undefined,
        publishedYear: undefined,
        coverUrl: firstBookId ? `/api/items/${firstBookId}/cover` : undefined,
        updatedAt: item.updatedAt,
        userMediaProgress: item.userMediaProgress,
        isCollapsedSeries: true,
        numBooks:
          item.collapsedSeries.numBooks ||
          item.collapsedSeries.libraryItemIds?.length ||
          0,
      };
    }
    // Regular book item
    return {
      id: item.id,
      title: item.media?.metadata?.title || item.title || "Unknown Title",
      author:
        item.media?.metadata?.authorName ||
        item.media?.metadata?.authors?.[0]?.name,
      publishedYear: item.media?.metadata?.publishedYear,
      coverUrl: item.id ? `/api/items/${item.id}/cover` : undefined,
      updatedAt: item.updatedAt,
      userMediaProgress: item.userMediaProgress,
    };
  });

  const total = data.total || items.length;
  const hasMore = (pageParam + 1) * limit < total;
  const nextPage = hasMore ? pageParam + 1 : null;

  return { books, total, nextPage, etag: responseEtag };
}

export default function Page() {
  const { token, username } = useSession();
  const queryClient = useQueryClient();
  const { sortField, sortDesc } = useLibrarySort();
  const filters = useLibraryFilter();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const observerTargetRef = useRef<HTMLDivElement>(null);
  const pageSize = 20;
  const endpoint = `libraries/${LIBRARY_ID}/items`;
  const minCardSize = usePlayerPreferences((s) => s.minCardSize);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);

  // Measure container width for accurate grid calculation
  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
      } else {
        // Fallback to window width if container not ready
        setContainerWidth(window.innerWidth);
      }
    };

    updateWidth();
    window.addEventListener("resize", updateWidth);

    // Use ResizeObserver if available for more accurate measurements
    let resizeObserver: ResizeObserver | null = null;
    if (containerRef.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        updateWidth();
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener("resize", updateWidth);
      if (resizeObserver && containerRef.current) {
        resizeObserver.unobserve(containerRef.current);
      }
    };
  }, []);

  // Calculate grid columns based on minCardSize and available width
  // Account for padding (md = 16px on each side = 32px total) and gap (md = 16px between cards)
  const gridCols = useMemo(() => {
    if (containerWidth === null) {
      // Default fallback while measuring
      return 3;
    }

    // Account for navbar on desktop (150px) and padding
    const isDesktop = containerWidth >= 768;
    const navbarWidth = isDesktop ? 150 : 0;
    const padding = 32; // Container padding (16px * 2)
    const gap = 16; // md spacing between cards

    // Calculate usable width
    const usableWidth = containerWidth - navbarWidth - padding;

    // Calculate how many cards fit: (width - gaps) / (cardSize + gap)
    // For n cards: n * cardSize + (n-1) * gap <= usableWidth
    // Solving: n <= (usableWidth + gap) / (cardSize + gap)
    const cols = Math.floor((usableWidth + gap) / (minCardSize + gap));

    // Ensure minimum of 2 columns and maximum reasonable limit
    return Math.max(2, Math.min(cols, 10));
  }, [minCardSize, containerWidth]);

  // Build filter string for API
  const filterString = getApiFilterString(filters);

  // Listen for pull-to-refresh and invalidate book-related queries
  usePullToRefresh([
    // Invalidate all book queries
    ["absplayer", "books"],
  ]);

  // Infinite query for books with conditional requests (ETag support)
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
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
      filters.collapseSeries,
    ),
    enabled: !!token,
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    queryFn: async ({ pageParam }) => {
      if (!token) throw new Error("No token available");

      // Get cached data for ETag and fallback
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
          filters.collapseSeries,
        ),
      );

      // Get the ETag for THIS specific page (if it exists in cache)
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
        collapseSeries: filters.collapseSeries,
      });

      // If 304 Not Modified (null returned), use cached data
      if (result === null) {
        if (cachedPage) {
          return cachedPage;
        }
        // No cached data, shouldn't happen but fetch without ETag
        return (await fetchBooks({
          pageParam: pageParam as number,
          token,
          limit: pageSize,
          sortField,
          sortDesc,
          filter: filterString || undefined,
          endpoint,
          selection: "results",
          collapseSeries: filters.collapseSeries,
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

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      {
        rootMargin: "200px", // Start loading before reaching the bottom
      },
    );

    const currentTarget = observerTargetRef.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (!token) {
    return (
      <Container className="mx-auto max-w-full! px-4! py-8!">
        <Box>Please log in to view your library.</Box>
      </Container>
    );
  }

  if (booksError) {
    return (
      <Container className="mx-auto max-w-full! px-4! py-8!">
        <Box>Error loading books. Please try again.</Box>
      </Container>
    );
  }

  return (
    <Container ref={containerRef} className="mx-auto max-w-full! px-4! py-4!">
      {isLoading && books.length === 0 ? (
        <SimpleGrid cols={gridCols} spacing="md">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton
              key={`loading-skeleton-${Date.now()}-${i}`}
              height={minCardSize}
              radius="md"
            />
          ))}
        </SimpleGrid>
      ) : (
        <>
          <SimpleGrid cols={gridCols} spacing="md">
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                height={minCardSize}
                onClick={() => navigate(`/book/${book.id}`)}
                menuOpened={openMenuId === book.id}
                onMenuChange={(opened) => {
                  setOpenMenuId(opened ? book.id : null);
                }}
              />
            ))}
            {/* Observer target for infinite scroll */}
            {hasNextPage && (
              <>
                <div
                  ref={observerTargetRef}
                  style={{ minWidth: "1px", height: "1px" }}
                />
                {isFetchingNextPage &&
                  Array.from({ length: 6 }, (_, i) => (
                    <Skeleton
                      key={`next-page-skeleton-${Date.now()}-${i}`}
                      height={minCardSize}
                      radius="md"
                    />
                  ))}
              </>
            )}
          </SimpleGrid>
          {books.length === 0 && !isLoading && (
            <Box py="xl" ta="center">
              No books found in your library.
            </Box>
          )}
        </>
      )}
    </Container>
  );
}
