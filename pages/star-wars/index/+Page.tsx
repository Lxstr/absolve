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
} from "@mantine/core";
import { useState, useEffect, useRef, useCallback } from "react";

// Hardcoded credentials - TODO: move to environment variables
const USERNAME = "lex";
const PASSWORD = "miniml888";
const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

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

async function fetchBooks(
  token: string,
  page: number = 0,
  limit: number = 10,
): Promise<{ books: Book[]; total: number; hasMore: boolean }> {
  const booksUrl = `/api/audiobookshelf/api/libraries/${LIBRARY_ID}/items?limit=${limit}&page=${page}&minified=1&sort=updatedAt&sortDesc=true`;

  const response = await fetch(booksUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch: ${response.status}`);
  }

  const data = await response.json();
  const items = data.results || [];

  type LibraryItem = {
    id: string;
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
      ? `/api/audiobookshelf/api/items/${item.id}/cover`
      : undefined,
  }));

  const total = data.total || 0;
  const hasMore = (page + 1) * limit < total;

  return { books, total, hasMore };
}

export default function Page() {
  const [books, setBooks] = useState<Book[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const observerTargetRef = useRef<HTMLDivElement>(null);

  // Fetch initial books on mount
  useEffect(() => {
    async function loadInitialBooks() {
      setLoading(true);
      setError(null);
      try {
        const token = await authenticate();
        const { books: initialBooks, hasMore: initialHasMore } =
          await fetchBooks(token, 0, 10);
        setBooks(initialBooks);
        setHasMore(initialHasMore);
        setPage(0);
      } catch (err) {
        console.error("[Audiobookshelf] Error loading initial books:", err);
        setError(err instanceof Error ? err.message : "Failed to load books");
      } finally {
        setLoading(false);
      }
    }
    loadInitialBooks();
  }, []);

  // Fetch more books - using Vite proxy to avoid CORS
  const fetchMoreBooks = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);
    try {
      const token = await authenticate();
      const nextPage = page + 1;
      const { books: newBooks, hasMore: newHasMore } = await fetchBooks(
        token,
        nextPage,
        10,
      );

      setBooks((prev) => [...prev, ...newBooks]);
      setPage(nextPage);
      setHasMore(newHasMore);
    } catch (err) {
      console.error("[Audiobookshelf] Error fetching more books:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load more books",
      );
    } finally {
      setLoading(false);
    }
  }, [page, hasMore, loading]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loading) {
          fetchMoreBooks();
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: "500px", // Load much earlier to prevent jumps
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
  }, [hasMore, loading, fetchMoreBooks]);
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
      {!error && !loading && books.length === 0 && (
        <Text c="dimmed">
          No books found. Please check your server connection and credentials.
        </Text>
      )}
      {loading && books.length === 0 && (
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
            style={{
              display: "flex",
              gap: "1rem",
            }}
          >
            {books.map(({ id, title, author, publishedYear, coverUrl }) => (
              <Card
                key={id}
                shadow="sm"
                padding="lg"
                radius="md"
                withBorder
                style={{
                  minWidth: "200px",
                  maxWidth: "200px",
                  flexShrink: 0,
                }}
              >
                {coverUrl && (
                  <Card.Section>
                    <Image
                      src={coverUrl}
                      alt={`Cover for ${title}`}
                      height={300}
                      fit="cover"
                    />
                  </Card.Section>
                )}
                <Card.Section p="md">
                  <Title order={4} lineClamp={2} mb="xs">
                    {title}
                  </Title>
                  {author && (
                    <Text size="sm" c="dimmed" lineClamp={1}>
                      {author}
                    </Text>
                  )}
                  {publishedYear && (
                    <Text size="xs" c="dimmed" mt="xs">
                      {publishedYear}
                    </Text>
                  )}
                </Card.Section>
              </Card>
            ))}
            {/* Observer target for infinite scroll - use skeleton cards to prevent layout shift */}
            {hasMore && (
              <>
                <div
                  ref={observerTargetRef}
                  style={{ minWidth: "1px", height: "1px" }}
                />
                {loading && (
                  <>
                    {/* Skeleton cards that match the exact size of real cards */}
                    {Array.from({ length: 3 }, (_, i) => {
                      const skeletonId = `skeleton-${page}-${i}`;
                      return (
                        <Card
                          key={skeletonId}
                          shadow="sm"
                          padding="lg"
                          radius="md"
                          withBorder
                          style={{
                            minWidth: "200px",
                            maxWidth: "200px",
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
