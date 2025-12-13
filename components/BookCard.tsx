import { Card, Image, Text, Skeleton, Menu, ActionIcon } from "@mantine/core";
import { useState, useRef, useEffect } from "react";
import type {
	Book,
	UserMediaProgress,
	LibraryItemExpanded,
} from "../pages/types";
import { usePlayerPreferences } from "../utils/preferences";
import { Icon } from "@iconify/react";
import { useSession } from "../utils/session";
import { api } from "../utils/http";
import { useQueryClient } from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { useImageUrl } from "../utils/imageUrl";
import { useLongPress } from "@mantine/hooks";

// Cache touch device detection result (shared across all BookCard instances)
let cachedIsTouchDevice: boolean | null = null;
let detectionPromise: Promise<boolean> | null = null;

async function detectTouchDevice(): Promise<boolean> {
	// Return cached result if available
	if (cachedIsTouchDevice !== null) {
		return cachedIsTouchDevice;
	}

	// If detection is already in progress, return the existing promise
	if (detectionPromise) {
		return detectionPromise;
	}

	// Start detection
	detectionPromise = (async () => {
		try {
			const { Capacitor } = await import("@capacitor/core");
			const platform = Capacitor.getPlatform();
			// If on native platform (android/ios), it's definitely touch
			if (platform === "android" || platform === "ios") {
				cachedIsTouchDevice = true;
				return true;
			}
		} catch {
			// Capacitor not available, fall back to browser detection
		}

		// Fallback: Use browser APIs to detect touch capability
		// Check if device doesn't support hover (indicates touch-only)
		const hasHover = window.matchMedia("(hover: hover)").matches;
		const hasPointerFine = window.matchMedia("(pointer: fine)").matches;
		// If no hover support and no fine pointer, it's likely touch-only
		const isTouch = !hasHover && !hasPointerFine;
		cachedIsTouchDevice = isTouch;
		return isTouch;
	})();

	return detectionPromise;
}

interface BookCardProps {
	book?: Book;
	onClick?: () => void;
	menuOpened?: boolean;
	onMenuChange?: (opened: boolean) => void;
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
				src={`${coverUrl}?width=${height ? height * 2 : 120}&format=webp`}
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

export function BookCard({
	book,
	onClick,
	menuOpened: controlledMenuOpened,
	onMenuChange,
}: BookCardProps) {
	const { id, title, author, coverUrl, updatedAt } = book || {};
	const { showTitle, showAuthor } = usePlayerPreferences();
	const { token } = useSession();
	const queryClient = useQueryClient();
	const [internalMenuOpened, setInternalMenuOpened] = useState(false);
	const [isMouseHovered, setIsMouseHovered] = useState(false);
	const [isKeyboardFocused, setIsKeyboardFocused] = useState(false);
	const touchStartRef = useRef<{ x: number; y: number } | null>(null);
	const hasMovedRef = useRef(false);
	const longPressOccurredRef = useRef(false);
	const [isTouchDevice, setIsTouchDevice] = useState(false);
	const cardRef = useRef<HTMLDivElement>(null);
	const height = 120;
	const buildImageUrl = useImageUrl();
	const [expandedBookData, setExpandedBookData] =
		useState<LibraryItemExpanded | null>(null);
	const [isLoadingExpanded, setIsLoadingExpanded] = useState(false);

	// Detect if device is touch-only using cached detection (runs once for entire app)
	useEffect(() => {
		detectTouchDevice().then(setIsTouchDevice);
	}, []);

	// Use controlled state if provided, otherwise use internal state
	const isControlled = controlledMenuOpened !== undefined;
	const menuOpened = isControlled ? controlledMenuOpened : internalMenuOpened;

	// Fetch expanded book info when menu opens
	useEffect(() => {
		if (menuOpened && id && token && !expandedBookData && !isLoadingExpanded) {
			setIsLoadingExpanded(true);
			api
				.auth(token)
				.get<LibraryItemExpanded>(`/api/items/${id}`, {
					params: {
						expanded: "1",
						include: "progress",
					},
				})
				.then((response) => {
					console.log("[BookCard] Expanded book data fetched:", response.data);
					setExpandedBookData(response.data);
				})
				.catch((error) => {
					console.error(
						"[BookCard] Failed to fetch expanded book data:",
						error,
					);
				})
				.finally(() => {
					setIsLoadingExpanded(false);
				});
		}
	}, [menuOpened, id, token, expandedBookData, isLoadingExpanded]);
	const setMenuOpened = (opened: boolean) => {
		if (isControlled) {
			onMenuChange?.(opened);
		} else {
			setInternalMenuOpened(opened);
		}
	};

	const handleContextMenuWithGuard = (
		e: React.MouseEvent | React.TouchEvent,
	) => {
		// Only allow long press to open menu on touch devices, not mouse
		// Mouse should use right-click (onContextMenu) instead
		// Check if this is a mouse event by checking if it has touches property
		if (
			!("touches" in e) ||
			e.type.startsWith("mouse") ||
			e.type.startsWith("Mouse")
		) {
			return;
		}

		// Don't open menu if user was swiping
		if (hasMovedRef.current) {
			hasMovedRef.current = false;
			return;
		}
		// Mark that long press occurred to prevent onClick from firing
		longPressOccurredRef.current = true;
		handleContextMenu(e);
	};

	const longPressHandlers = useLongPress(
		(e: React.MouseEvent | React.TouchEvent) => handleContextMenuWithGuard(e),
	);

	// Track touch movement to cancel long press during swipes
	const handleTouchStart = (e: React.TouchEvent) => {
		hasMovedRef.current = false;
		if (e.touches.length > 0) {
			touchStartRef.current = {
				x: e.touches[0].clientX,
				y: e.touches[0].clientY,
			};
		}
		longPressHandlers.onTouchStart?.(e);
	};

	const handleTouchMove = (e: React.TouchEvent) => {
		if (touchStartRef.current && e.touches.length > 0) {
			const dx = e.touches[0].clientX - touchStartRef.current.x;
			const dy = e.touches[0].clientY - touchStartRef.current.y;
			const distance = Math.hypot(dx, dy);
			if (distance > 12) {
				// Mark as moved to prevent menu from opening
				hasMovedRef.current = true;
				touchStartRef.current = null;
			}
		}
	};

	const handleTouchEnd = (e: React.TouchEvent) => {
		touchStartRef.current = null;
		longPressHandlers.onTouchEnd?.(e);
		// If menu was opened by long press, prevent any click from firing
		// Reset long press flag after menu closes or after a delay
		if (longPressOccurredRef.current) {
			// Prevent the click event that will fire after touch end
			e.preventDefault();
			e.stopPropagation();
		}
		// Reset flag after a delay to allow onClick to check it
		setTimeout(() => {
			longPressOccurredRef.current = false;
		}, 300);
	};

	const handleClick = (e: React.MouseEvent | React.TouchEvent) => {
		// Prevent navigation if long press occurred (menu was opened) or menu is currently open
		if (longPressOccurredRef.current || menuOpened) {
			e.preventDefault();
			e.stopPropagation();
			return;
		}
		onClick?.();
	};

	const handleContextMenu = (e: React.MouseEvent | React.TouchEvent) => {
		if (e.cancelable) {
			e.preventDefault();
		}
		e.stopPropagation();
		setMenuOpened(true);
	};

	const handleMenuIconClick = (e: React.MouseEvent) => {
		e.preventDefault();
		e.stopPropagation();
		setMenuOpened(true);
	};

	const handlePlay = async () => {
		if (!id || !token) return;
		setMenuOpened(false);
		try {
			const { AbsAudioPlayer } = await import("../plugins/capacitor");
			const result = await AbsAudioPlayer.prepareLibraryItem({
				libraryItemId: id,
				playWhenReady: true,
				playbackRate: 1,
			});
			if (!result?.error) {
				// Navigate to book page
				navigate(`/book/${id}`);
			}
		} catch (error) {
			console.error("Failed to play book:", error);
		}
	};

	const handleMarkFinished = async () => {
		if (!id || !token) return;
		setMenuOpened(false);
		try {
			// Get current progress to check if finished
			const progress = await api.auth(token).get(`/api/me/progress/${id}`);
			const isFinished =
				(progress.data as { isFinished?: boolean })?.isFinished || false;

			await api.auth(token).patch(`/api/me/progress/${id}`, {
				isFinished: !isFinished,
			});

			// Invalidate queries to refresh UI
			queryClient.invalidateQueries({
				queryKey: ["audiobookshelf", "book", id],
			});
			queryClient.invalidateQueries({ queryKey: ["audiobookshelf", "books"] });
		} catch (error) {
			console.error("Failed to mark as finished:", error);
		}
	};

	const handleResetProgress = async () => {
		if (!id || !token) return;
		setMenuOpened(false);
		try {
			await api.auth(token).patch(`/api/me/progress/${id}`, {
				currentTime: 0,
				progress: 0,
			});

			// Invalidate queries to refresh UI
			queryClient.invalidateQueries({
				queryKey: ["audiobookshelf", "book", id],
			});
			queryClient.invalidateQueries({ queryKey: ["audiobookshelf", "books"] });
		} catch (error) {
			console.error("Failed to reset progress:", error);
		}
	};

	const handleDownload = async () => {
		if (!id || !token) return;
		setMenuOpened(false);
		// TODO: Implement download functionality
		console.log("Download not yet implemented");
	};

	return (
		<Menu
			opened={menuOpened}
			onChange={setMenuOpened}
			// position="right-start"
			offset={-10}
			withArrow={false}
		>
			<Menu.Target>
				<Card
					className="bg-transparent!"
					key={id}
					padding={0}
					style={{
						minWidth: `${height}px`,
						maxWidth: `${height}px`,
						flexShrink: 0,
						cursor: onClick ? "pointer" : "default",
					}}
					ref={cardRef}
					tabIndex={onClick ? 0 : undefined}
					onClick={handleClick}
					onContextMenu={handleContextMenu}
					onTouchStart={handleTouchStart}
					onTouchMove={handleTouchMove}
					onTouchEnd={handleTouchEnd}
					onMouseEnter={() => setIsMouseHovered(true)}
					onMouseLeave={(e) => {
						setIsMouseHovered(false);
						longPressHandlers.onMouseLeave?.(e);
					}}
					onFocus={(e) => {
						// Only show on keyboard focus, not mouse focus (which happens after click)
						if (e.target === e.currentTarget) {
							setIsKeyboardFocused(true);
						}
					}}
					onBlur={() => setIsKeyboardFocused(false)}
					// Don't attach mouse handlers for long press - only use touch
					// Mouse users should use right-click (onContextMenu) instead
				>
					<Card.Section style={{ position: "relative" }}>
						<BookCoverImage
							key={coverUrl}
							coverUrl={
								coverUrl
									? buildImageUrl(coverUrl, {
											// Only add timestamp if updatedAt exists
											// Using Date.now() would prevent caching on every render
											...(updatedAt && { timestamp: updatedAt }),
										})
									: undefined
							}
							title={title}
							height={height}
						/>
						{(isMouseHovered || isKeyboardFocused) && !isTouchDevice && (
							<ActionIcon
								variant="filled"
								// color="black"
								className="book-dots-icon"
								size="sm"
								radius="xl"
								style={{
									position: "absolute",
									top: 8,
									right: 8,
									opacity: 0.9,
									zIndex: 10,
								}}
								onClick={(e: React.MouseEvent) => handleMenuIconClick(e)}
							>
								<Icon icon="lucide:more-vertical" width={18} />
							</ActionIcon>
						)}
					</Card.Section>
					<Card.Section py="xs" px={0}>
						{title && showTitle && (
							<Text size="sm" fw={500} lineClamp={2}>
								{title}
							</Text>
						)}
						{author && showAuthor && (
							<Text size="sm" c="dimmed" lineClamp={1}>
								{author}
							</Text>
						)}
					</Card.Section>
				</Card>
			</Menu.Target>

			<Menu.Dropdown>
				<Menu.Item
					leftSection={<Icon icon="lucide:play" width={18} />}
					onClick={handlePlay}
				>
					Play
				</Menu.Item>
				<Menu.Item
					leftSection={<Icon icon="lucide:download" width={18} />}
					onClick={handleDownload}
				>
					Download
				</Menu.Item>

				<Text>{expandedBookData?.userMediaProgress?.progress?.toString()}</Text>
				{expandedBookData?.userMediaProgress?.progress &&
					expandedBookData.userMediaProgress.progress > 0 && (
						<Menu.Item
							leftSection={<Icon icon="lucide:rotate-ccw" width={18} />}
							onClick={handleResetProgress}
							color="red"
						>
							Reset progress
						</Menu.Item>
					)}
				{expandedBookData?.userMediaProgress?.isFinished !== true && (
					<Menu.Item
						leftSection={<Icon icon="lucide:check-circle" width={18} />}
						onClick={handleMarkFinished}
					>
						Mark finished
					</Menu.Item>
				)}
			</Menu.Dropdown>
		</Menu>
	);
}
