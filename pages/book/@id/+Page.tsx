import type { BookDetails } from "./types.js";
import {
  Title,
  Text,
  Image,
  Stack,
  Group,
  Box,
  Alert,
  Skeleton,
  Button,
  Tooltip,
  Typography,
  Container,
  Table,
  Loader,
  Card,
  Menu,
} from "@mantine/core";
import { showNotification } from "@mantine/notifications";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePageContext } from "vike-react/usePageContext";
import DOMPurify from "dompurify";
import { Icon } from "@iconify/react";
import { useState, useEffect, useRef } from "react";
import { AbsAudioPlayer } from "../../../plugins/capacitor";
import {
  useSession,
  useAuthModal,
  useHasHydrated,
} from "../../../utils/session";
import { usePlayer } from "../../../utils/player";
import { CoverModal } from "../../../components/CoverModal";
import { useImageUrl } from "../../../utils/imageUrl";

// Query keys specific to this page
const queryKeys = {
  book: (bookId: string) => ["absplayer", "book", bookId] as const,
};

// Fetch book details
async function fetchBookDetails({
  bookId,
  token,
}: {
  bookId: string;
  token: string;
}): Promise<BookDetails> {
  const { api } = await import("../../../utils/http");
  const bookUrl = `/api/items/${bookId}`;

  const response = await api.auth(token).get<{
    id: string;
    title?: string;
    updatedAt?: string;
    chapters?: Array<{ title: string; start: number; end: number }>;
    media?: {
      coverPath?: string;
      metadata?: {
        title?: string;
        subtitle?: string;
        authorName?: string;
        authors?: Array<{ name?: string }>;
        publishedYear?: string;
        description?: string;
        genres?: string[];
        narrators?: string[];
        publisher?: string;
        language?: string;
        series?: Array<{ name?: string; sequence?: string }>;
      };
      audioFiles?: Array<{ duration?: number }>;
      tags?: string[];
      chapters?: Array<{ title: string; start: number; end: number }>;
    };
  }>(bookUrl);

  const item = response.data;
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
    updatedAt: item.updatedAt,
    title: item.media?.metadata?.title || item.title || "Unknown Title",
    subtitle: item.media?.metadata?.subtitle,
    author:
      item.media?.metadata?.authorName ||
      item.media?.metadata?.authors?.[0]?.name,
    authors: item.media?.metadata?.authors,
    publishedYear: item.media?.metadata?.publishedYear,
    description: item.media?.metadata?.description,
    coverUrl: item.id ? `/api/items/${item.id}/cover` : undefined,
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
    chapters: item.media?.chapters || item.chapters,
  };
}

export default function Page() {
  const pageContext = usePageContext();
  const bookId = pageContext.routeParams?.id;
  const queryClient = useQueryClient();

  const [isLoadingPlayback, setIsLoadingPlayback] = useState(false);
  const [showCover, setShowCover] = useState(false);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [isCoverLoading, setIsCoverLoading] = useState(true);
  const imageRef = useRef<HTMLImageElement>(null);
  const playbackTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Get token from Zustand store (reactive)
  const token = useSession((s) => s.token);
  const hasHydrated = useHasHydrated();
  const { openLogin } = useAuthModal();
  const buildImageUrl = useImageUrl();

  // Global player state - use individual selectors to avoid re-renders on unrelated changes
  const playerBookId = usePlayer((state) => state.book?.id);
  const isGlobalPlaying = usePlayer((state) => state.isPlaying);
  const setPlaying = usePlayer((state) => state.setPlaying);
  const setBook = usePlayer((state) => state.setBook);
  const setChapters = usePlayer((state) => state.setChapters);
  const setPlayerLoading = usePlayer((state) => state.setLoading);
  const expandPlayer = usePlayer((state) => state.expand);

  // Only show as playing if THIS book is the one playing
  const isPlaying = isGlobalPlaying && playerBookId === bookId;

  // Open login modal if no token (only after hydration from localStorage)
  useEffect(() => {
    if (hasHydrated && !token) {
      openLogin();
    }
  }, [hasHydrated, token, openLogin]);

  // Fetch book details
  const {
    data: book,
    isLoading,
    error: bookError,
  } = useQuery({
    queryKey: queryKeys.book(bookId || ""),
    queryFn: async () => {
      const currentToken = useSession.getState().token;
      if (!currentToken) throw new Error("No token available");
      if (!bookId) throw new Error("Book ID is required");
      return fetchBookDetails({ bookId, token: currentToken });
    },
    enabled: !!bookId && !!token,
    retry: 2,
    refetchOnMount: "always",
    placeholderData: (prev) => prev,
  });

  const error =
    bookError instanceof Error
      ? bookError.message
      : bookError
        ? String(bookError)
        : null;

  const { data: progressData } = useQuery({
    queryKey: ["absplayer", "book-progress", bookId],
    queryFn: async () => {
      const currentToken = useSession.getState().token;
      if (!currentToken) throw new Error("No token available");
      if (!bookId) throw new Error("Book ID is required");
      const { api } = await import("../../../utils/http");
      const res = await api.auth(currentToken).get<{
        progress?: number;
        isFinished?: boolean;
      }>(`/api/me/progress/${bookId}`);
      return res.data;
    },
    enabled: !!bookId && !!token,
    staleTime: 15_000,
  });

  const isFinished = progressData?.isFinished === true;
  const progressValue = progressData?.progress ?? 0;

  // Show loading skeleton if we're loading, fetching, or waiting for token
  const isLoadingState = isLoading || !token || !book;

  // Debug logging - only log errors
  useEffect(() => {
    if (bookError) {
      console.error("[book] Query Error:", bookError);
    }
  }, [bookError]);

  // Reset cover loading state when navigating to a different book
  useEffect(() => {
    setIsCoverLoading(true);
  }, [bookId]);

  // Token is automatically persisted by Zustand store to localStorage under "absolve-session"
  // The Capacitor plugin reads from there, so no manual sync needed

  // Extract colors from cover image
  // useEffect(() => {
  // 	function extractColors(img: HTMLImageElement) {
  // 		try {
  // 			const colorThief = new ColorThief();
  // 			const palette = colorThief.getPalette(img, 2);

  // 			if (palette && palette.length >= 1) {
  // 				const [r1, g1, b1] = palette[0];
  // 				setPrimaryColor(`rgb(${r1}, ${g1}, ${b1})`);
  // 			}
  // 		} catch (error) {
  // 			// Fallback to theme colors if extraction fails
  // 			console.warn("Failed to extract colors from image:", error);
  // 		}
  // 	}

  // 	if (!book?.coverUrl) return;

  // 	const img = imageRef.current;
  // 	if (!img) return;

  // 	// Check if image is already loaded
  // 	if (img.complete && img.naturalWidth > 0) {
  // 		extractColors(img);
  // 	} else {
  // 		// Wait for image to load
  // 		const handleLoad = () => {
  // 			extractColors(img);
  // 			img.removeEventListener("load", handleLoad);
  // 		};
  // 		img.addEventListener("load", handleLoad);

  // 		return () => {
  // 			img.removeEventListener("load", handleLoad);
  // 		};
  // 	}
  // }, [book?.coverUrl]);

  // Handle play/pause
  const handlePlayPause = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();

    if (!bookId || !token) {
      console.warn("Cannot play: missing bookId or token");
      return;
    }

    setIsLoadingPlayback(true);

    // Safety timeout - stop loading after 10 seconds if nothing happens
    playbackTimeoutRef.current = setTimeout(() => {
      console.warn("Playback loading timeout - stopping spinner");
      setIsLoadingPlayback(false);
      setPlayerLoading(false);
      playbackTimeoutRef.current = null;
    }, 10000);

    try {
      if (isPlaying) {
        // Pause is immediate, so we can stop loading right away
        await AbsAudioPlayer.playPause();
        if (playbackTimeoutRef.current) {
          clearTimeout(playbackTimeoutRef.current);
          playbackTimeoutRef.current = null;
        }
        setIsLoadingPlayback(false);
      } else {
        // Start playback - loading will stop when onPlayingUpdate fires with value: true
        const result = await AbsAudioPlayer.prepareLibraryItem({
          libraryItemId: bookId,
          playWhenReady: true,
          playbackRate: 1,
        });
        if (result?.error) {
          if (playbackTimeoutRef.current) {
            clearTimeout(playbackTimeoutRef.current);
            playbackTimeoutRef.current = null;
          }
          console.error("Failed to prepare playback:", result.error);
          setPlaying(false);
          setIsLoadingPlayback(false);
          setPlayerLoading(false);
        } else {
          // Set book in global player for mini player display
          setBook({
            id: bookId,
            title: book?.title || "Unknown",
            author: book?.author,
            coverUrl: book?.coverUrl,
          });
          // Set chapters if available
          if (book?.chapters) {
            setChapters(book.chapters);
          }
          setPlayerLoading(true);
          // Open the expanded player
          expandPlayer();
        }
        // If successful, keep loading until onPlayingUpdate fires
        // Timeout will be cleared in the listener when playback starts
      }
    } catch (error) {
      if (playbackTimeoutRef.current) {
        clearTimeout(playbackTimeoutRef.current);
        playbackTimeoutRef.current = null;
      }
      console.error("Error playing audio:", error);
      setPlaying(false);
      setIsLoadingPlayback(false);
    }
  };

  const handleMenuPlay = () => {
    setMoreOptionsOpen(false);
    return handlePlayPause();
  };

  const handleMenuDownload = async () => {
    setMoreOptionsOpen(false);
    showNotification({
      title: "Download not available yet",
      message: undefined,
      color: "yellow",
    });
  };

  const handleMenuResetProgress = async () => {
    if (!bookId || !token) return;
    setMoreOptionsOpen(false);
    try {
      const { api } = await import("../../../utils/http");
      await api.auth(token).patch(`/api/me/progress/${bookId}`, {
        currentTime: 0,
        progress: 0,
        isFinished: false,
        finishedAt: null,
      });

      queryClient.invalidateQueries({
        queryKey: queryKeys.book(bookId),
      });
      // Invalidate books queries (progress-based lists like "Continue listening")
      queryClient.invalidateQueries({ queryKey: ["absplayer", "books"] });
      // Invalidate specific personalized shelves that depend on progress
      const { username } = useSession.getState();
      const shelvesToInvalidate = [
        "recent-series", // Continue series
        "listen-again", // Play again / Listen again
      ];
      // Invalidate each shelf (matching any libraryId)
      queryClient.invalidateQueries({
        queryKey: ["absplayer", "personalized", username],
        predicate: (query) => {
          const key = query.queryKey;
          // Query key structure: ["absplayer", "personalized", username, libraryId, shelfId, pageSize]
          if (
            Array.isArray(key) &&
            key.length >= 5 &&
            key[0] === "absplayer" &&
            key[1] === "personalized" &&
            key[2] === username
          ) {
            const shelfId = key[4]; // shelfId is at index 4
            return shelvesToInvalidate.includes(shelfId);
          }
          return false;
        },
      });

      showNotification({
        title: "Progress reset",
        message: undefined,
        color: "green",
      });
      queryClient.setQueryData(["absplayer", "book-progress", bookId], {
        progress: 0,
        isFinished: false,
      });
    } catch (error) {
      console.error("Failed to reset progress:", error);
      showNotification({
        title: "Could not reset progress",
        message: error instanceof Error ? error.message : "Unknown error",
        color: "red",
      });
    }
  };

  const handleMenuMarkFinished = async () => {
    if (!bookId || !token) return;
    setMoreOptionsOpen(false);
    try {
      let existingTime = 0;
      let duration: number | undefined;

      try {
        const { api } = await import("../../../utils/http");
        const progressResp = await api
          .auth(token)
          .get(`/api/me/progress/${bookId}`);
        const progressData = progressResp?.data as {
          currentTime?: number;
          duration?: number;
        };
        existingTime = progressData?.currentTime ?? 0;
        duration = progressData?.duration ?? undefined;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : String(error ?? "");
        if (!message.includes("404")) {
          throw error;
        }
      }

      const { api } = await import("../../../utils/http");
      await api.auth(token).patch(`/api/me/progress/${bookId}`, {
        isFinished: true,
        progress: 1,
        currentTime: duration ?? existingTime,
        finishedAt: Date.now(),
      });

      queryClient.invalidateQueries({
        queryKey: queryKeys.book(bookId),
      });
      // Invalidate books queries (progress-based lists like "Continue listening")
      queryClient.invalidateQueries({ queryKey: ["absplayer", "books"] });
      // Invalidate specific personalized shelves that depend on progress
      const { username } = useSession.getState();
      const shelvesToInvalidate = [
        "recent-series", // Continue series
        "listen-again", // Play again / Listen again
      ];
      // Invalidate each shelf (matching any libraryId)
      queryClient.invalidateQueries({
        queryKey: ["absplayer", "personalized", username],
        predicate: (query) => {
          const key = query.queryKey;
          // Query key structure: ["absplayer", "personalized", username, libraryId, shelfId, pageSize]
          if (
            Array.isArray(key) &&
            key.length >= 5 &&
            key[0] === "absplayer" &&
            key[1] === "personalized" &&
            key[2] === username
          ) {
            const shelfId = key[4]; // shelfId is at index 4
            return shelvesToInvalidate.includes(shelfId);
          }
          return false;
        },
      });

      showNotification({
        title: "Marked as finished",
        message: undefined,
        color: "green",
      });
      queryClient.setQueryData(["absplayer", "book-progress", bookId], {
        progress: 1,
        isFinished: true,
      });
    } catch (error) {
      console.error("Failed to mark as finished:", error);
      showNotification({
        title: "Could not update progress",
        message: error instanceof Error ? error.message : "Unknown error",
        color: "red",
      });
    }
  };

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
        <Group
          align="top"
          justify="center"
          gap="md"
          style={{ flexWrap: "wrap" }}
        >
          <Box p="xs" style={{ flex: 1 }} maw="430px" miw="330px">
            <Stack gap="md">
              {/* Cover image with skeleton - stable container */}
              <Box pos="relative" style={{ aspectRatio: "1", width: "100%" }}>
                {(isLoadingState || isCoverLoading) && (
                  <Skeleton
                    w="100%"
                    h="100%"
                    radius="md"
                    pos="absolute"
                    style={{ inset: 0 }}
                  />
                )}
                {book?.coverUrl && (
                  <Image
                    ref={imageRef}
                    src={`${buildImageUrl(book.coverUrl, {
                      ...(book?.updatedAt && { timestamp: book.updatedAt }),
                    })}&width=1100&format=webp`}
                    alt={`Cover for ${book?.title ? book.title : "Unknown Title"}`}
                    fit="cover"
                    radius="md"
                    onClick={() => setShowCover(true)}
                    onLoad={() => setIsCoverLoading(false)}
                    onError={() => setIsCoverLoading(false)}
                    style={{
                      cursor: "pointer",
                      opacity: isCoverLoading ? 0 : 1,
                      transition: "opacity 0.2s",
                    }}
                  />
                )}
                {!book?.coverUrl && !isLoadingState && (
                  <Box
                    pos="absolute"
                    style={{
                      inset: 0,
                      backgroundColor: "var(--mantine-color-gray-3)",
                      borderRadius: "var(--mantine-radius-md)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text c="dimmed">No cover image</Text>
                  </Box>
                )}
              </Box>
              {isLoadingState ? (
                <Group gap="xs" grow>
                  <Skeleton height={42} radius="md" />
                  <Skeleton height={42} radius="md" />
                  <Skeleton height={42} radius="md" />
                </Group>
              ) : (
                <Group gap="xs" pt="md" grow>
                  <Tooltip label={isPlaying ? "Pause" : "Play"}>
                    <Button
                      // variant={isPlaying ? "filled" : "subtle"}
                      variant="transparent"
                      size="md"
                      onClick={handlePlayPause}
                      // disabled={isLoadingPlayback}
                      leftSection={
                        isLoadingPlayback ? (
                          <Loader
                            size="xs"
                            className="bg-transparent"
                            color="var(--mantine-color-disabled-color)"
                            // color={
                            //   isPlaying ? "white" : primaryColor || undefined
                            // }
                            // className={`${isLoadingPlayback ? "bg-transparent" : "hidden"}`}
                          />
                        ) : (
                          <Icon
                            icon={isPlaying ? "lucide:pause" : "heroicons:play"}
                            width={18}
                            height={18}
                          />
                        )
                      }
                      style={{
                        color: isPlaying
                          ? "var(--mantine-color-primary)"
                          : "var(--mantine-color-dimmed)",
                      }}
                    >
                      <span
                        style={{
                          display: "inline",
                        }}
                        className="hidden-below-500"
                      >
                        {isPlaying ? "Pause" : "Play"}
                      </span>
                    </Button>
                  </Tooltip>
                  <Menu
                    opened={moreOptionsOpen}
                    onChange={setMoreOptionsOpen}
                    position="bottom-end"
                    withArrow={false}
                    shadow="md"
                  >
                    <Menu.Target>
                      <Button
                        variant="transparent"
                        size="md"
                        type="button"
                        onClick={() => setMoreOptionsOpen((open) => !open)}
                        leftSection={
                          <Icon icon="lucide:ellipsis" width={18} height={18} />
                        }
                        style={{
                          color: "var(--mantine-color-dimmed)",
                        }}
                      >
                        <span
                          style={{
                            display: "inline",
                          }}
                          className="hidden-below-500"
                        >
                          More
                        </span>
                      </Button>
                    </Menu.Target>
                    <Menu.Dropdown className="bg-toolbar">
                      <Menu.Item
                        leftSection={
                          <Icon icon="heroicons:play" width={18} height={18} />
                        }
                        onClick={handleMenuPlay}
                      >
                        Play
                      </Menu.Item>
                      <Menu.Item
                        leftSection={
                          <Icon
                            icon="heroicons:cloud-arrow-down"
                            width={18}
                            height={18}
                          />
                        }
                        onClick={handleMenuDownload}
                      >
                        Download
                      </Menu.Item>
                      {progressValue > 0 && (
                        <Menu.Item
                          leftSection={
                            <Icon
                              icon="heroicons:backspace"
                              width={18}
                              height={18}
                            />
                          }
                          onClick={handleMenuResetProgress}
                        >
                          Reset progress
                        </Menu.Item>
                      )}
                      {!isFinished && (
                        <Menu.Item
                          leftSection={
                            <Icon
                              icon="heroicons:check-solid"
                              width={18}
                              height={18}
                            />
                          }
                          onClick={handleMenuMarkFinished}
                        >
                          Mark finished
                        </Menu.Item>
                      )}
                    </Menu.Dropdown>
                  </Menu>
                </Group>
              )}
            </Stack>
          </Box>
          <Stack gap="md" style={{ flex: 1 }} miw="330px">
            <Card withBorder radius="md" p="0" className="bg-card">
              <Stack gap="md">
                {isLoadingState ? (
                  <>
                    <Skeleton height={20} width="40%" radius="md" />
                    <Skeleton height={20} width="50%" radius="md" />
                    <Skeleton height={20} width="45%" radius="md" />
                    <Skeleton height={20} width="55%" radius="md" />
                    <Skeleton height={20} width="35%" radius="md" />
                    <Skeleton height={20} width="40%" radius="md" />
                    <Skeleton height={20} width="30%" radius="md" />
                  </>
                ) : (
                  <Table
                    styles={{
                      td: {
                        "&:firstOfType": { maxWidth: "120px", width: "10px" },
                      },
                    }}
                  >
                    <Table.Tbody>
                      {book?.title && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Title
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon
                                icon="material-symbols-light:title-rounded"
                                width={18}
                                height={18}
                              />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.title}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.subtitle && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Subtitle
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon
                                icon="solar:subtitles-outline"
                                width={18}
                                height={18}
                              />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.subtitle}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.series && book.seriesNumber && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Series
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon
                                icon="ph:slideshow"
                                width={18}
                                height={18}
                              />
                            </Text>
                          </Table.Td>

                          <Table.Td>
                            <Text size="sm">
                              {book.series} #{book.seriesNumber}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.author && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Author
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon
                                icon="fluent:person-16-regular"
                                width={18}
                                height={18}
                              />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.author}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.authors && book.authors.length > 1 && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Authors
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon
                                className="book-info-icon"
                                icon="fluent:people-16-regular"
                                width={18}
                                height={18}
                              />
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
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Narrators
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon
                                icon="ph:microphone"
                                width={18}
                                height={18}
                              />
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
                            <Table.Td>
                              <Text
                                size="sm"
                                tt="uppercase"
                                fw={400}
                                c="dark.3"
                                className="book-info-text hidden"
                              >
                                Narrator
                              </Text>
                              <Text
                                size="sm"
                                tt="uppercase"
                                fw={400}
                                c="dark.3"
                                className="book-info-icon"
                              >
                                <Icon
                                  icon="ph:microphone"
                                  width={18}
                                  height={18}
                                />
                              </Text>
                            </Table.Td>
                            <Table.Td>
                              <Text size="sm">{book.narrator}</Text>
                            </Table.Td>
                          </Table.Tr>
                        )}

                      {book?.duration && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Duration
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:clock" width={18} height={18} />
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
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Publish Year
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:calendar" width={18} height={18} />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.publishedYear}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.publisher && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Publisher
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:printer" width={18} height={18} />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.publisher}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.language && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Language
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:globe" width={18} height={18} />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.language}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.size && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Size
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:file-zip" width={18} height={18} />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{formatSize(book.size)}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.genres && book.genres.length > 0 && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Genres
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:folder" width={18} height={18} />
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{book.genres.join(", ")}</Text>
                          </Table.Td>
                        </Table.Tr>
                      )}

                      {book?.tags && book.tags.length > 0 && (
                        <Table.Tr>
                          <Table.Td>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={450}
                              c="dark.3"
                              className="book-info-text hidden"
                            >
                              Tags
                            </Text>
                            <Text
                              size="sm"
                              tt="uppercase"
                              fw={400}
                              c="dark.3"
                              className="book-info-icon"
                            >
                              <Icon icon="ph:tag" width={18} height={18} />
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
            </Card>
          </Stack>
        </Group>

        {/* Key Information Section */}

        {isLoadingState ? (
          <Card
            withBorder
            radius="md"
            p="0"
            className="mantine-Table-td bg-card"
          >
            <Table>
              <Table.Tbody>
                <Table.Tr>
                  <Table.Td>
                    <Skeleton height={32} width="35%" radius="md" mb="md" />
                    <Skeleton height={20} width="100%" radius="md" mb="xs" />
                    <Skeleton height={20} width="100%" radius="md" mb="xs" />
                    <Skeleton height={20} width="98%" radius="md" mb="xs" />
                    <Skeleton height={20} width="100%" radius="md" mb="xs" />
                    <Skeleton height={20} width="95%" radius="md" mb="xs" />
                    <Skeleton height={20} width="100%" radius="md" />
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          </Card>
        ) : (
          book?.description && (
            <Card
              withBorder
              radius="md"
              p="0"
              className="mantine-Table-td bg-card"
            >
              <Table>
                <Table.Tbody>
                  {/* <Table.Tr>
										<Table.Td>
											<Title order={4} mb="md">
												Description
											</Title>
										</Table.Td>
									</Table.Tr> */}
                  <Table.Tr>
                    <Table.Td>
                      <Typography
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
                    </Table.Td>
                  </Table.Tr>
                </Table.Tbody>
              </Table>
            </Card>
          )
        )}
      </Stack>
      <CoverModal
        opened={showCover}
        onClose={() => setShowCover(false)}
        coverUrl={book?.coverUrl}
        title={book?.title}
      />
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
