import type { BookDetails } from "./+data.js";
import {
  Title,
  Text,
  Image,
  Stack,
  Group,
  Box,
  Paper,
  Alert,
  Skeleton,
  Button,
  Tooltip,
  Typography,
  Container,
  Table,
} from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { usePageContext } from "vike-react/usePageContext";
import DOMPurify from "dompurify";
import { Icon } from "@iconify/react";
import { useState, useEffect, useRef } from "react";
import ColorThief from "colorthief";

// Hardcoded credentials - TODO: move to environment variables
const USERNAME = "lex";
const PASSWORD = "miniml888";

// Query keys
const queryKeys = {
  auth: ["audiobookshelf", "auth"] as const,
  book: (bookId: string) => ["audiobookshelf", "book", bookId] as const,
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

// Fetch book details
async function fetchBookDetails({
  bookId,
  token,
}: {
  bookId: string;
  token: string;
}): Promise<BookDetails> {
  const bookUrl = `/api/audiobookshelf/api/items/${bookId}`;

  const response = await fetch(bookUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch book: ${response.status}`);
  }

  const item = await response.json();

  // Calculate total duration from audio files
  const totalDuration = item.media?.audioFiles?.reduce(
    (sum: number, file: { duration?: number }) => sum + (file.duration || 0),
    0,
  );

  // Extract series info (series is an array of objects)
  const seriesInfo = item.media?.metadata?.series?.[0];
  const seriesName = seriesInfo?.name;
  const seriesNumber = seriesInfo?.sequence;

  return {
    id: item.id,
    title: item.media?.metadata?.title || item.title || "Unknown Title",
    subtitle: item.media?.metadata?.subtitle,
    author:
      item.media?.metadata?.authorName ||
      item.media?.metadata?.authors?.[0]?.name,
    authors: item.media?.metadata?.authors,
    publishedYear: item.media?.metadata?.publishedYear,
    description: item.media?.metadata?.description,
    coverUrl: item.id
      ? `/api/audiobookshelf/api/items/${item.id}/cover?width=1000&format=webp`
      : undefined,
    duration: totalDuration,
    size: undefined, // Leave empty if not returned from API
    genres: item.media?.metadata?.genres,
    tags: item.media?.tags, // Tags are at media.tags, not media.metadata.tags
    narrator: item.media?.metadata?.narrators?.[0], // First narrator if narrators array exists
    narrators: item.media?.metadata?.narrators, // Array of strings
    series: seriesName,
    seriesNumber: seriesNumber,
    publisher: item.media?.metadata?.publisher,
    language: item.media?.metadata?.language,
  };
}

const DEFAULT_BUTTON_COLOR = "var(--mantine-color-gray-6)";

export default function Page() {
  const pageContext = usePageContext();
  const bookId = pageContext.routeParams?.id;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [primaryColor, setPrimaryColor] = useState<string | null>(
    DEFAULT_BUTTON_COLOR,
  );
  const imageRef = useRef<HTMLImageElement>(null);

  // Authenticate - cached for 30 minutes
  const { data: token, error: authError } = useQuery({
    queryKey: queryKeys.auth,
    queryFn: authenticate,
    staleTime: 1000 * 60 * 30, // 30 minutes
    gcTime: 1000 * 60 * 60, // 1 hour
    retry: 2,
  });

  // Fetch book details
  const {
    data: book,
    isLoading,
    isFetching,
    error: bookError,
  } = useQuery({
    queryKey: queryKeys.book(bookId || ""),
    queryFn: () => {
      if (!token) throw new Error("No token available");
      if (!bookId) throw new Error("Book ID is required");
      return fetchBookDetails({ bookId, token });
    },
    enabled: !!token && !!bookId,
    retry: 2,
  });

  const error =
    authError instanceof Error
      ? authError.message
      : bookError instanceof Error
        ? bookError.message
        : authError || bookError
          ? String(authError || bookError)
          : null;

  // Show loading skeleton if we're loading, fetching, or waiting for token
  const isLoadingState = isLoading || isFetching || !token || !book;

  // Extract colors from cover image
  useEffect(() => {
    function extractColors(img: HTMLImageElement) {
      try {
        const colorThief = new ColorThief();
        const palette = colorThief.getPalette(img, 2);

        if (palette && palette.length >= 1) {
          const [r1, g1, b1] = palette[0];
          setPrimaryColor(`rgb(${r1}, ${g1}, ${b1})`);
        }
      } catch (error) {
        // Fallback to theme colors if extraction fails
        console.warn("Failed to extract colors from image:", error);
      }
    }

    if (imageRef.current && book?.coverUrl) {
      const img = imageRef.current;
      if (img.complete) {
        extractColors(img);
      } else {
        img.addEventListener("load", () => extractColors(img));
      }
    }
  }, [book?.coverUrl]);

  // Only show error if we have an actual error AND we're not in a loading state
  if (error && !isLoadingState && !book) {
    return (
      <Alert color="red" title="Error">
        {error}
      </Alert>
    );
  }

  return (
    <Container size="md">
      <Stack gap="md" className="md:px-12 md:py-6">
        <Group align="top" justify="center" gap="xl">
          <Box style={{ flex: 1 }} maw="430px" miw="330px">
            <Stack gap="md">
              <Skeleton visible={isLoadingState}>
                <Image
                  ref={imageRef}
                  src={
                    book?.coverUrl ||
                    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='430' height='430'%3E%3Crect width='430' height='430' fill='none'/%3E%3C/svg%3E"
                  }
                  alt={`Cover for ${book?.title ? book.title : "Unknown Title"}`}
                  fit="cover"
                  radius="md"
                  crossOrigin="anonymous"
                />
              </Skeleton>
              {isLoadingState ? (
                <Group gap="xs" grow>
                  <Skeleton height={42} radius="md" />
                  <Skeleton height={42} radius="md" />
                  <Skeleton height={42} radius="md" />
                </Group>
              ) : (
                <Group gap="xs" pt="sm" grow>
                  <Tooltip label={isPlaying ? "Pause" : "Play"}>
                    <Button
                      variant={isPlaying ? "filled" : "subtle"}
                      size="sm"
                      onClick={() => setIsPlaying(!isPlaying)}
                      leftSection={
                        <Icon
                          icon={isPlaying ? "lucide:pause" : "lucide:play"}
                          width={18}
                          height={18}
                        />
                      }
                      style={{
                        backgroundColor: isPlaying
                          ? primaryColor || undefined
                          : "transparent",
                        color: isPlaying ? "white" : primaryColor || undefined,
                        // borderColor: primaryColor || undefined,
                      }}
                    >
                      {isPlaying ? "Pause" : "Play"}
                    </Button>
                  </Tooltip>
                  <Tooltip
                    label={
                      book?.size
                        ? `Download (${formatSize(book.size)})`
                        : "Download"
                    }
                  >
                    <Button
                      variant={isDownloaded ? "filled" : "subtle"}
                      size="sm"
                      onClick={() => {
                        if (!isDownloaded) {
                          // TODO: Implement download functionality
                          const downloadUrl = book?.coverUrl
                            ? `/api/audiobookshelf/api/items/${book.id}/download`
                            : "#";
                          if (downloadUrl !== "#") {
                            window.open(downloadUrl, "_blank");
                          }
                          setIsDownloaded(true);
                        } else {
                          // TODO: Handle removing download
                          setIsDownloaded(false);
                        }
                      }}
                      leftSection={
                        <Icon icon="lucide:download" width={18} height={18} />
                      }
                      style={{
                        backgroundColor: isDownloaded
                          ? primaryColor || undefined
                          : "transparent",
                        color: isDownloaded
                          ? "white"
                          : primaryColor || undefined,
                        // borderColor: primaryColor || undefined,
                      }}
                    >
                      {isDownloaded ? "Downloaded" : "Download"}
                    </Button>
                  </Tooltip>
                  <Tooltip label={isFinished ? "Finished" : "Mark as Finished"}>
                    <Button
                      variant={isFinished ? "filled" : "subtle"}
                      size="sm"
                      onClick={() => setIsFinished(!isFinished)}
                      leftSection={
                        <Icon
                          icon={
                            isFinished ? "lucide:check-circle" : "lucide:circle"
                          }
                          width={18}
                          height={18}
                        />
                      }
                      style={{
                        backgroundColor: isFinished
                          ? primaryColor || "var(--mantine-color-violet-6)"
                          : "transparent",
                        color: isFinished ? "white" : primaryColor || undefined,
                        // borderColor: primaryColor || undefined,
                      }}
                    >
                      {isFinished ? "Finished" : "Finish"}
                    </Button>
                  </Tooltip>
                </Group>
              )}
            </Stack>
          </Box>
          <Stack gap="sm" style={{ flex: 1 }} miw="330px">
            <Paper p="0">
              <Stack gap="sm">
                {isLoadingState ? (
                  <>
                    <Skeleton height={20} width="40%" radius="sm" />
                    <Skeleton height={20} width="50%" radius="sm" />
                    <Skeleton height={20} width="45%" radius="sm" />
                    <Skeleton height={20} width="55%" radius="sm" />
                    <Skeleton height={20} width="35%" radius="sm" />
                    <Skeleton height={20} width="40%" radius="sm" />
                    <Skeleton height={20} width="30%" radius="sm" />
                  </>
                ) : (
                  <Table>
                    <Table.Tbody>
                      {book?.title && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Title
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.title}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.subtitle && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Subtitle
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.subtitle}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.author && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Author
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.author}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.series && book.seriesNumber && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Series
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">
                              {book.series} #{book.seriesNumber}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.authors && book.authors.length > 1 && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Authors
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">
                              {book.authors
                                .map((a) => a.name)
                                .filter(Boolean)
                                .join(", ")}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.narrators && book.narrators.length > 1 && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Narrators
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.narrators.join(", ")}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.narrator &&
                        book.narrators &&
                        book.narrators.length === 1 && (
                          <Table.Tr>
                            <Table.Td style={{ minWidth: "120px" }}>
                              <Text
                                size="sm"
                                tt="uppercase"
                                fw={400}
                                c="dark.3"
                              >
                                Narrator
                              </Text>
                            </Table.Td>
                            <Table.Td>
                              <Text size="sm">{book.narrator}</Text>
                            </Table.Td>
                          </Table.Tr>
                        )}

                      {book?.duration && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Duration
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">
                              {formatDuration(book.duration)}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.publishedYear && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Publish Year
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.publishedYear}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.publisher && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Publisher
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.publisher}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.language && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Language
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.language}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.size && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Size
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{formatSize(book.size)}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.genres && book.genres.length > 0 && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={400} c="dark.3">
                              Genres
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.genres.join(", ")}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.tags && book.tags.length > 0 && (
                        <Table.Tr>
                          <Table.Td style={{ minWidth: "120px" }}>
                            <Text size="sm" tt="uppercase" fw={450} c="dark.3">
                              Tags
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.tags.join(", ")}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}
                    </Table.Tbody>
                  </Table>
                )}
              </Stack>
            </Paper>
          </Stack>
        </Group>

        {/* Key Information Section */}

        {isLoadingState ? (
          <Paper p="0">
            <Skeleton height={32} width="35%" radius="sm" mb="sm" />
            <Skeleton height={20} width="100%" radius="sm" mb="xs" />
            <Skeleton height={20} width="100%" radius="sm" mb="xs" />
            <Skeleton height={20} width="98%" radius="sm" mb="xs" />
            <Skeleton height={20} width="100%" radius="sm" mb="xs" />
            <Skeleton height={20} width="95%" radius="sm" mb="xs" />
            <Skeleton height={20} width="100%" radius="sm" />
          </Paper>
        ) : (
          book?.description && (
            <Paper p="0">
              <Title order={4} mb="sm">
                Description
              </Title>
              <Typography style={{ fontSize: "14px" }}>
                <div
                  // style={{ whiteSpace: "pre-wrap" }}
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(book.description, {
                      ALLOWED_TAGS: [
                        "p",
                        "br",
                        // "strong",
                        // "b",
                        "em",
                        "i",
                        "u",
                        "ul",
                        "ol",
                        "li",
                        "h1",
                        "h2",
                        "h3",
                        "h4",
                        "h5",
                        "h6",
                        "blockquote",
                        "a",
                      ],
                      ALLOWED_ATTR: ["href"],
                      ALLOWED_URI_REGEXP:
                        /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
                    }),
                  }}
                />
              </Typography>
            </Paper>
          )
        )}
      </Stack>
    </Container>
  );
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours > 0) {
    return `${hours} hr${hours > 1 ? "s" : ""}`;
  }
  return `${minutes} min${minutes !== 1 ? "s" : ""}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
