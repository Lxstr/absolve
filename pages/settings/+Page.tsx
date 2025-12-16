import {
	Card,
	Text,
	Stack,
	Group,
	Button,
	Divider,
	Badge,
	Container,
	Loader,
	Switch,
	Modal,
	UnstyledButton,
	Box,
	Select,
	Slider,
} from "@mantine/core";
import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { useSession, useAuthModal } from "../../utils/session";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../utils/http";
import {
	usePlayerPreferences,
	SKIP_VALUES,
	type SkipValue,
	type FontType,
} from "../../utils/preferences";
import ThemeChanger from "../../components/ThemeChanger";
import { useMantineColorScheme } from "@mantine/core";
import { SecondaryControlsConfig } from "../../components/SecondaryControlsConfig";

function VisualSettings() {
	const { colorScheme } = useMantineColorScheme();
	const {
		skipBackward,
		skipForward,
		miniSkipBackward,
		miniSkipForward,
		showChapterProgress,
		showTotalProgress,
		showCurrentChapter,
		showTitle,
		showAuthor,
		secondaryControlsOnScreen,
		secondaryControlsInMenu,
		einkMode,
		showBorders,
		showCards,
		fontFamily,
		fontSize,
		showTabBarText,
		setSkipBackward,
		setSkipForward,
		setMiniSkipBackward,
		setMiniSkipForward,
		setShowChapterProgress,
		setShowTotalProgress,
		setShowCurrentChapter,
		setShowTitle,
		setShowAuthor,
		setSecondaryControlsOnScreen,
		setSecondaryControlsInMenu,
		setEinkMode,
		setShowBorders,
		setShowCards,
		setFontFamily,
		setFontSize,
		setShowTabBarText,
	} = usePlayerPreferences();

	const [showBackwardModal, setShowBackwardModal] = useState(false);
	const [showForwardModal, setShowForwardModal] = useState(false);
	const [showMiniBackwardModal, setShowMiniBackwardModal] = useState(false);
	const [showMiniForwardModal, setShowMiniForwardModal] = useState(false);
	const [showSecondaryControlsModal, setShowSecondaryControlsModal] =
		useState(false);
	const [showFontSizeModal, setShowFontSizeModal] = useState(false);

	const formatSkipValue = (value: SkipValue) =>
		value === null ? "None" : `${value}s`;

	return (
		<Stack gap="md">
			<Text size="md" fw={500} c="dimmed" mt="0">
				Theme
			</Text>
			<Group justify="space-between">
				<Box>
					<Text size="md" fw={500}>
						Color scheme
					</Text>
					<Text size="md" c="dimmed">
						{colorScheme === "light"
							? "Light"
							: colorScheme === "dark"
								? "Dark"
								: "Auto"}
					</Text>
				</Box>
				<Group gap="xs">
					<ThemeChanger />
				</Group>
			</Group>
			<Divider my="0" p="0" className="" />

			<Group justify="space-between">
				<Box>
					<Text size="md" fw={500}>
						Font
					</Text>
				</Box>
				<Select
					value={fontFamily}
					onChange={(value) => setFontFamily(value as FontType)}
					data={[
						{ value: "system", label: "System" },
						{ value: "hyperlegible", label: "Hyperlegible" },
						{ value: "source-sans", label: "Source Sans" },
					]}
					w={200}
				/>
			</Group>
			<Divider my="0" p="0" className="" />

			<UnstyledButton onClick={() => setShowFontSizeModal(true)}>
				<Group justify="space-between">
					<Box>
						<Text size="md" fw={500} className="mantine-Switch-label">
							Font size
						</Text>
						<Text size="xs" c="dimmed" className="mantine-Switch-description">
							Adjust base font size (scales all text)
						</Text>
					</Box>
					<Group gap="xs">
						<Text size="md" c="dimmed">
							{fontSize}px
						</Text>
						<Icon icon="lucide:chevron-right" width={16} color="gray" />
					</Group>
				</Group>
			</UnstyledButton>
			<Divider my="0" p="0" className="" />

			{/* <Switch
				withThumbIndicator={false}
				label="Enable e-ink mode"
				description="Enable high contrast colors for the app"
				checked={einkMode}
				onChange={(e) => setEinkMode(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/> */}

			<Switch
				withThumbIndicator={false}
				label="Show borders"
				description="Display borders on UI elements"
				checked={showBorders}
				onChange={(e) => setShowBorders(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<Switch
				withThumbIndicator={false}
				label="Show cards"
				description="Display card backgrounds, borders, and shadows"
				checked={showCards}
				onChange={(e) => setShowCards(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<Switch
				withThumbIndicator={false}
				label="Show tab bar text"
				description="Display text labels in bottom navigation bar"
				checked={showTabBarText}
				onChange={(e) => setShowTabBarText(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>

			{/* <Divider my="0" /> */}
			<Text size="md" fw={500} c="dimmed" mt="md">
				Expanded Player
			</Text>

			<Switch
				withThumbIndicator={false}
				label="Show chapter progress"
				// description="Display progress within current chapter"
				checked={showChapterProgress}
				onChange={(e) => setShowChapterProgress(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<Switch
				withThumbIndicator={false}
				label="Show total progress"
				// description="Display overall book progress"
				checked={showTotalProgress}
				onChange={(e) => setShowTotalProgress(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<Switch
				withThumbIndicator={false}
				label="Show current chapter"
				// description="Display chapter name in player"
				checked={showCurrentChapter}
				onChange={(e) => setShowCurrentChapter(e.currentTarget.checked)}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<Switch
				withThumbIndicator={false}
				label="Show previous/next buttons"
				checked={
					secondaryControlsOnScreen.includes("previous" as any) &&
					secondaryControlsOnScreen.includes("next" as any)
				}
				onChange={(e) => {
					const enabled = e.currentTarget.checked;
					const previous = "previous" as any;
					const next = "next" as any;
					if (enabled) {
						// Add "previous" and "next" to on screen controls and remove from menu controls
						const updatedOnScreen = [
							...secondaryControlsOnScreen.filter(
								(c) => c !== previous && c !== next,
							),
							previous,
							next,
						];
						const updatedInMenu = secondaryControlsInMenu.filter(
							(c) => c !== previous && c !== next,
						);
						setSecondaryControlsOnScreen(updatedOnScreen);
						setSecondaryControlsInMenu(updatedInMenu);
					} else {
						// Remove "previous" and "next" from on screen controls
						setSecondaryControlsOnScreen(
							secondaryControlsOnScreen.filter(
								(c) => c !== previous && c !== next,
							),
						);
					}
				}}
				labelPosition="left"
				size="md"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<UnstyledButton onClick={() => setShowBackwardModal(true)}>
				<Group justify="space-between">
					<Box>
						<Text size="md" fw={500}>
							Skip Backward
						</Text>
						{/* <Text size="md" c="dimmed">
							Rewind button duration
						</Text> */}
					</Box>
					<Group gap="xs">
						<Text size="md" c="dimmed">
							{formatSkipValue(skipBackward)}
						</Text>
						<Icon icon="lucide:chevron-right" width={16} color="gray" />
					</Group>
				</Group>
			</UnstyledButton>
			<Divider my="0" p="0" className="" />

			<UnstyledButton onClick={() => setShowForwardModal(true)}>
				<Group justify="space-between">
					<Box>
						<Text size="md" fw={500}>
							Skip Forward
						</Text>
						{/* <Text size="md" c="dimmed">
							Fast-forward button duration
						</Text> */}
					</Box>
					<Group gap="xs">
						<Text size="md" c="dimmed">
							{formatSkipValue(skipForward)}
						</Text>
						<Icon icon="lucide:chevron-right" width={16} color="gray" />
					</Group>
				</Group>
			</UnstyledButton>
			<Divider my="0" p="0" className="" />

			<UnstyledButton onClick={() => setShowSecondaryControlsModal(true)}>
				<Group justify="space-between">
					<Box>
						<Text size="md" fw={500}>
							Configure secondary controls
						</Text>
					</Box>
					<Icon icon="lucide:chevron-right" width={16} color="gray" />
				</Group>
			</UnstyledButton>
			<Divider my="0" p="0" className="" />

			{/* Mini Player Skip Times */}
			<Text size="md" fw={500} c="dimmed" mt="md">
				Mini Player
			</Text>

			<UnstyledButton onClick={() => setShowMiniBackwardModal(true)}>
				<Group justify="space-between">
					<Box>
						<Text size="md" fw={500}>
							Skip backward
						</Text>
						{/* <Text size="md" c="dimmed">
							Rewind button duration
						</Text> */}
					</Box>
					<Group gap="xs">
						<Text size="md" c="dimmed">
							{formatSkipValue(miniSkipBackward)}
						</Text>
						<Icon icon="lucide:chevron-right" width={16} color="gray" />
					</Group>
				</Group>
			</UnstyledButton>
			<Divider my="0" p="0" className="" />

			<UnstyledButton onClick={() => setShowMiniForwardModal(true)}>
				<Group justify="space-between">
					<Box>
						<Text size="md" fw={500}>
							Skip forward
						</Text>
						{/* <Text size="md" c="dimmed">
							Fast-forward button duration
						</Text> */}
					</Box>
					<Group gap="xs">
						<Text size="md" c="dimmed">
							{formatSkipValue(miniSkipForward)}
						</Text>
						<Icon icon="lucide:chevron-right" width={16} color="gray" />
					</Group>
				</Group>
			</UnstyledButton>

			<Text size="md" fw={500} c="dimmed" mt="md">
				Browsing
			</Text>

			<Switch
				withThumbIndicator={false}
				label="Show title"
				description="Display book title in browsing cards"
				checked={showTitle}
				size="md"
				onChange={(e) => setShowTitle(e.currentTarget.checked)}
				labelPosition="left"
				styles={{ body: { justifyContent: "space-between" } }}
			/>
			<Divider my="0" p="0" className="" />

			<Switch
				withThumbIndicator={false}
				label="Show author"
				description="Display author name in browsing cards"
				checked={showAuthor}
				size="md"
				onChange={(e) => setShowAuthor(e.currentTarget.checked)}
				labelPosition="left"
				styles={{ body: { justifyContent: "space-between" } }}
			/>

			{/* Skip Backward Modal */}
			<Modal
				opened={showBackwardModal}
				onClose={() => setShowBackwardModal(false)}
				title="Skip Backward"
				centered
				size="md"
			>
				<Stack gap="xs">
					<Button
						variant={skipBackward === null ? "filled" : "subtle"}
						onClick={() => {
							setSkipBackward(null);
							setShowBackwardModal(false);
						}}
						fullWidth
						justify="start"
					>
						None
					</Button>
					{SKIP_VALUES.map((value) => (
						<Button
							key={value}
							variant={skipBackward === value ? "filled" : "subtle"}
							onClick={() => {
								setSkipBackward(value);
								setShowBackwardModal(false);
							}}
							fullWidth
							justify="start"
						>
							{value} seconds
						</Button>
					))}
				</Stack>
			</Modal>

			{/* Skip Forward Modal */}
			<Modal
				opened={showForwardModal}
				onClose={() => setShowForwardModal(false)}
				title="Skip Forward"
				centered
				size="md"
			>
				<Stack gap="xs">
					<Button
						variant={skipForward === null ? "filled" : "subtle"}
						onClick={() => {
							setSkipForward(null);
							setShowForwardModal(false);
						}}
						fullWidth
						justify="start"
					>
						None
					</Button>
					{SKIP_VALUES.map((value) => (
						<Button
							key={value}
							variant={skipForward === value ? "filled" : "subtle"}
							onClick={() => {
								setSkipForward(value);
								setShowForwardModal(false);
							}}
							fullWidth
							justify="start"
						>
							{value} seconds
						</Button>
					))}
				</Stack>
			</Modal>

			{/* Mini Skip Backward Modal */}
			<Modal
				opened={showMiniBackwardModal}
				onClose={() => setShowMiniBackwardModal(false)}
				title="Mini Player - Skip Backward"
				centered
				size="md"
			>
				<Stack gap="xs">
					<Button
						variant={miniSkipBackward === null ? "filled" : "subtle"}
						onClick={() => {
							setMiniSkipBackward(null);
							setShowMiniBackwardModal(false);
						}}
						fullWidth
						justify="start"
					>
						None
					</Button>
					{SKIP_VALUES.map((value) => (
						<Button
							key={value}
							variant={miniSkipBackward === value ? "filled" : "subtle"}
							onClick={() => {
								setMiniSkipBackward(value);
								setShowMiniBackwardModal(false);
							}}
							fullWidth
							justify="start"
						>
							{value} seconds
						</Button>
					))}
				</Stack>
			</Modal>

			{/* Mini Skip Forward Modal */}
			<Modal
				opened={showMiniForwardModal}
				onClose={() => setShowMiniForwardModal(false)}
				title="Mini Player - Skip Forward"
				centered
				size="md"
			>
				<Stack gap="xs">
					<Button
						variant={miniSkipForward === null ? "filled" : "subtle"}
						onClick={() => {
							setMiniSkipForward(null);
							setShowMiniForwardModal(false);
						}}
						fullWidth
						justify="start"
					>
						None
					</Button>
					{SKIP_VALUES.map((value) => (
						<Button
							key={value}
							variant={miniSkipForward === value ? "filled" : "subtle"}
							onClick={() => {
								setMiniSkipForward(value);
								setShowMiniForwardModal(false);
							}}
							fullWidth
							justify="start"
						>
							{value} seconds
						</Button>
					))}
				</Stack>
			</Modal>

			{/* Font Size Modal */}
			<Modal
				opened={showFontSizeModal}
				onClose={() => setShowFontSizeModal(false)}
				title="Font Size"
				centered
				size="md"
			>
				<Stack gap="md">
					<Text size="md" c="dimmed">
						Adjust the base font size. This scales all text proportionally.
					</Text>
					<Stack gap="xs">
						<Group justify="space-between">
							<Text size="md" fw={500}>
								{fontSize}px
							</Text>
							<Text size="xs" c="dimmed">
								12px - 24px
							</Text>
						</Group>
						<Slider
							value={fontSize}
							onChange={setFontSize}
							min={12}
							max={24}
							step={1}
							marks={[
								{ value: 12, label: "12" },
								{ value: 16, label: "16" },
								{ value: 20, label: "20" },
								{ value: 24, label: "24" },
							]}
						/>
					</Stack>
				</Stack>
			</Modal>

			{/* Secondary Controls Configuration Modal */}
			<Modal
				opened={showSecondaryControlsModal}
				onClose={() => setShowSecondaryControlsModal(false)}
				title="Configure Secondary Controls"
				centered
				size="md"
			>
				<SecondaryControlsConfig
					onScreenControls={secondaryControlsOnScreen}
					menuControls={secondaryControlsInMenu}
					onChange={(onScreen, menu) => {
						setSecondaryControlsOnScreen(onScreen);
						setSecondaryControlsInMenu(menu);
					}}
				/>
			</Modal>
		</Stack>
	);
}

export default function SettingsPage() {
	const { token, username, serverUrl, reset } = useSession();
	const { openLogin } = useAuthModal();
	const queryClient = useQueryClient();

	const isAuthenticated = !!token;

	// Clear stale ping result when logged out so UI doesn't show "online"
	useEffect(() => {
		if (!isAuthenticated) {
			queryClient.removeQueries({ queryKey: ["server", "ping"] });
		}
	}, [isAuthenticated, queryClient]);

	// Ping server to check connectivity
	const { data: serverStatus, isLoading: isCheckingServer } = useQuery({
		queryKey: ["server", "ping"],
		queryFn: async () => {
			try {
				const response = await api.get("/ping");
				return { online: response.status === 200 };
			} catch {
				return { online: false };
			}
		},
		enabled: isAuthenticated,
		refetchInterval: 30000,
		staleTime: 10000,
	});

	const handleLogout = () => {
		reset();
	};

	const handleChangeServer = () => {
		// Reset session and open login modal
		reset();
		openLogin();
	};

	return (
		<Container size="xs">
			<Stack gap="lg">
				{/* Server Authentication Section */}
				<Card withBorder padding="lg" className="bg-card!">
					<Group justify="space-between" mb="md">
						<Group gap="sm">
							<Icon icon="lucide:server" width={20} />
							<Text fw={600} size="lg">
								Server Connection
							</Text>
						</Group>
						{isCheckingServer && isAuthenticated ? (
							<Badge
								color="gray"
								variant="light"
								leftSection={<Loader size={10} />}
							>
								Checking...
							</Badge>
						) : (
							<Badge
								color={
									isAuthenticated && serverStatus?.online ? "green" : "red"
								}
								variant="light"
							>
								{isAuthenticated && serverStatus?.online
									? "Server Online"
									: "Server Offline"}
							</Badge>
						)}
					</Group>

					{/* <Divider mb="md" /> */}

					{isAuthenticated ? (
						<Stack gap="md">
							<Group gap="xs">
								<Icon icon="lucide:globe" width={16} color="gray" />
								<Text size="md" c="dimmed">
									{serverUrl
										?.replace(/^(https?:\/\/)?(www\.)?/i, "")
										.replace(/\/$/, "") || "Using proxy (development mode)"}
								</Text>
							</Group>

							<Group gap="xs">
								<Icon icon="lucide:user" width={16} color="gray" />
								<Text size="md" c="dimmed">
									{username || "Unknown"}
								</Text>
							</Group>

							<Group>
								{/* <Button
                  variant="light"
                  leftSection={<Icon icon="lucide:wifi" width={16} />}
                  onClick={() => recheckServer()}
                  loading={isCheckingServer}
                >
                  Test Connection
                </Button> */}
								<Button
									variant="light"
									color="blue"
									leftSection={<Icon icon="lucide:refresh-cw" width={16} />}
									onClick={handleChangeServer}
								>
									Change Server
								</Button>
								<Button
									variant="light"
									color="red"
									leftSection={<Icon icon="lucide:log-out" width={16} />}
									onClick={handleLogout}
								>
									Logout
								</Button>
							</Group>
						</Stack>
					) : (
						<Stack gap="md">
							<Text c="dimmed">
								You are not connected to an Audiobookshelf server.
							</Text>
							<Button
								leftSection={<Icon icon="lucide:log-in" width={16} />}
								onClick={openLogin}
							>
								Connect to Server
							</Button>
						</Stack>
					)}
				</Card>

				{/* Player Settings Section */}
				<Card withBorder padding="lg" className="bg-card!">
					<Group gap="sm" mb="md">
						<Icon icon="lucide:eye" width={20} />
						<Text fw={600} size="lg">
							Visual Settings
						</Text>
					</Group>
					{/* <Divider mb="md" /> */}
					<VisualSettings />
				</Card>

				{/* About Section */}
				<Card withBorder padding="lg" className="bg-card!">
					<Group gap="sm" mb="md">
						<Icon icon="lucide:info" width={20} />
						<Text fw={600} size="lg">
							About
						</Text>
					</Group>

					{/* <Divider mb="md" /> */}

					<Stack gap="xs">
						<Group gap="xs">
							<Text size="md" c="dimmed">
								App Name:
							</Text>
							<Text size="md">Absolve</Text>
						</Group>
						<Group gap="xs">
							<Text size="md" c="dimmed">
								Description:
							</Text>
							<Text size="md">Audiobookshelf client</Text>
						</Group>
						<Group gap="xs">
							<Text size="md" c="dimmed">
								Version:
							</Text>
							<Text size="md">1.0.0</Text>
						</Group>
						<UnstyledButton onClick={() => setShowSecondaryControlsModal(true)}>
							<Group justify="space-between">
								<Box>
									<Text size="md" fw={500}>
										Report Bugs and Contribute
									</Text>
								</Box>
								<Icon icon="lucide:external-link" width={16} color="gray" />
							</Group>
						</UnstyledButton>
					</Stack>
				</Card>
			</Stack>
		</Container>
	);
}
