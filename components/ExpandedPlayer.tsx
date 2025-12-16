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
  Divider,
  ScrollArea,
  Container,
  Paper,
  Menu,
} from "@mantine/core";
import { Icon } from "@iconify/react";
import {
  usePlayer,
  formatTime,
  getProgress,
  getPreviousChapterTime,
  getNextChapterTime,
} from "../utils/player";
import { usePlayerPreferences, SKIP_VALUES } from "../utils/preferences";
import { useState, useMemo } from "react";
import { CoverModal } from "./CoverModal";
import { useImageUrl } from "../utils/imageUrl";
import PlayerSettings from "./PlayerSettings";

export function ExpandedPlayer() {
  const {
    book,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    playbackRate,
    chapters,
    isExpanded,
    collapse,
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

  // Memoize current chapter to avoid recalculating on every render
  const currentChapterData = useMemo(() => {
    if (!chapters?.length) return null;
    return (
      chapters.find((ch) => currentTime >= ch.start && currentTime < ch.end) ||
      null
    );
  }, [chapters, currentTime]);

  if (!isExpanded || !book) return null;

  const progress = getProgress(currentTime, duration);
  const remaining = duration - currentTime;

  const handlePlayPause = async () => {
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.playPause();
  };

  const handleSeek = async (value: number) => {
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    const newTime = (value / 100) * duration;
    await AbsAudioPlayer.seek({ value: newTime });
  };

  const handleSkipBack = async () => {
    if (skipBackward === null) return;
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.seekBackward({ value: skipBackward });
  };

  const handleSkipForward = async () => {
    if (skipForward === null) return;
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.seekForward({ value: skipForward });
  };

  const handleSpeedChange = async (speed: number, closeMenu = true) => {
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.setPlaybackSpeed({ value: speed });
    setPlaybackRate(speed);
    if (closeMenu) setShowSpeedMenu(false);
  };

  const handleChapterSelect = async (startTime: number) => {
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.seek({ value: startTime });
    setShowChapters(false);
  };

  const handlePreviousChapter = async () => {
    const prevTime = getPreviousChapterTime(currentTime, chapters);
    const { AbsAudioPlayer } = await import("../plugins/capacitor");
    await AbsAudioPlayer.seek({ value: prevTime });
  };

  const handleNextChapter = async () => {
    const nextTime = getNextChapterTime(currentTime, chapters);
    if (nextTime !== null) {
      const { AbsAudioPlayer } = await import("../plugins/capacitor");
      await AbsAudioPlayer.seek({ value: nextTime });
    }
  };

  const speeds = [0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3];

  // Calculate chapter progress values
  const chapterProgress = currentChapterData
    ? ((currentTime - currentChapterData.start) /
        (currentChapterData.end - currentChapterData.start)) *
      100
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
            onClick={() => setShowSpeedMenu(true)}
          >
            <Text size="lg" fw={500} style={{ pointerEvents: "none" }}>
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
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        // display: "flex",
        // flexDirection: "column",
        // justifyContent: "space-between",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      <Container size="sm">
        <Stack className="flex flex-col h-full justify-between">
          <Group justify="space-between" w="100%" px="0" py="lg" className="">
            <ActionIcon variant="transparent" size="lg" onClick={collapse}>
              <Icon icon="lucide:chevron-down" width={24} />
            </ActionIcon>
            {/* <Text size="sm" c="dimmed">
						Now Playing
					</Text> */}
            {secondaryControlsPosition === "top" && secondaryControlsContent}
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="transparent" size="lg">
                  <Icon icon="lucide:more-vertical" width={24} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("speed") && (
                    <Menu.Item
                      leftSection={
                        playbackRate === 1 ? (
                          <Icon icon="lucide:gauge" width={18} />
                        ) : (
                          <Text size="sm" c="dimmed">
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
                      leftSection={<Icon icon="lucide:timer" width={18} />}
                      onClick={() => setShowTimer(true)}
                    >
                      Sleep Timer
                    </Menu.Item>
                  )}
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("chapters") && (
                    <Menu.Item
                      leftSection={<Icon icon="lucide:list" width={18} />}
                      onClick={() => setShowChapters(true)}
                      disabled={!chapters?.length}
                    >
                      Chapters
                    </Menu.Item>
                  )}
                {showSecondaryControls &&
                  secondaryControlsInMenu.includes("bookmark") && (
                    <Menu.Item
                      leftSection={<Icon icon="lucide:bookmark" width={18} />}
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
                  leftSection={<Icon icon="lucide:settings" width={18} />}
                  onClick={() => setShowPlayerSettings(true)}
                >
                  Player Settings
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
              overflow: "hidden",
              paddingTop: "1rem",
              paddingBottom: "1rem",
            }}
          >
            <Image
              src={
                book.coverUrl
                  ? `${buildImageUrl(book.coverUrl)}?width=1500&format=webp`
                  : undefined
              }
              alt={book.title}
              radius="md"
              fallbackSrc="https://placehold.co/280x280?text=♪"
              onClick={() => setShowCover(true)}
              style={{
                // boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
                // maxWidth: 320,
                maxHeight: "100%",
                aspectRatio: "1",
                width: "min-content",
                objectFit: "contain",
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
                <Text size="xl" fw={600} ta="center" lineClamp={2}>
                  {book.title}
                </Text>
              )}
              {showPlayerAuthor && (
                <Text size="sm" c="dimmed" ta="center">
                  {book.author || "Unknown Author"}
                </Text>
              )}
              {showCurrentChapter && currentChapterData && (
                <Group justify="center" gap="xs">
                  {/* <Icon icon="lucide:list" width={14} color="gray" /> */}
                  <Text size="lg" fw={500} ta="center">
                    {currentChapterData.title}
                  </Text>
                </Group>
              )}
            </Stack>
          </Stack>
          {showChapterProgress && currentChapterData && (
            <>
              <Slider
                value={chapterProgress}
                size="xs"
                label={null}
                mb="xs"
                color="var(--mantine-color-dark-3)"
              />
              <Group justify="space-between" mb="md">
                <Text size="xs" c="dimmed">
                  {formatTime(currentTime - currentChapterData.start)}
                </Text>
                <Text size="xs" c="dimmed">
                  -{formatTime(chapterRemaining)}
                </Text>
              </Group>
            </>
          )}

          {/* Progress slider */}
          {showTotalProgress && (
            <>
              <Slider
                value={progress}
                onChange={handleSeek}
                size="xs"
                label={null}
                mb="xs"
                disabled={showChapterProgress}
              />
              <Group justify="space-between" mb="md">
                <Text size="xs" c="dimmed">
                  {formatTime(currentTime)}
                </Text>
                <Text size="xs" c="dimmed">
                  -{formatTime(remaining)}
                </Text>
              </Group>
            </>
          )}

          {/* Main controls */}
          <Group justify="center" gap="xl" mb="0" wrap="nowrap">
            {showNextPreviousButtons && (
              <>
                <ActionIcon
                  variant="transparent"
                  size="xl"
                  onClick={handlePreviousChapter}
                >
                  <Icon icon="lucide:skip-back" width={22} />
                </ActionIcon>
              </>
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
              size={72}
              onClick={handlePlayPause}
              loading={isLoading}
            >
              <Icon
                icon={isPlaying ? "ph:pause-duotone" : "ph:play-duotone"}
                width={42}
              />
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
              <>
                <ActionIcon
                  variant="transparent"
                  size="xl"
                  onClick={handleNextChapter}
                >
                  <Icon icon="lucide:skip-forward" width={22} />
                </ActionIcon>
              </>
            )}
          </Group>
          <Box pt="lg" pb="lg" w="100%">
            {secondaryControlsPosition === "bottom" && (
              <Group justify="space-around" gap="xl" w="100%">
                {secondaryControlsContent}
              </Group>
            )}
          </Box>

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
                  className="flex-1"
                  onClick={() => {
                    const newSpeed = Math.max(
                      0.5,
                      Math.round((playbackRate - 0.05) * 100) / 100
                    );
                    handleSpeedChange(newSpeed, false);
                  }}
                >
                  <Icon icon="lucide:minus" width={16} />
                </ActionIcon>
                <Text size="sm" fw={600} ta="center">
                  {playbackRate}x
                </Text>
                <ActionIcon
                  className="flex-1"
                  variant="outline"
                  size="md"
                  onClick={() => {
                    const newSpeed = Math.min(
                      3,
                      Math.round((playbackRate + 0.05) * 100) / 100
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
          >
            <ScrollArea h={400}>
              <Stack gap="xs">
                {chapters?.map((chapter) => {
                  const isCurrentChapter =
                    currentTime >= chapter.start && currentTime < chapter.end;
                  return (
                    <Button
                      key={chapter.start}
                      variant={isCurrentChapter ? "light" : "subtle"}
                      onClick={() => handleChapterSelect(chapter.start)}
                      fullWidth
                      justify="space-between"
                      rightSection={
                        <Text size="xs" c="dimmed">
                          {formatTime(chapter.start)}
                        </Text>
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
