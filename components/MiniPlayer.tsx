import {
  Box,
  Group,
  Text,
  ActionIcon,
  Image,
  Progress,
  Paper,
  Loader,
} from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePlayer, getProgress } from "../utils/player";
import { usePlayerPreferences } from "../utils/preferences";
import { useImageUrl } from "../utils/imageUrl";
import { useUI } from "../utils/ui";
import { useMemo } from "react";

export function MiniPlayer() {
  const {
    book,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    isVisible,
    expand,
  } = usePlayer();

  const { miniSkipBackward, miniSkipForward } = usePlayerPreferences();
  const { isNavbarVisible } = useUI();
  const buildImageUrl = useImageUrl();

  // Build cover URL - memoized to prevent unnecessary re-renders
  // Hook must be called unconditionally (before early return checks)
  const coverSrc = useMemo(() => {
    if (!book?.coverUrl) return undefined;
    return `${buildImageUrl(book.coverUrl)}?width=120&format=webp`;
  }, [book?.coverUrl, buildImageUrl]);

  // Early return AFTER all hooks are called
  if (!isVisible || !book) return null;

  const progress = getProgress(currentTime, duration);

  const handlePlayPause = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.playPause();
  };

  const handleSkipBackward = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (miniSkipBackward === null) return;
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.seekBackward({ value: miniSkipBackward });
  };

  const handleSkipForward = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (miniSkipForward === null) return;
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.seekForward({ value: miniSkipForward });
  };

  return (
    <Paper
      id="mini-player"
      onClick={expand}
      // className="player bg-toolbar!"
      className={`bg-toolbar! transition-transform duration-600 ease-out will-change-transform ${
        isNavbarVisible ? "translate-y-0" : "translate-y-full"
      }`}
      withBorder={false}
      radius="0"
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        // zIndex and cursor are handled by CSS
      }}
    >
      {/* Progress bar at top */}
      <Progress
        value={progress}
        size={3}
        radius={0}
        color="var(--mantine-color-dark-3)"
        style={{ position: "absolute", top: 0, left: 0, right: 0 }}
      />

      <Box
        p="xs"
        // style={{
        //   backgroundColor: "var(--mantine-color-light-8)",
        //   borderTop: "1px solid var(--mantine-color-light-5)",
        // }}
      >
        <Group gap="sm" wrap="nowrap">
          {/* Cover art */}
          <Image
            src={coverSrc}
            alt={book.title}
            w={48}
            h={48}
            radius="sm"
            fallbackSrc="https://placehold.co/48x48?text=♪"
          />

          {/* Book info */}
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Text size="sm" fw={500} lineClamp={1}>
              {book.title}
            </Text>
            <Text size="xs" c="dimmed" lineClamp={1}>
              {book.author || "Unknown Author"}
            </Text>
          </Box>

          {isLoading ? (
            <Loader size="sm" />
          ) : (
            <Group gap="sm" wrap="nowrap">
              {/* Skip Backward (if enabled) */}
              {miniSkipBackward !== null && (
                <ActionIcon
                  variant="transparent"
                  size="lg"
                  radius="xl"
                  onClick={handleSkipBackward}
                  c="dimmed"
                >
                  <Icon
                    icon={`tabler:rewind-backward-${miniSkipBackward}`}
                    width={20}
                  />
                </ActionIcon>
              )}

              {/* Play/Pause */}
              <ActionIcon
                variant="transparent"
                size="lg"
                radius="xl"
                onClick={handlePlayPause}
                c="dimmed"
              >
                <Icon
                  icon={isPlaying ? "ph:pause-duotone" : "ph:play-duotone"}
                  width={24}
                />
              </ActionIcon>

              {/* Skip Forward (if enabled) */}
              {miniSkipForward !== null && (
                <ActionIcon
                  variant="transparent"
                  size="lg"
                  radius="xl"
                  onClick={handleSkipForward}
                  c="dimmed"
                >
                  <Icon
                    icon={`tabler:rewind-forward-${miniSkipForward}`}
                    width={20}
                  />
                </ActionIcon>
              )}
            </Group>
          )}
        </Group>
      </Box>
    </Paper>
  );
}
