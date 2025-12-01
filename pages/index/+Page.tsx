import type { Book } from "./+data.js";
import {
  Card,
  Image,
  Text,
  Title,
  Alert,
  Box,
  Loader,
  Center,
  Skeleton,
} from "@mantine/core";
import { useEffect, useRef } from "react";
import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { usePageContext } from "vike-react/usePageContext";

// Hardcoded credentials - TODO: move to environment variables
const USERNAME = "lex";
const PASSWORD = "miniml888";
const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

// Query keys
const queryKeys = {
  auth: ["audiobookshelf", "auth"] as const,
  books: (libraryId: string, sort: string, desc: number) =>
    ["audiobookshelf", "books", libraryId, sort, desc] as const,
};

// Authentication query function
async function authenticate(): Promise<string> {
  const authResponse = await fetch("/api/audiobookshelf/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-return-tokens": "true",
    },
    body: JSON.stringify({
      username: USERNAME,
      password: PASSWORD,
    }),
  });

  if (!authResponse.ok) {
    throw new Error("Authentication failed");
  }

  const authData = await authResponse.json();
  const token = authData.user?.accessToken || authData.user?.token;

  if (!token) {
    throw new Error("No token received");
  }

  return token;
}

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
}> {
  const booksUrl = `/api/audiobookshelf/api/libraries/${LIBRARY_ID}/items?limit=${limit}&page=${pageParam}&minified=1&sort=${sortField}&desc=${sortDesc}`;

  const headers: HeadersInit = {
    Authorization: `Bearer ${token}`,
  };

  // Add If-None-Match header if we have an ETag (conditional request)
  if (etag) {
    headers["If-None-Match"] = etag;
  }

  const response = await fetch(booksUrl, { headers });

  // If server returns 304 Not Modified, data hasn't changed
  // We'll throw a special error that TanStack Query can handle
  if (response.status === 304) {
    // Create a custom error that we can catch and handle
    const notModifiedError = new Error("NOT_MODIFIED") as Error & {
      status: number;
    };
    notModifiedError.status = 304;
    throw notModifiedError;
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch: ${response.status}`);
  }

  // Get ETag from response for next request
  const responseEtag = response.headers.get("ETag") || undefined;
  const data = await response.json();
  console.log("[Audiobookshelf] API Response:", data);
  const items = data.results || [];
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
    coverUrl: item.id
      ? `/api/audiobookshelf/api/items/${item.id}/cover?width=1000`
      : undefined,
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

  // Authenticate - cached for 30 minutes
  const { data: token, error: authError } = useQuery({
    queryKey: queryKeys.auth,
    queryFn: authenticate,
    staleTime: 1000 * 60 * 30, // 30 minutes
    gcTime: 1000 * 60 * 60, // 1 hour
    retry: 2,
  });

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

      // Get ETag from cached page data (each page has its own ETag)
      const queryData = queryClient.getQueryData<{
        pages: Array<{ etag?: string }>;
      }>(queryKeys.books(LIBRARY_ID, sortField, sortDesc));

      // Get the ETag for THIS specific page (if it exists in cache)
      const etag = queryData?.pages?.[pageParam as number]?.etag;

      try {
        return await fetchBooksPage({
          pageParam: pageParam as number,
          token,
          etag,
          sortField,
          sortDesc,
        });
      } catch (error) {
        // If server returns 304 Not Modified, return cached data for this page
        if (
          error instanceof Error &&
          "status" in error &&
          (error as { status: number }).status === 304
        ) {
          const cachedPage = queryData?.pages[pageParam as number];
          if (cachedPage) {
            // Return cached page data - TanStack Query will keep using it
            return cachedPage as {
              books: Book[];
              total: number;
              nextPage: number | null;
              etag?: string;
            };
          }
        }
        throw error;
      }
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
    authError instanceof Error
      ? authError.message
      : booksError instanceof Error
        ? booksError.message
        : authError || booksError
          ? String(authError || booksError)
          : null;

  // Save scroll position to sessionStorage (throttled for performance)
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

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
  }, []);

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
            container.scrollLeft = Number(savedPosition);
          });
        };

        // Try immediately
        restoreScroll();

        // Also try after a short delay to account for image loading
        const timeoutId = setTimeout(restoreScroll, 100);

        return () => clearTimeout(timeoutId);
      }
    } else {
      // On refresh, pull-to-refresh, or initial load: clear and scroll to start
      hasRestoredScrollRef.current = true;
      sessionStorage.removeItem("indexScrollPosition");
      requestAnimationFrame(() => {
        container.scrollLeft = 0;
      });
    }
  }, [isLoading, books.length, pageContext.isBackwardNavigation]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage || !token) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          fetchNextPage();
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: "800px", // Load much earlier to prevent jumps
        threshold: 0.1,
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
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, token]);

  return (
    <>
      <Title order={1} mb="md">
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
      {!error && !isLoading && books.length === 0 && (
        <Text c="dimmed">
          No books found. Please check your server connection and credentials.
        </Text>
      )}
      {isLoading && books.length === 0 && (
        <Center>
          <Loader size="lg" />
        </Center>
      )}
      {books.length > 0 && (
        <Box
          ref={scrollContainerRef}
          style={{
            overflowX: "auto",
            overflowY: "hidden",
            paddingBottom: "1rem",
          }}
        >
          <div
            className="hide-scrollbar"
            style={{
              display: "flex",
              gap: "1rem",
            }}
          >
            {books.map(({ id, title, author, coverUrl }) => (
              <Card
                key={id}
                // shadow="sm"
                padding={0}
                // radius="md"
                // withBorder
                style={{
                  minWidth: "300px",
                  maxWidth: "300px",
                  flexShrink: 0,
                  cursor: "pointer",
                }}
                onClick={() => navigate(`/book/${id}`)}
              >
                {coverUrl && (
                  <Card.Section>
                    <Skeleton visible={isLoading} height={300}>
                      <Image
                        radius="md"
                        src={coverUrl}
                        alt={`Cover for ${title}`}
                        height={300}
                        fit="cover"
                        loading="lazy"
                        style={{
                          // Ensure images are cached by browser
                          imageRendering: "auto",
                        }}
                      />
                    </Skeleton>
                  </Card.Section>
                )}
                <Card.Section py="xs" px={0}>
                  <Title order={4} lineClamp={2}>
                    {title}
                  </Title>
                  {author && (
                    <Text size="sm" c="dimmed" lineClamp={1}>
                      {author}
                    </Text>
                  )}
                </Card.Section>
              </Card>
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
                        <Card
                          key={skeletonId}
                          shadow="sm"
                          padding="lg"
                          radius="md"
                          withBorder
                          style={{
                            minWidth: "300px",
                            maxWidth: "300px",
                            flexShrink: 0,
                            opacity: 0.5,
                          }}
                        >
                          <Card.Section>
                            <Box
                              style={{
                                height: "300px",
                                backgroundColor: "var(--mantine-color-gray-2)",
                                display: "flex",
                                radius: "md",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Loader size="sm" />
                            </Box>
                          </Card.Section>
                          <Card.Section p="md">
                            <Box
                              style={{
                                height: "20px",
                                backgroundColor: "var(--mantine-color-gray-2)",
                                marginBottom: "8px",
                                borderRadius: "4px",
                              }}
                            />
                            <Box
                              style={{
                                height: "16px",
                                backgroundColor: "var(--mantine-color-gray-2)",
                                width: "60%",
                                borderRadius: "4px",
                              }}
                            />
                          </Card.Section>
                        </Card>
                      );
                    })}
                  </>
                )}
              </>
            )}
          </div>
        </Box>
      )}
    </>
  );
}
