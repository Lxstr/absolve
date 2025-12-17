import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Box, Text, Title } from "@mantine/core";
import { BookCard } from "../../components/book-card/BookCard.js";
import type { Book } from "../../utils/types.js";
import { useSession, useAuthModal, useHasHydrated } from "../../utils/session";
import { authenticatedHttp } from "../../utils/http";
import { navigate } from "vike/client/router";

type PersonalizedShelf = {
	id: string;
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
	}>;
};

async function fetchContinueSeries(libraryId: string, token: string) {
	const response = await authenticatedHttp.get<PersonalizedShelf[]>(
		`/api/libraries/${libraryId}/personalized`,
		token,
	);

	const shelves = response.data ?? [];
	const continueSeriesShelf = shelves.find(
		(shelf) => shelf.id === "continue-series",
	);
	const entities = continueSeriesShelf?.entities ?? [];

	const books: Book[] = entities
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

	return books;
}

export default function HorizontalContinueSeries({
	libraryId,
	title,
}: {
	libraryId: string;
	title: string;
}) {
	const [openMenuId, setOpenMenuId] = useState<string | null>(null);
	const scrollContainerRef = useRef<HTMLDivElement>(null);

	const token = useSession((s) => s.token);
	const hasHydrated = useHasHydrated();
	const { openLogin } = useAuthModal();

	useEffect(() => {
		if (hasHydrated && !token) {
			openLogin();
		}
	}, [hasHydrated, token, openLogin]);

	const {
		data: books = [],
		isLoading,
		error,
	} = useQuery({
		queryKey: ["absplayer", "continue-series", libraryId],
		enabled: !!token,
		queryFn: () => {
			if (!token) throw new Error("No token available");
			return fetchContinueSeries(libraryId, token);
		},
		staleTime: 5 * 60 * 1000,
	});

	return (
		<>
			<Title order={4} mb="sm" pl="md">
				{title}
			</Title>

			{error && (
				<Alert color="red" title="Error" mb="md">
					{error instanceof Error ? error.message : String(error)}
					<br />
					<Text size="sm" c="dimmed" mt="xs">
						Check the server console for more details.
					</Text>
				</Alert>
			)}

			{!error && !isLoading && token && books.length === 0 && (
				<Text c="dimmed" pl="md">
					No series found to continue.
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
					{Array.from({ length: 6 }).map((_, idx) => (
						<BookCard key={`continue-series-skeleton-${idx}`} />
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
				</Box>
			)}
		</>
	);
}
