import { Box, Group, Text, ActionIcon, Image, Progress } from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePlayer, getProgress } from "../utils/player";
import { usePlayerPreferences } from "../utils/preferences";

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
    <Box
      id="mini-player"
      onClick={expand}
      style={{
        position: "fixed",
        bottom: 0, // Above footer nav
        left: 0,
        right: 0,
        zIndex: 100,
        cursor: "pointer",
      }}
      bg="white"
    >
      {/* Progress bar at top */}
      <Progress
        value={progress}
        size={3}
        radius={0}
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
            src={book.coverUrl}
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

          {/* Skip Backward (if enabled) */}
          {miniSkipBackward !== null && (
            <ActionIcon
              variant="transparent"
              size="lg"
              radius="xl"
              onClick={handleSkipBackward}
              loading={isLoading}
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
            loading={isLoading}
          >
            <Icon
              icon={isPlaying ? "lucide:pause" : "lucide:play"}
              width={20}
            />
          </ActionIcon>

          {/* Skip Forward (if enabled) */}
          {miniSkipForward !== null && (
            <ActionIcon
              variant="transparent"
              size="lg"
              radius="xl"
              onClick={handleSkipForward}
              loading={isLoading}
            >
              <Icon
                icon={`tabler:rewind-forward-${miniSkipForward}`}
                width={20}
              />
            </ActionIcon>
          )}
        </Group>
      </Box>
    </Box>
  );
}
