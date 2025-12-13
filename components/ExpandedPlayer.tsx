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
} from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePlayer, formatTime, getProgress } from "../utils/player";
import { usePlayerPreferences, SKIP_VALUES } from "../utils/preferences";
import { useState, useMemo } from "react";
import { CoverModal } from "./CoverModal";
import { useImageUrl } from "../utils/imageUrl";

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
		showTitle,
		showAuthor,
		showSecondaryControls,
		secondaryControlsOnScreen,
		secondaryControlsInMenu,
		setSkipBackward,
		setSkipForward,
	} = usePlayerPreferences();

	const [showSpeedMenu, setShowSpeedMenu] = useState(false);
	const [showTimer, setShowTimer] = useState(false);
	const [showSkipSettings, setShowSkipSettings] = useState(false);
	const [showChapters, setShowChapters] = useState(false);
	const [showCover, setShowCover] = useState(false);
	const [showMenu, setShowMenu] = useState(false);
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

	const speeds = [0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3];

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
			<Container size="sm" className="flex flex-col h-full">
				{/* Header */}
				<Group justify="space-between" w="100%" px="0" py="lg">
					<ActionIcon variant="transparent" size="lg" onClick={collapse}>
						<Icon icon="lucide:chevron-down" width={24} />
					</ActionIcon>
					{/* <Text size="sm" c="dimmed">
						Now Playing
					</Text> */}
					<ActionIcon
						variant="transparent"
						size="lg"
						onClick={() => setShowMenu(true)}
					>
						<Icon icon="lucide:more-vertical" width={24} />
					</ActionIcon>
				</Group>
				<div
					style={{
						flex: 1,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						justifyContent: "space-between",
						minHeight: 0,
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
					<Stack align="center" gap={4} w="100%" maw={320}>
						{showTitle && (
							<Text size="xl" fw={600} ta="center" lineClamp={2}>
								{book.title}
							</Text>
						)}
						{showAuthor && (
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
				{/* Progress & Controls */}
				<Box pt="xl" pb="xl">
					{/* Chapter progress (if enabled and we have chapter info) */}
					{showChapterProgress &&
						currentChapterData &&
						(() => {
							const chapterProgress =
								((currentTime - currentChapterData.start) /
									(currentChapterData.end - currentChapterData.start)) *
								100;
							const chapterRemaining = currentChapterData.end - currentTime;
							return (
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
							);
						})()}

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
								// color="var(--mantine-color-gray-5)"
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
					<Group justify="center" gap="xl" mb="lg" wrap="nowrap">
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
					</Group>

					{/* Secondary controls (shown inline or in menu based on preference) */}
					{showSecondaryControls && secondaryControlsOnScreen.length > 0 && (
						<Group justify="space-around" mb="md">
							{secondaryControlsOnScreen.includes("speed") && (
								<ActionIcon
									variant="transparent"
									size="lg"
									onClick={() => setShowSpeedMenu(true)}
								>
									<Stack gap={0} align="center">
										<Text size="lg" fw={500}>
											{playbackRate}x
										</Text>
									</Stack>
								</ActionIcon>
							)}

							{secondaryControlsOnScreen.includes("timer") && (
								<ActionIcon
									variant="transparent"
									size="lg"
									onClick={() => setShowTimer(true)}
								>
									<Stack gap={0} align="center">
										<Icon icon="lucide:timer" width={22} />
									</Stack>
								</ActionIcon>
							)}

							{secondaryControlsOnScreen.includes("chapters") && (
								<ActionIcon
									variant="transparent"
									size="lg"
									onClick={() => setShowChapters(true)}
									disabled={!chapters?.length}
								>
									<Stack gap={0} align="center">
										<Icon icon="lucide:list" width={22} />
									</Stack>
								</ActionIcon>
							)}

							{secondaryControlsOnScreen.includes("bookmark") && (
								<ActionIcon variant="transparent" size="lg">
									<Stack gap={0} align="center">
										<Icon icon="lucide:bookmark" width={22} />
									</Stack>
								</ActionIcon>
							)}
						</Group>
					)}
				</Box>

				{/* Speed Menu Modal */}
				<Modal
					opened={showSpeedMenu}
					onClose={() => setShowSpeedMenu(false)}
					title="Playback Speed"
					centered
					size="xs"
				>
					<Stack gap="xs">
						{speeds.map((speed) => (
							<Button
								key={speed}
								variant={playbackRate === speed ? "filled" : "transparent"}
								onClick={() => handleSpeedChange(speed)}
								fullWidth
							>
								{speed}x
							</Button>
						))}
						<Divider my="md" />
						<Group justify="center" align="center" gap="xs" grow>
							<ActionIcon
								variant="outline"
								size="md"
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
							<Text size="sm" fw={600} ta="center">
								{playbackRate}x
							</Text>
							<ActionIcon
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
					size="xs"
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
					size="xs"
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

				{/* Options Menu Modal */}
				<Modal
					opened={showMenu}
					onClose={() => setShowMenu(false)}
					title="Options"
					centered
					size="xs"
				>
					<Stack gap="xs">
						{showSecondaryControls &&
							secondaryControlsInMenu.includes("speed") && (
								<Button
									variant="subtle"
									leftSection={<Icon icon="lucide:gauge" width={18} />}
									onClick={() => {
										setShowMenu(false);
										setShowSpeedMenu(true);
									}}
									justify="flex-start"
								>
									<Group justify="space-between" w="100%">
										<Text>Playback Speed</Text>
										<Text size="sm" c="dimmed">
											{playbackRate}x
										</Text>
									</Group>
								</Button>
							)}
						{showSecondaryControls &&
							secondaryControlsInMenu.includes("timer") && (
								<Button
									variant="subtle"
									leftSection={<Icon icon="lucide:timer" width={18} />}
									onClick={() => {
										setShowMenu(false);
										setShowTimer(true);
									}}
									justify="flex-start"
								>
									Sleep Timer
								</Button>
							)}
						{showSecondaryControls &&
							secondaryControlsInMenu.includes("chapters") && (
								<Button
									variant="subtle"
									leftSection={<Icon icon="lucide:list" width={18} />}
									onClick={() => {
										setShowMenu(false);
										setShowChapters(true);
									}}
									justify="flex-start"
									disabled={!chapters?.length}
								>
									Chapters
								</Button>
							)}
						{showSecondaryControls &&
							secondaryControlsInMenu.includes("bookmark") && (
								<Button
									variant="subtle"
									leftSection={<Icon icon="lucide:bookmark" width={18} />}
									onClick={() => {
										setShowMenu(false);
										// TODO: Implement bookmark functionality
									}}
									justify="flex-start"
								>
									Bookmark
								</Button>
							)}
					</Stack>
				</Modal>
			</Container>
		</Paper>
	);
}
