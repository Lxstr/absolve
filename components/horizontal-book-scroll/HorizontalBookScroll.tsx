import type { Book, UserMediaProgress } from "../../utils/types.js";
import { Text, Title, Alert, Box } from "@mantine/core";
import { BookCard } from "../../components/book-card/BookCard.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { useSession, useAuthModal, useHasHydrated } from "../../utils/session";

// Query keys specific to this page
const queryKeys = {
	books: (libraryId: string, sort: string, desc: number) =>
		["absplayer", "books", libraryId, sort, desc] as const,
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

export default function HorizontalBookScroll({
	endpoint,
	sortField,
	sortDesc,
	selection = "results",
	title,
}: {
	sortField: string;
	sortDesc: number;
	endpoint: string;
	selection?: string;
	title: string;
}) {
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const observerTargetRef = useRef<HTMLDivElement>(null);
	const queryClient = useQueryClient();
	const hasRestoredScrollRef = useRef(false);
	// Track which book card menu is currently open (by book ID)
	const [openMenuId, setOpenMenuId] = useState<string | null>(null);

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
		queryKey: queryKeys.books(endpoint, sortField, sortDesc),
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
			}>(queryKeys.books(endpoint, sortField, sortDesc));

			// Get the ETag for THIS specific page (if it exists in cache)
			const etag = queryData?.pages?.[pageParam as number]?.etag;
			const cachedPage = queryData?.pages?.[pageParam as number];

			const result = await fetchBooks({
				pageParam: pageParam as number,
				token,
				etag,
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

			return result;
		},
		enabled: !!token, // Only fetch when we have a token
		initialPageParam: 0,
		getNextPageParam: (lastPage) => lastPage.nextPage,
		// Use global staleTime (5 min) - data won't refetch on navigation if cached
		// ETag support means even when stale, server returns 304 if unchanged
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

	// Restore scroll position on client-side navigation, reset on page refresh
	// useLayoutEffect runs before paint, preventing visible scroll jump
	useLayoutEffect(() => {
		const container = scrollContainerRef.current;
		if (!container || isLoading || books.length === 0) return;
		if (hasRestoredScrollRef.current) return;

		hasRestoredScrollRef.current = true;

		// Check if this is a page refresh
		const navEntry = performance?.getEntriesByType?.("navigation")?.[0] as
			| PerformanceNavigationTiming
			| undefined;
		const isPageRefresh = navEntry?.type === "reload";

		if (isPageRefresh) {
			sessionStorage.removeItem("indexScrollPosition");
			return; // scrollLeft is already 0 on fresh mount
		}

		const savedPosition = sessionStorage.getItem("indexScrollPosition");
		if (savedPosition !== null) {
			container.scrollLeft = Number(savedPosition);
		}
	}, [isLoading, books.length]);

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
		<>
			<Title order={4} mb="sm" pl="md">
				{title}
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
			{(isLoading || !token) && books.length === 0 && (
				<Box
					pl="md"
					className="hide-scrollbar"
					style={{
						display: "flex",
						gap: "var(--mantine-spacing-md)",
						overflowX: "auto",
						overflowY: "hidden",
						paddingEnd: "var(--mantine-spacing-md)",
						WebkitOverflowScrolling: "touch",
					}}
				>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
					<BookCard></BookCard>
				</Box>
			)}
			{books.length > 0 && (
				<Box
					pl="md"
					ref={scrollContainerRef}
					className="hide-scrollbar"
					style={{
						display: "flex",
						gap: "1rem",
						overflowX: "auto",
						overflowY: "hidden",
						WebkitOverflowScrolling: "touch",
					}}
				>
					{books.map((book) => (
						<BookCard
							key={book.id}
							book={book}
							onClick={() => navigate(`/book/${book.id}`)}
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
										return <BookCard key={skeletonId} />;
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
