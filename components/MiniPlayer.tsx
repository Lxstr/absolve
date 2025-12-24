import {
  Box,
  Group,
  Text,
  ActionIcon,
  Progress,
  Paper,
  Loader,
} from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePlayer, getProgress, playBook } from "../utils/player";
import { usePlayerPreferences } from "../utils/preferences";
import { BookCover } from "./book-cover/BookCover";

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

  // Early return AFTER all hooks are called
  if (!isVisible || !book) return null;

  const progress = getProgress(currentTime, duration);

  const handlePlayPause = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!book?.id) return;
    await playBook(book.id, {
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
    });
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
      className="bg-toolbar"
      withBorder={false}
      radius="0"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
      }}
    >
      {/* Progress bar at top */}
      <Progress
        value={progress}
        size={3}
        radius={0}
        color="var(--mantine-color-dark-3)"
        style={{ position: "absolute", top: -3, left: 0, right: 0 }}
      />

      <Box m="6px">
        <Group gap="sm" wrap="nowrap" justify="space-between">
          <Group align="center" gap="xs" wrap="nowrap">
            <BookCover
              coverUrl={book.coverUrl}
              title={book.title}
              maxHeight={46}
              minHeight={46}
              radius="sm"
            />
            <Box>
              <Text size="sm" fw={500} lineClamp={1}>
                {book.title}
              </Text>
              <Text size="xs" c="dimmed" lineClamp={1}>
                {book.author || "Unknown Author"}
              </Text>
            </Box>
          </Group>

          <Group gap="sm" wrap="nowrap" px="xs">
            {isLoading ? (
              <Loader size="sm" px="lg" />
            ) : (
              <>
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
                    icon={
                      isPlaying ? "tabler:player-pause" : "tabler:player-play"
                    }
                    // icon={isPlaying ? "ph:pause-duotone" : "ph:play-duotone"}
                    width={22}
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
                      width={22}
                    />
                  </ActionIcon>
                )}
              </>
            )}
          </Group>
        </Group>
      </Box>
    </Paper>
  );
}
