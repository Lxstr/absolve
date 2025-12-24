import { Image, Skeleton } from "@mantine/core";
import { useState, useMemo } from "react";
import { useImageUrl } from "../../utils/imageUrl";

// Inner component that manages its own loading state
// Keyed by coverUrl so it remounts and resets state when URL changes
export function BookCover({
  coverUrl,
  title,
  minHeight,
  maxHeight,
  radius = "sm",
  timestamp,
}: {
  coverUrl?: string;
  title?: string;
  minHeight?: number;
  maxHeight?: number;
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
    return `${baseUrl}?width=${maxHeight ? maxHeight * 2 : 120}&format=webp`;
  }, [coverUrl, buildImageUrl, timestamp, maxHeight]);

  if (!coverUrl || !imageUrl) {
    return <Skeleton mih={minHeight} maw={maxHeight} />;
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
        <Skeleton
          mah={maxHeight}
          maw={maxHeight}
          mih={minHeight}
          miw={minHeight}
          style={{ position: "absolute", inset: 0 }}
        />
      )}
      <Image
        radius={radius}
        src={imageUrl}
        alt={`Cover for ${title}`}
        mah={maxHeight}
        maw={maxHeight}
        mih={minHeight}
        miw={minHeight}
        fit="cover"
        loading="lazy"
        fallbackSrc={`https://placehold.co/${maxHeight}x${maxHeight}?text=No Cover Found`}
        style={{
          imageRendering: "auto",
          opacity: imageLoading ? 0 : 1,
          transition: "opacity 0.2s",
          //   width: `${height}px`,
          //   height: `${height}px`,
          aspectRatio: "1/1",
          width: "100%",
          height: "100%",
        }}
        onLoad={() => setImageLoading(false)}
        onError={() => setImageLoading(false)}
      />
    </div>
  );
}
