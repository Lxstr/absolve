import {
  Box,
  Stack,
  Group,
  Text,
  ActionIcon,
  Image,
  Slider,
  Button,
  Modal,
  ScrollArea,
  Container,
  Paper,
  Menu,
  Loader,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { Icon } from "@iconify/react";
import {
  usePlayer,
  formatTime,
  getProgress,
  getPreviousChapterTime,
  getNextChapterTime,
  playBook,
} from "../utils/player";
import { usePlayerPreferences, SKIP_VALUES } from "../utils/preferences";
import { useState, useMemo, useEffect, useRef } from "react";
import { CoverModal } from "./CoverModal";
import { useImageUrl } from "../utils/imageUrl";
import PlayerSettings from "./PlayerSettings";
import { AbsAudioPlayer } from "../plugins/capacitor";

export function ExpandedPlayer() {
  const {
    book,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    playbackRate,
    chapters,
    playbackSession,
    isExpanded,
    collapse,
    hide,
    reset,
    setPlaybackRate,
  } = usePlayer();

  const {
    skipBackward,
    skipForward,
    showChapterProgress,
    showTotalProgress,
    showCurrentChapter,
    showPlayerTitle,
    showPlayerAuthor,
    showNextPreviousButtons,
    showSecondaryControls,
    secondaryControlsOnScreen,
    secondaryControlsInMenu,
    secondaryControlsPosition,
    setSkipBackward,
    setSkipForward,
  } = usePlayerPreferences();

  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showTimer, setShowTimer] = useState(false);
  const [showSkipSettings, setShowSkipSettings] = useState(false);
  const [showChapters, setShowChapters] = useState(false);
  const [showCover, setShowCover] = useState(false);
  const [showPlayerSettings, setShowPlayerSettings] = useState(false);
  const buildImageUrl = useImageUrl();
  const isScrollingRef = useRef(false);

  // Prefer chapters from store; fallback to playback session (if provided by native player)
  const effectiveChapters: Array<{
    title: string;
    start: number;
    end: number;
  }> = (chapters?.length ? chapters : playbackSession?.chapters) ?? [];

  const isMobile = useMediaQuery("(max-width: 768px)");

  // Debug: Log chapters on Android
  useEffect(() => {
    if (effectiveChapters.length > 0) {
      console.log(
        `[ExpandedPlayer] Loaded ${effectiveChapters.length} chapters`,
      );
    }
  }, [effectiveChapters.length]);

  // Build cover URL - memoized to prevent unnecessary re-renders
  const coverSrc = useMemo(() => {
    if (!book?.coverUrl) return undefined;
    return `${buildImageUrl(book.coverUrl)}?width=1500&format=webp`;
  }, [book?.coverUrl, buildImageUrl]);

  // Memoize current chapter to avoid recalculating on every render
  // If currentTime is within 1s of a chapter start (and >= that start), prefer that chapter
  // This ensures correct chapter is shown immediately when switching chapters
  const currentChapterData = useMemo(() => {
    if (!effectiveChapters.length) return null;

    // First, check if we're at or very close to any chapter start (within 1 second past it)
    // This handles the case where we just switched chapters but currentTime
    // might be slightly before the chapter start due to timing
    const nearChapterStart = effectiveChapters.find((ch) => {
      const distanceToStart = currentTime - ch.start;
      // If within 1 second past chapter start, prefer this chapter
      return (
        distanceToStart >= 0 && distanceToStart <= 1 && currentTime < ch.end
      );
    });

    if (nearChapterStart) {
      return nearChapterStart;
    }

    // Otherwise, find chapter using normal range check
    return (
      effectiveChapters.find(
        (ch) => currentTime >= ch.start && currentTime < ch.end,
      ) || null
    );
  }, [effectiveChapters, currentTime]);

  if (!isExpanded || !book) return null;

  const progress = getProgress(currentTime, duration);
  const remaining = duration - currentTime;

  const handlePlayPause = async () => {
    if (!book?.id) return;
    await playBook(book.id, {
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl,
      chapters: chapters,
    });
  };

  const handleSeek = async (value: number) => {
    const newTime = (value / 100) * duration;
    await AbsAudioPlayer.seek({ value: newTime });
  };

  const handleSkipBack = async () => {
    if (skipBackward === null) return;
    await AbsAudioPlayer.seekBackward({ value: skipBackward });
  };

  const handleSkipForward = async () => {
    if (skipForward === null) return;
    await AbsAudioPlayer.seekForward({ value: skipForward });
  };

  const handleSpeedChange = async (speed: number, closeMenu = true) => {
    await AbsAudioPlayer.setPlaybackSpeed({ value: speed });
    setPlaybackRate(speed);
    if (closeMenu) setShowSpeedMenu(false);
  };

  const handleChapterSelect = async (startTime: number) => {
    try {
      await AbsAudioPlayer.seek({ value: startTime });
      setShowChapters(false);
    } catch (error) {
      console.error("[ExpandedPlayer] Chapter select error:", error);
    }
  };

  const handlePreviousChapter = async () => {
    try {
      const prevTime = getPreviousChapterTime(currentTime, effectiveChapters);
      console.log("[ExpandedPlayer] Previous chapter:", prevTime);
      await AbsAudioPlayer.seek({ value: prevTime });
    } catch (error) {
      console.error("[ExpandedPlayer] Previous chapter error:", error);
    }
  };

  const handleNextChapter = async () => {
    try {
      const nextTime = getNextChapterTime(currentTime, effectiveChapters);
      console.log("[ExpandedPlayer] Next chapter:", nextTime);
      if (nextTime !== null) {
        await AbsAudioPlayer.seek({ value: nextTime });
      }
    } catch (error) {
      console.error("[ExpandedPlayer] Next chapter error:", error);
    }
  };

  const handleClosePlayer = async () => {
    // Stop playback
    if (isPlaying) {
      await AbsAudioPlayer.playPause();
    }
    // Hide player and reset state
    hide();
    reset();
  };

  // Calculate chapter progress values
  // Ensure progress is 0% when at or very close to chapter start (within 1s)
  // This ensures chapter progress resets to start when switching chapters,
  // even if currentTime is slightly before the chapter start due to timing
  const chapterProgress = currentChapterData
    ? (() => {
        const timeInChapter = currentTime - currentChapterData.start;
        const chapterDuration =
          currentChapterData.end - currentChapterData.start;
        // If within 1 second of chapter start, show 0% progress
        if (timeInChapter <= 1) {
          return 0;
        }
        return Math.min(100, (timeInChapter / chapterDuration) * 100);
      })()
    : 0;
  const chapterRemaining = currentChapterData
    ? currentChapterData.end - currentTime
    : 0;

  const secondaryControlsContent =
    secondaryControlsOnScreen.length > 0 ? (
      <>
        {secondaryControlsOnScreen.includes("speed") && (
          <ActionIcon
            variant="transparent"
            size="lg"
            className="overflow-visible"
            onClick={() => setShowSpeedMenu(true)}
          >
            <Text
              size="lg"
              className="font-semibold!"
              style={{ pointerEvents: "none" }}
            >
              {playbackRate}x
            </Text>
          </ActionIcon>
        )}

        {secondaryControlsOnScreen.includes("timer") && (
          <ActionIcon
            variant="transparent"
            size="lg"
            onClick={() => setShowTimer(true)}
          >
            <Icon
              icon="lucide:timer"
              width={22}
              style={{ pointerEvents: "none" }}
            />
          </ActionIcon>
        )}

        {secondaryControlsOnScreen.includes("chapters") && (
          <ActionIcon
            variant="transparent"
            size="lg"
            onClick={() => setShowChapters(true)}
            disabled={!chapters?.length}
          >
            <Icon
              icon="lucide:list"
              width={22}
              style={{ pointerEvents: "none" }}
            />
          </ActionIcon>
        )}

        {secondaryControlsOnScreen.includes("bookmark") && (
          <ActionIcon variant="transparent" size="lg">
            <Icon
              icon="lucide:bookmark"
              width={22}
              style={{ pointerEvents: "none" }}
            />
          </ActionIcon>
        )}
      </>
    ) : null;

  return (
    <Paper
      className="player"
      id="expanded-player"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        // display: "flex",
        // flexDirection: "column",
        // justifyContent: "space-between",
        // height: "100vh",
        overflow: "hidden",
      }}
    >
      <Container size="sm" h="100vh">
        <Stack className="flex flex-col h-full max-h-full justify-between!">
          <Group justify="space-between" w="100%" px="0" py="lg" className="">
            <ActionIcon variant="transparent" size="lg" onClick={collapse}>
              <Icon icon="lucide:chevron-down" width={22} />
            </ActionIcon>
            {/* <Text size="sm" >
						Now Playing
					</Text> */}
            {secondaryControlsPosition === "top" && secondaryControlsContent}
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="transparent" size="lg">
                  <Icon icon="lucide:more-vertical" width={22} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("speed") && (
                    <Menu.Item
                      leftSection={
                        playbackRate === 1 ? (
                          <Icon icon="fluent:top-speed-16-regular" width={20} />
                        ) : (
                          <Text size="sm" className="font-medium!">
                            {playbackRate}x
                          </Text>
                        )
                      }
                      onClick={() => setShowSpeedMenu(true)}
                    >
                      Playback Speed
                    </Menu.Item>
                  )}
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("timer") && (
                    <Menu.Item
                      leftSection={
                        <Icon icon="fluent:timer-16-regular" width={20} />
                      }
                      onClick={() => setShowTimer(true)}
                    >
                      Sleep Timer
                    </Menu.Item>
                  )}
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("chapters") && (
                    <Menu.Item
                      leftSection={
                        <Icon icon="fluent:list-16-regular" width={20} />
                      }
                      onClick={() => setShowChapters(true)}
                      disabled={!chapters?.length}
                    >
                      Chapters
                    </Menu.Item>
                  )}
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("bookmark") && (
                    <Menu.Item
                      leftSection={
                        <Icon icon="fluent:bookmark-16-regular" width={20} />
                      }
                      onClick={() => {
                        // TODO: Implement bookmark functionality
                      }}
                    >
                      Bookmark
                    </Menu.Item>
                  )}
                {showSecondaryControls &&
                  secondaryControlsInMenu.length > 0 && <Menu.Divider />}
                <Menu.Item
                  leftSection={
                    <Icon icon="fluent:settings-16-regular" width={20} />
                  }
                  onClick={() => setShowPlayerSettings(true)}
                >
                  Player Settings
                </Menu.Item>
                <Menu.Divider />
                {/* <Menu.Item
									leftSection={<Icon icon="lucide:minimize-2" width={18} />}
									onClick={collapse}
								>
									Minimize
								</Menu.Item> */}
                <Menu.Item
                  leftSection={<Icon icon="lucide:x" width={20} />}
                  onClick={handleClosePlayer}
                  color="red"
                >
                  Close Player
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              minHeight: 0,
              maxHeight: "max-content",
              maxWidth: "500px",
              marginLeft: "auto",
              marginRight: "auto",
              overflow: "hidden",
            }}
          >
            <Image
              src={coverSrc}
              alt={book.title}
              radius="md"
              fallbackSrc="https://placehold.co/280x280?text=♪"
              onClick={() => setShowCover(true)}
              fit="contain"
              style={{
                maxWidth: "100%",
                maxHeight: "100%",
                minHeight: 0,
                aspectRatio: "1",
                cursor: "pointer",
              }}
            />
          </div>
          {/* Cover & Info */}
          <Stack
            align="center"
            gap="lg"
            // style={{ minHeight: 0, flex: 1 }}
            py="md"
            justify="center"
          >
            <Stack
              align="center"
              gap={4}
              w="100%"
              // maw={320}
            >
              {showPlayerTitle && (
                <Text size="lg" fw={550} ta="center" lineClamp={2}>
                  {book.title}
                </Text>
              )}
              {showPlayerAuthor && (
                <Text size="md" ta="center">
                  {book.author || "Unknown Author"}
                </Text>
              )}
              {showCurrentChapter && currentChapterData && (
                <Group justify="center" gap="xs">
                  {/* <Icon icon="lucide:list" width={14} color="gray" /> */}
                  <Text size="md" ta="center">
                    {currentChapterData.title}
                  </Text>
                </Group>
              )}
            </Stack>
          </Stack>
          <div className="w-full">
            {showChapterProgress && currentChapterData && (
              <div>
                <Slider
                  value={chapterProgress}
                  onChangeEnd={handleSeek}
                  size="xs"
                  label={null}
                  mb="xs"
                  // color="var(--mantine-color-dark-1)"
                />
                <Group justify="space-between" mb="md">
                  <Text size="sm">
                    {formatTime(currentTime - currentChapterData.start)}
                  </Text>
                  <Text size="sm">-{formatTime(chapterRemaining)}</Text>
                </Group>
              </div>
            )}

            {/* Progress slider */}
            {showTotalProgress && (
              <div>
                <Slider
                  value={progress}
                  onChange={handleSeek}
                  size="xs"
                  // color="var(--mantine-color-dark-1)"
                  label={null}
                  mb="xs"
                  disabled={showChapterProgress}
                />
                <Group justify="space-between">
                  <Text size="sm">{formatTime(currentTime)}</Text>
                  <Text size="sm">-{formatTime(remaining)}</Text>
                </Group>
              </div>
            )}
          </div>
          {/* Main controls */}
          <Group justify="center" gap="lg" mb="lg" wrap="nowrap">
            {showNextPreviousButtons && (
              <ActionIcon
                variant="transparent"
                size="xl"
                onClick={handlePreviousChapter}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  handlePreviousChapter();
                }}
              >
                <Icon icon="fluent:arrow-previous-16-filled" width={22} />
              </ActionIcon>
            )}
            {skipBackward !== null && (
              <ActionIcon
                variant="transparent"
                size="xl"
                onClick={handleSkipBack}
              >
                <Icon
                  icon={`tabler:rewind-backward-${skipBackward}`}
                  width={22}
                />
              </ActionIcon>
            )}

            <ActionIcon
              variant="transparent"
              size={46}
              onClick={handlePlayPause}
              mx="md"
              disabled={isLoading}
              className="bg-transparent!"
            >
              {isLoading ? (
                <Loader size="md" />
              ) : (
                <Icon
                  // icon={
                  //   isPlaying
                  //     ? "fluent:pause-16-regular"
                  //     : "fluent:play-16-regular"
                  // }
                  icon={isPlaying ? "ph:pause-duotone" : "ph:play-duotone"}
                  width={46}
                />
              )}
            </ActionIcon>

            {skipForward !== null && (
              <ActionIcon
                variant="transparent"
                size="xl"
                onClick={handleSkipForward}
              >
                <Icon
                  icon={`tabler:rewind-forward-${skipForward}`}
                  width={22}
                />
              </ActionIcon>
            )}
            {showNextPreviousButtons && (
              <ActionIcon
                variant="transparent"
                size="xl"
                onClick={handleNextChapter}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  handleNextChapter();
                }}
              >
                <Icon icon="fluent:arrow-next-16-filled" width={22} />
              </ActionIcon>
            )}
          </Group>
          <Group
            className="secondary-controls"
            justify="space-around"
            gap="lg"
            mb="lg"
            wrap="nowrap"
          >
            {secondaryControlsPosition === "bottom" && (
              <>{secondaryControlsContent}</>
            )}
          </Group>

          {/* Player Settings Modal */}
          <Modal
            opened={showPlayerSettings}
            onClose={() => setShowPlayerSettings(false)}
            title="Player Settings"
            centered
          >
            <PlayerSettings />
          </Modal>

          {/* Speed Menu Modal */}
          <Modal
            opened={showSpeedMenu}
            onClose={() => setShowSpeedMenu(false)}
            title="Playback Speed"
            centered
          >
            <Stack gap="xs">
              {/* {speeds.map((speed) => (
              <Button
                key={speed}
                variant={playbackRate === speed ? "filled" : "transparent"}
                onClick={() => handleSpeedChange(speed)}
                fullWidth
              >
                {speed}x
              </Button>
            ))}
            <Divider my="md" /> */}
              <Group justify="center" align="center" gap="xs" py="md">
                <ActionIcon
                  variant="outline"
                  size="md"
                  className="flex-1 overflow-visible"
                  onClick={() => {
                    const newSpeed = Math.max(
                      0.5,
                      Math.round((playbackRate - 0.05) * 100) / 100,
                    );
                    handleSpeedChange(newSpeed, false);
                  }}
                >
                  <Icon icon="lucide:minus" width={16} />
                </ActionIcon>
                <Text
                  size="sm"
                  fw={600}
                  ta="center"
                  className="flex-1 overflow-visible"
                >
                  {playbackRate}x
                </Text>
                <ActionIcon
                  className="flex-1"
                  variant="outline"
                  size="md"
                  onClick={() => {
                    const newSpeed = Math.min(
                      3,
                      Math.round((playbackRate + 0.05) * 100) / 100,
                    );
                    handleSpeedChange(newSpeed, false);
                  }}
                >
                  <Icon icon="lucide:plus" width={16} />
                </ActionIcon>
              </Group>
            </Stack>
          </Modal>

          {/*  Timer Modal */}
          <Modal
            opened={showTimer}
            onClose={() => setShowTimer(false)}
            title="Timer"
            centered
          >
            <Stack gap="xs">
              {[5, 10, 15, 30, 45, 60, 90].map((mins) => (
                <Button
                  key={mins}
                  variant="transparent"
                  onClick={() => {
                    // TODO: Implement  timer
                    setShowTimer(false);
                  }}
                  fullWidth
                >
                  {mins} minutes
                </Button>
              ))}
              <Button
                variant="transparent"
                onClick={() => setShowTimer(false)}
                fullWidth
              >
                End of chapter
              </Button>
            </Stack>
          </Modal>

          {/* Skip Settings Modal */}
          <Modal
            opened={showSkipSettings}
            onClose={() => setShowSkipSettings(false)}
            title="Skip Duration"
            centered
          >
            <Stack gap="md">
              <Box>
                <Text size="sm" fw={500} mb="xs">
                  Skip Backward
                </Text>
                <Group gap="xs">
                  <Button
                    variant={skipBackward === null ? "filled" : "light"}
                    size="compact-sm"
                    onClick={() => setSkipBackward(null)}
                  >
                    None
                  </Button>
                  {SKIP_VALUES.map((value) => (
                    <Button
                      key={value}
                      variant={skipBackward === value ? "filled" : "light"}
                      size="compact-sm"
                      onClick={() => setSkipBackward(value)}
                    >
                      {value}s
                    </Button>
                  ))}
                </Group>
              </Box>
              <Box>
                <Text size="sm" fw={500} mb="xs">
                  Skip Forward
                </Text>
                <Group gap="xs">
                  <Button
                    variant={skipForward === null ? "filled" : "light"}
                    size="compact-sm"
                    onClick={() => setSkipForward(null)}
                  >
                    None
                  </Button>
                  {SKIP_VALUES.map((value) => (
                    <Button
                      key={value}
                      variant={skipForward === value ? "filled" : "light"}
                      size="compact-sm"
                      onClick={() => setSkipForward(value)}
                    >
                      {value}s
                    </Button>
                  ))}
                </Group>
              </Box>
            </Stack>
          </Modal>

          {/* Chapters Modal */}
          <Modal
            opened={showChapters}
            onClose={() => setShowChapters(false)}
            title="Chapters"
            centered
            size="md"
            fullScreen={isMobile}
            styles={{
              body: {
                padding: 0,
              },
            }}
          >
            <ScrollArea
              onScrollPositionChange={() => {
                isScrollingRef.current = true;
                // Reset after a short delay to allow click events after scroll stops
                setTimeout(() => {
                  isScrollingRef.current = false;
                }, 150);
              }}
            >
              <Stack gap="xs" px="md">
                {effectiveChapters.map((chapter) => {
                  const isCurrentChapter =
                    currentTime >= chapter.start && currentTime < chapter.end;
                  return (
                    <Button
                      key={chapter.start}
                      variant={isCurrentChapter ? "light" : "subtle"}
                      onClick={(e) => {
                        // Prevent click if we were just scrolling
                        if (isScrollingRef.current) {
                          e.preventDefault();
                          e.stopPropagation();
                          return;
                        }
                        handleChapterSelect(chapter.start);
                      }}
                      fullWidth
                      justify="space-between"
                      rightSection={
                        <Text size="xs">{formatTime(chapter.start)}</Text>
                      }
                    >
                      <Text size="sm" truncate style={{ textAlign: "left" }}>
                        {chapter.title}
                      </Text>
                    </Button>
                  );
                })}
              </Stack>
            </ScrollArea>
          </Modal>

          {/* Cover Fullscreen Modal */}
          <CoverModal
            opened={showCover}
            onClose={() => setShowCover(false)}
            coverUrl={book.coverUrl}
            title={book.title}
          />
        </Stack>
      </Container>
    </Paper>
  );
}
