import type { Book, UserMediaProgress } from "../../utils/types.js";
import { Text, Title, Alert, Box } from "@mantine/core";
import { BookCard } from "../../components/book-card/BookCard.js";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { useSession, useAuthModal, useHasHydrated } from "../../utils/session";
import { notifications } from "@mantine/notifications";
import { usePlayerPreferences } from "../../utils/preferences";

// Query keys specific to this page
// Note: username is added at component level since it's reactive
const queryKeys = {
  books: (
    username: string | null,
    endpoint: string,
    sort: string,
    desc: number,
    limit: number,
  ) => ["absplayer", "books", username, endpoint, sort, desc, limit] as const,
  personalized: (
    username: string | null,
    libraryId: string,
    pageSize: number,
  ) => ["absplayer", "personalized", username, libraryId, pageSize] as const,
};

// Books query function with ETag support
async function fetchBooks({
  pageParam = 0,
  token,
  limit = 10,
  etag,
  sortField,
  sortDesc,
  endpoint,
  selection = "results",
}: {
  pageParam?: number;
  token: string;
  limit?: number;
  etag?: string;
  sortField?: string;
  sortDesc?: number;
  endpoint?: string;
  selection?: string;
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
    }>;
    total?: number;
  }>(booksUrl, token, {
    params: {
      limit: limit.toString(),
      page: pageParam.toString(),
      expanded: "1",
      minified: "1",
      sort: sortField || "",
      desc: (sortDesc || 0).toString(),
    },
    headers,
  });

  // Handle 304 Not Modified - return null to signal "use cached data"
  if (response.status === 304) {
    return null;
  }

  const data = response.data;
  const responseEtag =
    response.headers?.["etag"] || response.headers?.["ETag"] || undefined;
  console.log("[absplayer] API Response:", data);
  // Use dynamic property access: "results" for library items, "libraryItems" for in-progress
  const items =
    ((data as Record<string, unknown>)?.[selection] as typeof data.results) ||
    [];
  console.log("[absplayer] Items:", items);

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
    userMediaProgress?: UserMediaProgress;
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

// Generic personalized shelf fetcher with ETag support
async function fetchPersonalizedShelf(
  libraryId: string,
  shelfId: string,
  token: string,
  limit: number,
  etag?: string,
): Promise<{ books: Book[]; etag?: string } | null> {
  const { authenticatedHttp } = await import("../../utils/http");

  const headers: Record<string, string> = {};
  // Add If-None-Match header if we have an ETag (conditional request)
  if (etag) {
    headers["If-None-Match"] = etag;
  }

  const response = await authenticatedHttp.get<
    Array<{
      id?: string;
      type?: "book" | "series" | "authors";
      entities?: Array<{
        id?: string;
        title?: string;
        updatedAt?: string;
        media?: {
          metadata?: {
            title?: string;
            authorName?: string;
            authors?: Array<{ name?: string }>;
            publishedYear?: string;
          };
        };
        books?: Array<{
          id?: string;
          updatedAt?: string;
          media?: {
            metadata?: {
              title?: string;
              authorName?: string;
              authors?: Array<{ name?: string }>;
              publishedYear?: string;
            };
          };
        }>;
      }>;
    }>
  >(`/api/libraries/${libraryId}/personalized`, token, {
    params: { limit: limit.toString() },
    headers,
  });

  // Handle 304 Not Modified - throw error so React Query keeps using cached data
  if (response.status === 304) {
    const error = new Error("304_NOT_MODIFIED") as Error & { status?: number };
    error.status = 304;
    throw error;
  }

  const responseEtag =
    response.headers?.["etag"] || response.headers?.["ETag"] || undefined;

  const shelves = response.data ?? [];

  // Log discover section data specifically
  if (shelfId === "discover") {
    console.log(`[Discover Section] Full API Response:`, {
      libraryId,
      shelfId,
      responseStatus: response.status,
      responseHeaders: response.headers,
      allShelves: shelves,
      discoverShelf: shelves.find((shelf) => shelf?.id === shelfId),
    });
  }

  const targetShelf = shelves.find((shelf) => shelf?.id === shelfId);
  if (!targetShelf) {
    console.warn(
      `[fetchPersonalizedShelf] Shelf "${shelfId}" not found. Available shelves:`,
      shelves.map((s) => s?.id),
    );
    return { books: [], etag: responseEtag };
  }

  const shelfType = targetShelf.type || "book";
  const entities = (targetShelf?.entities ?? []).slice(0, limit);

  // Log the entities/books data for discover section
  if (shelfId === "discover") {
    console.log(`[Discover Section] Entities/Books Data:`, {
      totalEntities: targetShelf?.entities?.length ?? 0,
      entitiesAfterLimit: entities.length,
      limit: limit,
      entities: entities,
      rawEntities: targetShelf?.entities,
    });
  }

  // Handle different shelf types
  let books: Book[] = [];

  if (shelfType === "series") {
    // For series shelves, extract books from each series entity's books array
    const allBooks: Book[] = [];
    for (const seriesEntity of entities) {
      const seriesBooks = (seriesEntity.books ?? []).map((book) => ({
        id: book.id!,
        title: book.media?.metadata?.title || "Unknown Title",
        author:
          book.media?.metadata?.authorName ||
          book.media?.metadata?.authors?.[0]?.name ||
          undefined,
        publishedYear: book.media?.metadata?.publishedYear,
        coverUrl: book.id ? `/api/items/${book.id}/cover` : undefined,
        updatedAt: book.updatedAt,
      }));
      allBooks.push(...seriesBooks);
    }
    books = allBooks.slice(0, limit);
  } else {
    // For book-type shelves, entities are books directly
    books = entities
      .filter((item) => item.id)
      .map((item) => ({
        id: item.id!,
        title: item.media?.metadata?.title || item.title || "Unknown Title",
        author:
          item.media?.metadata?.authorName ||
          item.media?.metadata?.authors?.[0]?.name ||
          undefined,
        publishedYear: item.media?.metadata?.publishedYear,
        coverUrl: item.id ? `/api/items/${item.id}/cover` : undefined,
        updatedAt: item.updatedAt,
      }));
  }

  // Return books with ETag for caching
  return { books, etag: responseEtag };
}

export default function HorizontalBookScroll({
  endpoint,
  sortField,
  sortDesc,
  selection = "results",
  title,
  mode = "default",
  libraryId,
  shelfId,
  pageSize = 10,
}: {
  sortField: string;
  sortDesc: number;
  endpoint: string;
  selection?: string;
  title: string;
  mode?: "default" | "personalized";
  libraryId?: string;
  shelfId?: string;
  pageSize?: number;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const observerTargetRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const hasRestoredScrollRef = useRef(false);
  // Track which book card menu is currently open (by book ID)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Get token and username from Zustand store (reactive)
  const token = useSession((s) => s.token);
  const username = useSession((s) => s.username);
  const hasHydrated = useHasHydrated();
  const { openLogin } = useAuthModal();
  const minCardSize = usePlayerPreferences((s) => s.minCardSize);

  // Open login modal if no token (only after hydration from localStorage)
  useEffect(() => {
    if (hasHydrated && !token) {
      openLogin();
    }
  }, [hasHydrated, token, openLogin]);

  const isPersonalized = mode === "personalized";

  // Use a unique key per shelf/list so different rows don't clobber each other
  const scrollKey = useMemo(() => {
    if (isPersonalized) {
      const lib = libraryId ?? "unknown-library";
      const shelf = shelfId ?? "default-shelf";
      return `horizontal-scroll-${mode}-${lib}-${shelf}`;
    }
    return `horizontal-scroll-${endpoint}-${sortField}-${sortDesc}-${pageSize}`;
  }, [
    endpoint,
    isPersonalized,
    libraryId,
    mode,
    pageSize,
    shelfId,
    sortDesc,
    sortField,
  ]);

  // Reset restore flag when the key changes (different shelf/list)
  useEffect(() => {
    hasRestoredScrollRef.current = false;
  }, [scrollKey]);

  // Personalized shelf uses single fetch (no infinite scroll) with ETag support
  const {
    data: personalizedBooksData,
    isLoading: isPersonalizedLoading,
    error: personalizedError,
  } = useQuery({
    enabled: !!token && isPersonalized && !!libraryId && !!shelfId,
    queryKey: [
      "absplayer",
      "personalized",
      username,
      libraryId,
      shelfId,
      pageSize,
    ],
    queryFn: async () => {
      if (!token) throw new Error("No token available");
      if (!libraryId)
        throw new Error("libraryId is required for personalized mode");
      if (!shelfId)
        throw new Error("shelfId is required for personalized mode");

      // Get cached data for ETag
      const cachedData = queryClient.getQueryData<{
        books: Book[];
        etag?: string;
      }>(["absplayer", "personalized", username, libraryId, shelfId, pageSize]);

      const etag = cachedData?.etag;
      const result = await fetchPersonalizedShelf(
        libraryId,
        shelfId,
        token,
        pageSize,
        etag,
      );

      // If 304 Not Modified, return cached data
      if (result === null && cachedData) {
        return cachedData;
      }

      // Data actually changed - reset scroll to beginning
      if (result && cachedData) {
        // Reset scroll position when data changes
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollLeft = 0;
        }
      }

      // Return new data (which includes books and etag)
      return result as { books: Book[]; etag?: string };
    },
    staleTime: 5 * 60 * 1000,
    refetchOnMount: false, // Don't refetch when component mounts - use cached data and rely on pull-to-refresh for manual updates
  });

  // Extract books array from the result
  const personalizedBooks = personalizedBooksData?.books ?? [];

  // Infinite query for books with conditional requests (ETag support) for default mode
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error: booksError,
  } = useInfiniteQuery({
    queryKey: queryKeys.books(
      username,
      endpoint,
      sortField,
      sortDesc,
      pageSize,
    ),
    enabled: !!token && !isPersonalized, // Only fetch when we have a token and default mode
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
      }>(queryKeys.books(username, endpoint, sortField, sortDesc, pageSize));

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
        endpoint,
        selection,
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
          endpoint,
          selection,
        })) as {
          books: Book[];
          total: number;
          nextPage: number | null;
          etag?: string;
        };
      }

      // Data actually changed - reset scroll to beginning (only for first page)
      if (result && cachedPage && pageParam === 0) {
        // Reset scroll position when first page data changes
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollLeft = 0;
        }
      }

      return result;
    },
    // Use global staleTime (5 min) - data won't refetch on navigation if cached
    // ETag support means even when stale, server returns 304 if unchanged
  });

  // Flatten all pages into a single array (or use personalized list)
  const normalizeError = (err: unknown) => {
    if (!err) return null;
    const status =
      typeof err === "object" && err && "status" in err
        ? (err as { status?: number }).status
        : undefined;
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "string"
          ? err
          : String(err);

    // Treat 304/etag not-modified responses as non-errors
    if (
      status === 304 ||
      message === "304_NOT_MODIFIED" ||
      message === "ERROR_304" ||
      message.includes("304")
    ) {
      return null;
    }

    return message;
  };

  const books = isPersonalized
    ? personalizedBooks
    : (data?.pages.flatMap((page) => page.books) ?? []);
  const error = isPersonalized
    ? normalizeError(personalizedError)
    : normalizeError(booksError);
  const loading = isPersonalized ? isPersonalizedLoading : isLoading;

  // Show error notification once when error changes (deduplicated across all instances)
  useEffect(() => {
    if (error) {
      // Create a stable notification ID based on error content
      // This prevents duplicate notifications from multiple component instances
      const notificationId = `book-load-error-${error}`;

      notifications.show({
        id: notificationId,
        title: "Error loading books",
        message: error,
        color: "red",
        autoClose: 5000,
      });
    }
  }, [error]);

  const saveScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    sessionStorage.setItem(scrollKey, String(container.scrollLeft));
  }, [scrollKey]);

  // Save scroll position to sessionStorage (throttled via rAF for smoother performance)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const container = scrollContainerRef.current;
    if (!container || books.length === 0) return;

    let rafId: number | null = null;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      rafId = requestAnimationFrame(() => {
        saveScrollPosition();
        ticking = false;
      });
    };

    const handlePageHide = () => {
      // Flush immediately on pagehide
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      saveScrollPosition();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        // Flush immediately when tab becomes hidden
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
        saveScrollPosition();
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      container.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      // Flush latest scroll position on unmount so quick navigations persist
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      saveScrollPosition();
    };
  }, [books.length, saveScrollPosition]); // Re-attach when books change

  // Restore scroll position on client-side navigation, reset on page refresh
  // useLayoutEffect runs before paint, preventing visible scroll jump
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const container = scrollContainerRef.current;
    if (!container || loading || books.length === 0) return;
    if (hasRestoredScrollRef.current) return;

    const savedPosition = sessionStorage.getItem(scrollKey);
    if (savedPosition === null) {
      hasRestoredScrollRef.current = true;
      return;
    }

    const target = Number(savedPosition);
    let frameId: number | null = null;
    let attempts = 0;
    const maxAttempts = 10; // Increased for slower image loading

    const applyScroll = () => {
      const current = scrollContainerRef.current;
      if (!current) {
        hasRestoredScrollRef.current = true;
        return;
      }

      // Check if container can actually scroll to the target position
      const maxScroll = current.scrollWidth - current.clientWidth;
      const clampedTarget = Math.min(target, Math.max(0, maxScroll));

      current.scrollLeft = clampedTarget;
      attempts += 1;

      const currentScroll = current.scrollLeft;
      const isWithinThreshold = Math.abs(currentScroll - clampedTarget) <= 1;

      // If layout isn't ready yet or content is still loading, retry
      if (attempts < maxAttempts && !isWithinThreshold) {
        frameId = requestAnimationFrame(applyScroll);
        return;
      }

      hasRestoredScrollRef.current = true;
    };

    // Start restoration on next frame to ensure DOM is ready
    frameId = requestAnimationFrame(applyScroll);

    return () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [loading, books.length, scrollKey]);

  // Use ref to track fetching state so scroll handler always has current value
  const isFetchingRef = useRef(false);
  isFetchingRef.current = isFetchingNextPage;

  // Scroll-based infinite loading (default mode only)
  useEffect(() => {
    if (isPersonalized || !hasNextPage || !token || books.length === 0) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (isFetchingRef.current) return;

      // Check if we're near the end (within 400px of the right edge)
      const scrollRight = container.scrollLeft + container.clientWidth;
      const distanceFromEnd = container.scrollWidth - scrollRight;

      if (distanceFromEnd < 400) {
        fetchNextPage();
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }, [isPersonalized, hasNextPage, fetchNextPage, token, books.length]);

  // If there's nothing to show and no error/loading, render nothing (hide title/section)
  if (!loading && !error && books.length === 0) {
    return null;
  }

  return (
    <>
      <Title order={4} mb="sm" pl="md">
        {title}
      </Title>

      {!error && !loading && token && books.length === 0 && (
        <Text c="dimmed">
          No books found. Please check your server connection and credentials.
        </Text>
      )}
      {(loading || !token) && books.length === 0 && (
        <Box
          pl="md"
          className="hide-scrollbar"
          style={{
            display: "flex",
            gap: "var(--mantine-spacing-md) !important",
            paddingRight: "var(--mantine-spacing-md) !important",
            overflowX: "auto",
            overflowY: "hidden",
            WebkitOverflowScrolling: "touch",
            height: `${minCardSize}px`,
          }}
        >
          {Array.from({ length: 10 }, (_, i) => (
            <BookCard
              maxHeight={minCardSize}
              key={`skeleton-${Date.now()}-${i}`}
            ></BookCard>
          ))}
        </Box>
      )}
      {books.length > 0 && (
        <Box
          pl="md"
          ref={scrollContainerRef}
          className="hide-scrollbar"
          style={{
            display: "flex",
            gap: "var(--mantine-spacing-md) !important",
            overflowX: "auto",
            overflowY: "hidden",
            paddingRight: "var(--mantine-spacing-md) !important",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {books.map((book) => (
            <BookCard
              key={book.id}
              maxHeight={minCardSize}
              book={book}
              onClick={() =>
                navigate(
                  book.isCollapsedSeries
                    ? `/series/${book.id}`
                    : `/book/${book.id}`,
                )
              }
              menuOpened={openMenuId === book.id}
              onMenuChange={(opened) => {
                setOpenMenuId(opened ? book.id : null);
              }}
            />
          ))}
          {/* Observer target for infinite scroll - use skeleton cards to prevent layout shift */}
          {hasNextPage && (
            <>
              <div
                ref={observerTargetRef}
                style={{ minWidth: "1px", height: "1px" }}
              />
              {isFetchingNextPage && (
                <>
                  {/* Skeleton cards that match the exact size of real cards */}
                  {Array.from({ length: 3 }, (_, i) => {
                    const skeletonId = `skeleton-${data?.pages.length || 0}-${i}`;
                    return (
                      <BookCard maxHeight={minCardSize} key={skeletonId} />
                    );
                  })}
                </>
              )}
            </>
          )}
        </Box>
      )}
    </>
  );
}
