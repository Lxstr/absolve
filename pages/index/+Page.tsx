import type { Book } from "./+data.js";
import { Text, Title, Alert, Box, Container } from "@mantine/core";
import { BookCard } from "../../components/BookCard.js";
import { useEffect, useRef } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { usePageContext } from "vike-react/usePageContext";
import { useSession, useAuthModal, useHasHydrated } from "../../utils/session";

const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

// Query keys specific to this page
const queryKeys = {
  books: (libraryId: string, sort: string, desc: number) =>
    ["audiobookshelf", "books", libraryId, sort, desc] as const,
};

// Books query function with ETag support
async function fetchBooksPage({
  pageParam = 0,
  token,
  limit = 10,
  etag,
  sortField,
  sortDesc,
}: {
  pageParam?: number;
  token: string;
  limit?: number;
  etag?: string;
  sortField?: string;
  sortDesc?: number;
}): Promise<{
  books: Book[];
  total: number;
  nextPage: number | null;
  etag?: string;
} | null> {
  const { authenticatedHttp } = await import("../../utils/http");
  const booksUrl = `/api/libraries/${LIBRARY_ID}/items`;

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
  console.log("[Audiobookshelf] API Response:", data);
  const items = data?.results || [];
  console.log("[Audiobookshelf] Items:", items);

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
  };

  const books = items.map((item: LibraryItem) => ({
    id: item.id,
    title: item.media?.metadata?.title || item.title || "Unknown Title",
    author:
      item.media?.metadata?.authorName ||
      item.media?.metadata?.authors?.[0]?.name,
    publishedYear: item.media?.metadata?.publishedYear,
    coverUrl: item.id ? `/api/items/${item.id}/cover?width=1000` : undefined,
    updatedAt: item.updatedAt,
  }));

  const total = data.total || 0;
  const hasMore = (pageParam + 1) * limit < total;
  const nextPage = hasMore ? pageParam + 1 : null;

  return { books, total, nextPage, etag: responseEtag };
}

export default function Page() {
  const pageContext = usePageContext();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const observerTargetRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const hasRestoredScrollRef = useRef(false);

  // Sort parameters
  const sortField = "addedAt";
  const sortDesc = 1; // 1 for descending (most recent first)

  // Get token from Zustand store (reactive)
  const token = useSession((s) => s.token);
  const hasHydrated = useHasHydrated();
  const { openLogin } = useAuthModal();

  // Open login modal if no token (only after hydration from localStorage)
  useEffect(() => {
    if (hasHydrated && !token) {
      openLogin();
    }
  }, [hasHydrated, token, openLogin]);

  // Infinite query for books with conditional requests (ETag support)
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error: booksError,
  } = useInfiniteQuery({
    queryKey: queryKeys.books(LIBRARY_ID, sortField, sortDesc),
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
      }>(queryKeys.books(LIBRARY_ID, sortField, sortDesc));

      // Get the ETag for THIS specific page (if it exists in cache)
      const etag = queryData?.pages?.[pageParam as number]?.etag;
      const cachedPage = queryData?.pages?.[pageParam as number];

      const result = await fetchBooksPage({
        pageParam: pageParam as number,
        token,
        etag,
        sortField,
        sortDesc,
      });

      // If 304 Not Modified (null returned), use cached data
      if (result === null) {
        if (cachedPage) {
          return cachedPage;
        }
        // No cached data, shouldn't happen but fetch without ETag
        return (await fetchBooksPage({
          pageParam: pageParam as number,
          token,
          sortField,
          sortDesc,
        })) as {
          books: Book[];
          total: number;
          nextPage: number | null;
          etag?: string;
        };
      }

      return result;
    },
    enabled: !!token, // Only fetch when we have a token
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    // Use very short staleTime - server will tell us if data changed via 304
    staleTime: 0, // Always check, but server returns 304 if unchanged
    // Refetch on window focus to check for updates (with conditional requests)
    refetchOnWindowFocus: true,
    // Optional: Periodic background refetching (only while component is mounted) esp with etags
    // Uncomment if you want automatic updates every 5 minutes:
    // refetchInterval: 1000 * 60 * 5, // 5 minutes
    // refetchIntervalInBackground: true, // Continue even when tab is in background
  });

  // Flatten all pages into a single array
  const books = data?.pages.flatMap((page) => page.books) ?? [];
  const error =
    booksError instanceof Error
      ? booksError.message
      : booksError
        ? String(booksError)
        : null;

  // Save scroll position to sessionStorage (throttled for performance)
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || books.length === 0) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const handleScroll = () => {
      // Throttle sessionStorage writes to avoid blocking the main thread
      if (timeoutId === null) {
        timeoutId = setTimeout(() => {
          sessionStorage.setItem(
            "indexScrollPosition",
            String(container.scrollLeft),
          );
          timeoutId = null;
        }, 100); // Save at most once every 100ms
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    };
  }, [books.length]); // Re-attach when books change

  // Restore scroll position only on back navigation
  // On refresh/pull-to-refresh/initial load, scroll to start
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || isLoading || books.length === 0) return;
    if (hasRestoredScrollRef.current) return; // Only restore once

    const isBackwardNavigation = pageContext.isBackwardNavigation === true;

    if (isBackwardNavigation) {
      // Restore scroll position on back navigation
      const savedPosition = sessionStorage.getItem("indexScrollPosition");
      if (savedPosition !== null) {
        hasRestoredScrollRef.current = true;
        // Wait for content to render, including images
        const restoreScroll = () => {
          requestAnimationFrame(() => {
            if (container) {
              container.scrollLeft = Number(savedPosition);
            }
          });
        };

        // Try immediately
        restoreScroll();

        // Also try after delays to account for layout and image loading
        const timeoutId1 = setTimeout(restoreScroll, 100);
        const timeoutId2 = setTimeout(restoreScroll, 300);

        return () => {
          clearTimeout(timeoutId1);
          clearTimeout(timeoutId2);
        };
      }
    } else {
      // On refresh, pull-to-refresh, or initial load: clear and scroll to start
      hasRestoredScrollRef.current = true;
      sessionStorage.removeItem("indexScrollPosition");
      requestAnimationFrame(() => {
        if (container) {
          container.scrollLeft = 0;
        }
      });
    }
  }, [isLoading, books.length, pageContext.isBackwardNavigation]);

  // Use ref to track fetching state so scroll handler always has current value
  const isFetchingRef = useRef(false);
  isFetchingRef.current = isFetchingNextPage;

  // Scroll-based infinite loading
  useEffect(() => {
    if (!hasNextPage || !token || books.length === 0) return;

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
  }, [hasNextPage, fetchNextPage, token, books.length]);

  return (
    <Container className="mx-auto max-w-full">
      <Title order={3} mb="md">
        Recent Books
      </Title>
      {error && (
        <Alert color="red" title="Error" mb="md">
          {error}
          <br />
          <Text size="sm" c="dimmed" mt="xs">
            Check the server console for more details.
          </Text>
        </Alert>
      )}
      {!error && !isLoading && token && books.length === 0 && (
        <Text c="dimmed">
          No books found. Please check your server connection and credentials.
        </Text>
      )}
      {(isLoading || !token) && books.length === 0 && <BookCard></BookCard>}
      {books.length > 0 && (
        <div
          ref={scrollContainerRef}
          className="hide-scrollbar"
          style={{
            display: "flex",
            gap: "1rem",
            overflowX: "auto",
            overflowY: "hidden",
            paddingBottom: "1rem",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              onClick={() => navigate(`/book/${book.id}`)}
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
                    return <BookCard key={skeletonId} />;
                  })}
                </>
              )}
            </>
          )}
        </div>
      )}
    </Container>
  );
}
