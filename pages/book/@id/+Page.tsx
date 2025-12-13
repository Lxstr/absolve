import type { BookDetails } from "./types.js";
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
	Loader,
	Popover,
} from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { usePageContext } from "vike-react/usePageContext";
import DOMPurify from "dompurify";
import { Icon } from "@iconify/react";
import { useState, useEffect, useRef } from "react";
import ColorThief from "colorthief";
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
	book: (bookId: string) => ["audiobookshelf", "book", bookId] as const,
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

	console.log("[book] fetchBookDetails called:", { bookId, bookUrl });

	const response = await api.auth(token).get<{
		id: string;
		title?: string;
		chapters?: Array<{ title: string; start: number; end: number }>;
		media?: {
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

	console.log("[book] API response received:", {
		status: response.status,
		hasData: !!response.data,
		itemId: response.data?.id,
	});

	const item = response.data;
	console.log("[book] Book details fetched successfully:", item);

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

const DEFAULT_BUTTON_COLOR = "var(--mantine-color-gray-6)";

export default function Page() {
	console.log("[book] Page component rendering");

	const pageContext = usePageContext();
	const bookId = pageContext.routeParams?.id;
	console.log("[book] bookId:", bookId);

	const [isLoadingPlayback, setIsLoadingPlayback] = useState(false);
	const [isFinished, setIsFinished] = useState(false);
	const [isDownloaded, setIsDownloaded] = useState(false);
	const [showCover, setShowCover] = useState(false);
	const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
	const [primaryColor, setPrimaryColor] = useState<string | null>(
		DEFAULT_BUTTON_COLOR,
	);
	const imageRef = useRef<HTMLImageElement>(null);
	const playbackTimeoutRef = useRef<NodeJS.Timeout | null>(null);

	// Get token from Zustand store (reactive)
	const token = useSession((s) => s.token);
	const hasHydrated = useHasHydrated();
	const { openLogin } = useAuthModal();
	const buildImageUrl = useImageUrl();

	// Global player state
	const {
		isPlaying,
		setPlaying,
		setBook,
		setChapters,
		setLoading: setPlayerLoading,
	} = usePlayer();

	// Open login modal if no token (only after hydration from localStorage)
	useEffect(() => {
		if (hasHydrated && !token) {
			openLogin();
		}
	}, [hasHydrated, token, openLogin]);

	console.log("[book] Auth state:", { hasToken: !!token });

	// Fetch book details
	const {
		data: book,
		isLoading,
		isFetching,
		error: bookError,
	} = useQuery({
		queryKey: queryKeys.book(bookId || ""),
		queryFn: async () => {
			// Get token from Zustand store
			const currentToken = useSession.getState().token;
			if (!currentToken) {
				console.error("[book] No token available");
				throw new Error("No token available");
			}
			if (!bookId) {
				console.error("[book] No bookId available");
				throw new Error("Book ID is required");
			}
			console.log(
				"[book] Fetching book details for:",
				bookId,
				"with token:",
				currentToken.substring(0, 10) + "...",
			);
			try {
				const result = await fetchBookDetails({ bookId, token: currentToken });
				console.log("[book] Book details fetched successfully");
				return result;
			} catch (error) {
				console.error("[book] Failed to fetch book details:", error);
				throw error;
			}
		},
		// Enable query when we have a bookId and token
		enabled: !!bookId && !!token,
		retry: 2,
		// Always refetch on mount to ensure fresh data
		refetchOnMount: "always",
	});

	const error =
		bookError instanceof Error
			? bookError.message
			: bookError
				? String(bookError)
				: null;

	// Show loading skeleton if we're loading, fetching, or waiting for token
	const isLoadingState = isLoading || isFetching || !token || !book;

	// Debug logging
	useEffect(() => {
		console.log("[book] State:", {
			bookId,
			hasToken: !!token,
			isLoading,
			isFetching,
			hasBook: !!book,
			error,
			isLoadingState: isLoading || isFetching || !token || !book,
			bookTitle: book?.title,
			bookCoverUrl: book?.coverUrl,
		});

		// Log detailed error if present
		if (bookError) {
			console.error("[book] Query Error Details:", {
				error: bookError,
				message:
					bookError instanceof Error ? bookError.message : String(bookError),
				stack: bookError instanceof Error ? bookError.stack : undefined,
			});
		}
	}, [bookId, token, isLoading, isFetching, book, error, bookError]);

	// // Store token in localStorage for plugin access
	useEffect(() => {
		if (token) {
			localStorage.setItem("absToken", token);
		}
	}, [token]);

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
					gap="xl"
					style={{ flexWrap: "wrap" }}
				>
					<Box style={{ flex: 1 }} maw="430px" miw="330px">
						<Stack gap="md">
							<Skeleton visible={isLoadingState}>
								{book?.coverUrl && (
									<Image
										ref={imageRef}
										src={(() => {
											const url = buildImageUrl(book.coverUrl);
											return `${url}${url.includes("?") ? "&" : "?"}width=1000&format=webp`;
										})()}
										alt={`Cover for ${book?.title ? book.title : "Unknown Title"}`}
										fit="cover"
										radius="md"
										crossOrigin="anonymous"
										onClick={() => setShowCover(true)}
										onError={(e) => {
											console.error("[book] Image failed to load:", {
												src: e.currentTarget.src,
												coverUrl: book?.coverUrl,
												builtUrl: book?.coverUrl
													? buildImageUrl(book.coverUrl)
													: undefined,
											});
										}}
										onLoad={() => {
											console.log("[book] Image loaded successfully:", {
												coverUrl: book?.coverUrl,
												builtUrl: book?.coverUrl
													? buildImageUrl(book.coverUrl)
													: undefined,
											});
										}}
										style={{ cursor: "pointer" }}
									/>
								)}
								{!book?.coverUrl && !isLoadingState && (
									<Box
										style={{
											width: "100%",
											aspectRatio: "1",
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
							</Skeleton>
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
														icon={isPlaying ? "lucide:pause" : "lucide:play"}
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
											{/* <span
												style={{
													display: "inline",
												}}
												className="hidden-below-500"
											>
												{isPlaying ? "Pause" : "Play"}
											</span> */}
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
											// variant={isDownloaded ? "filled" : "subtle"}
											variant="transparent"
											size="md"
											onClick={() => {
												if (!isDownloaded) {
													// TODO: Implement download functionality
													// const downloadUrl = book?.coverUrl
													//   ? `/api/items/${book.id}/download`
													//   : "#";
													// if (downloadUrl !== "#") {
													//   window.open(downloadUrl, "_blank");
													// }
													setIsDownloaded(true);
												} else {
													// TODO: Handle removing download
													setIsDownloaded(false);
												}
											}}
											leftSection={
												!isDownloaded ? (
													<Icon icon="lucide:download" width={18} height={18} />
												) : (
													<Icon
														icon="lucide:hard-drive"
														width={18}
														height={18}
													/>
												)
											}
											style={{
												color: isDownloaded
													? "var(--mantine-color-primary)"
													: "var(--mantine-color-dimmed)",
											}}
										>
											{/* <span
												style={{
													display: "inline",
												}}
												className="hidden-below-500"
											>
												{isDownloaded
													? formatSize(book?.size || 0)
													: "Download"}
											</span> */}
										</Button>
									</Tooltip>
									<Tooltip label={isFinished ? "Finished" : "Mark as Finished"}>
										<Button
											// variant={isFinished ? "filled" : "subtle"}
											variant="transparent"
											size="md"
											onClick={() => setIsFinished(!isFinished)}
											leftSection={
												<Icon
													icon={
														isFinished
															? "lucide:circle-check-big"
															: "lucide:circle"
													}
													width={18}
													height={18}
												/>
											}
											style={{
												color: isFinished
													? "var(--mantine-color-primary)"
													: "var(--mantine-color-dimmed)",
											}}
										>
											{/* <span
												style={{
													display: "inline",
												}}
												className="hidden-below-500"
											>
												{isFinished ? "Finished" : "Finish"}
											</span> */}
										</Button>
									</Tooltip>
									<Popover
										opened={moreOptionsOpen}
										onChange={setMoreOptionsOpen}
										position="bottom-end"
										shadow="md"
										// withArrow
									>
										<Popover.Target>
											<Button
												variant="transparent"
												size="md"
												onClick={() => setMoreOptionsOpen((open) => !open)}
												leftSection={
													<Icon icon="lucide:ellipsis" width={18} height={18} />
												}
												style={{
													color: "var(--mantine-color-dimmed)",
												}}
											/>
										</Popover.Target>
										<Popover.Dropdown p="xs">
											<Stack gap={6}>
												<Button
													variant="subtle"
													size="xs"
													justify="flex-start"
													onClick={() => {
														setIsFinished((prev) => !prev);
														setMoreOptionsOpen(false);
													}}
												>
													{isFinished
														? "Mark as unfinished"
														: "Mark as finished"}
												</Button>
												<Text size="xs" c="dimmed">
													More options coming soon
												</Text>
											</Stack>
										</Popover.Dropdown>
									</Popover>
								</Group>
							)}
						</Stack>
					</Box>
					<Stack gap="md" style={{ flex: 1 }} miw="330px">
						<Paper withBorder p="0" radius="md">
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
									<Table>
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
						</Paper>
					</Stack>
				</Group>

				{/* Key Information Section */}

				{isLoadingState ? (
					<Paper withBorder className="mantine-Table-td">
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
					</Paper>
				) : (
					book?.description && (
						<Paper withBorder className="mantine-Table-td" radius="md">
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
										</Table.Td>
									</Table.Tr>
								</Table.Tbody>
							</Table>
						</Paper>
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
