import { Card, Image, Text, Title, Skeleton, Box, Loader } from "@mantine/core";
import { useState } from "react";
import type { Book } from "../pages/index/+data.js";

interface BookCardProps {
  book?: Book;
  onClick?: () => void;
}

// Inner component that manages its own loading state
// Keyed by coverUrl so it remounts and resets state when URL changes
function BookCoverImage({
  coverUrl,
  title,
  height,
}: {
  coverUrl?: string;
  title?: string;
  height?: number;
}) {
  const [imageLoading, setImageLoading] = useState(true);

  if (!coverUrl) {
    return <Skeleton height={height} />;
  }

  return (
    <div style={{ position: "relative", height: `${height}px` }}>
      {imageLoading && (
        <Skeleton height={height} style={{ position: "absolute", inset: 0 }} />
      )}
      <Image
        radius="md"
        src={coverUrl}
        alt={`Cover for ${title}`}
        height={height}
        fit="cover"
        loading="lazy"
        style={{
          imageRendering: "auto",
          opacity: imageLoading ? 0 : 1,
          transition: "opacity 0.2s",
        }}
        onLoad={() => setImageLoading(false)}
        onError={() => setImageLoading(false)}
      />
    </div>
  );
}

export function BookCard({ book, onClick }: BookCardProps) {
  const { id, title, author, coverUrl } = book || {};
  const height = 200;
  return (
    <Card
      key={id}
      padding={0}
      style={{
        minWidth: `${height}px`,
        maxWidth: `${height}px`,
        flexShrink: 0,
        cursor: onClick ? "pointer" : "default",
      }}
      onClick={onClick}
    >
      <Card.Section>
        <BookCoverImage
          key={coverUrl}
          coverUrl={coverUrl}
          title={title}
          height={height}
        />
      </Card.Section>
      <Card.Section py="xs" px={0}>
        {title ? (
          <Title order={5} lineClamp={2}>
            {title}
          </Title>
        ) : (
          <Skeleton height={24} mb={4} />
        )}
        {author ? (
          <Text size="sm" c="dimmed" lineClamp={1}>
            {author}
          </Text>
        ) : (
          <Skeleton height={16} width="60%" />
        )}
      </Card.Section>
    </Card>
  );
}
