import { Image, Skeleton } from "@mantine/core";
import { useState, useMemo } from "react";
import { useImageUrl } from "../../utils/imageUrl";

// Inner component that manages its own loading state
// Keyed by coverUrl so it remounts and resets state when URL changes
export function BookCoverImage({
  coverUrl,
  title,
  height,
  radius = "sm",
  timestamp,
}: {
  coverUrl?: string;
  title?: string;
  height?: number;
  radius?: string;
  timestamp?: number | string;
}) {
  const [imageLoading, setImageLoading] = useState(true);
  const buildImageUrl = useImageUrl();

  const imageUrl = useMemo(() => {
    if (!coverUrl) return undefined;
    const baseUrl = buildImageUrl(
      coverUrl,
      timestamp ? { timestamp } : undefined,
    );
    return `${baseUrl}?width=${height ? height * 2 : 120}&format=webp`;
  }, [coverUrl, buildImageUrl, timestamp, height]);

  if (!coverUrl || !imageUrl) {
    return <Skeleton height={height} />;
  }

  return (
    <div
      style={{
        position: "relative",
        // height: `${height}px`,
        // width: `${height}px`,
      }}
    >
      {imageLoading && (
        <Skeleton height={height} style={{ position: "absolute", inset: 0 }} />
      )}
      <Image
        radius={radius}
        src={imageUrl}
        alt={`Cover for ${title}`}
        mah={height}
        maw={height}
        fit="cover"
        loading="lazy"
        fallbackSrc={`https://placehold.co/${height}x${height}?text=No Cover Found`}
        style={{
          imageRendering: "auto",
          opacity: imageLoading ? 0 : 1,
          transition: "opacity 0.2s",
          //   width: `${height}px`,
          //   height: `${height}px`,
        }}
        onLoad={() => setImageLoading(false)}
        onError={() => setImageLoading(false)}
      />
    </div>
  );
}
