import { Box, Skeleton } from "@mantine/core";
import { useEffect, useRef } from "react";
import { navigate } from "vike/client/router";
import type { Book } from "../../utils/types";
import { BookCard } from "../book-card/BookCard";

interface VerticalBookGridProps {
  books: Book[];
  isLoading: boolean;
  minCardSize: number;
  openMenuId: string | null;
  onMenuChange: (opened: boolean, bookId: string) => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}

export function VerticalBookGrid({
  books,
  isLoading,
  minCardSize,
  openMenuId,
  onMenuChange,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: VerticalBookGridProps) {
  const observerTargetRef = useRef<HTMLDivElement>(null);
  const onLoadMoreRef = useRef(onLoadMore);

  // Keep the callback ref up to date
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  // Intersection Observer for infinite scroll
  useEffect(() => {
    if (!hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          onLoadMoreRef.current();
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
  }, [hasNextPage, isFetchingNextPage]);

  // CSS Grid with auto-fill - browser calculates columns automatically
  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(auto-fill, minmax(${minCardSize}px, 1fr))`,
    gap: "16px", // md spacing
  };

  if (isLoading && books.length === 0) {
    // Create enough skeletons - CSS will handle the layout
    return (
      <div style={gridStyle}>
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton
            key={`loading-skeleton-${Date.now()}-${i}`}
            style={{
              aspectRatio: "1/1",
              height: "100%",
            }}
            radius="md"
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <div style={gridStyle}>
        {books.map((book) => (
          <BookCard
            key={book.id}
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
              onMenuChange(opened, book.id);
            }}
          />
        ))}
        {/* Observer target for infinite scroll - spans all columns */}
        {hasNextPage && (
          <div
            ref={observerTargetRef}
            style={{
              gridColumn: `1 / -1`,
              minWidth: "1px",
              height: "1px",
            }}
          />
        )}
        {/* Loading skeletons for next page - CSS will handle the layout */}
        {hasNextPage && isFetchingNextPage &&
          Array.from({ length: 6 }, (_, i) => (
            <Skeleton
              key={`next-page-skeleton-${Date.now()}-${i}`}
              height={minCardSize}
              radius="md"
            />
          ))}
      </div>
      {books.length === 0 && !isLoading && (
        <Box py="xl" ta="center">
          No books found in your library.
        </Box>
      )}
    </>
  );
}
