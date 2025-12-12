import { Card, Image, Text, Skeleton, Menu, ActionIcon } from "@mantine/core";
import { useRef, useState } from "react";
import type { Book } from "../pages/index/+data.js";
import { usePlayerPreferences } from "../utils/preferences";
import { Icon } from "@iconify/react";
import { useSession } from "../utils/session";
import { api } from "../utils/http";
import { useQueryClient } from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { useImageUrl } from "../utils/imageUrl";
import { useLongPress, useHover } from "@mantine/hooks";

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
	const { hovered, ref } = useHover();
	const height = 120;
	const buildImageUrl = useImageUrl();

	// Use controlled state if provided, otherwise use internal state
	const isControlled = controlledMenuOpened !== undefined;
	const menuOpened = isControlled ? controlledMenuOpened : internalMenuOpened;
	const setMenuOpened = (opened: boolean) => {
		if (isControlled) {
			onMenuChange?.(opened);
		} else {
			setInternalMenuOpened(opened);
		}
	};

	const handlers = useLongPress((e: React.MouseEvent | React.TouchEvent) =>
		handleContextMenu(e),
	);
	const touchStartRef = useRef<{ x: number; y: number } | null>(null);

	const handleContextMenu = (e: React.MouseEvent | React.TouchEvent) => {
		e.preventDefault();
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

	// function BookCardMenu({
	// 	onPlay,
	// 	onDownload,
	// 	onMarkFinished,
	// 	onResetProgress,
	// }: {
	// 	onPlay: () => void;
	// 	onDownload: () => void;
	// 	onMarkFinished: () => void;
	// 	onResetProgress: () => void;
	// }) {
	// 	return (
	// 		<>
	// 			<Menu.Item
	// 				leftSection={<Icon icon="lucide:play" width={18} />}
	// 				onClick={onPlay}
	// 			>
	// 				Play
	// 			</Menu.Item>
	// 			<Menu.Item
	// 				leftSection={<Icon icon="lucide:download" width={18} />}
	// 				onClick={onDownload}
	// 			>
	// 				Download
	// 			</Menu.Item>
	// 			<Menu.Item
	// 				leftSection={<Icon icon="lucide:check-circle" width={18} />}
	// 				onClick={onMarkFinished}
	// 			>
	// 				Mark finished
	// 			</Menu.Item>
	// 			<Menu.Item
	// 				leftSection={<Icon icon="lucide:rotate-ccw" width={18} />}
	// 				onClick={onResetProgress}
	// 				color="red"
	// 			>
	// 				Reset progress
	// 			</Menu.Item>
	// 		</>
	// 	);
	// }

	return (
		<Menu
			opened={menuOpened}
			onChange={setMenuOpened}
			position="right-start"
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
					ref={ref}
					// onMouseEnter={() => setIsHovered(true)}
					// onMouseLeave={() => setIsHovered(false)}
					onClick={onClick}
					onTouchStart={(e) => {
						if (e.touches.length > 0) {
							touchStartRef.current = {
								x: e.touches[0].clientX,
								y: e.touches[0].clientY,
							};
						}
						handlers.onTouchStart?.(e);
					}}
					onTouchMove={(e) => {
						if (touchStartRef.current && e.touches.length > 0) {
							const dx = e.touches[0].clientX - touchStartRef.current.x;
							const dy = e.touches[0].clientY - touchStartRef.current.y;
							const distance = Math.hypot(dx, dy);
							if (distance > 12) {
								// Cancel long press when user is swiping
								handlers.onMouseLeave?.(
									e as unknown as React.MouseEvent<HTMLDivElement>,
								);
								touchStartRef.current = null;
							}
						}
					}}
					onTouchEnd={(e) => {
						touchStartRef.current = null;
						handlers.onTouchEnd?.(e);
					}}
					onMouseDown={handlers.onMouseDown}
					onMouseUp={handlers.onMouseUp}
					onMouseLeave={handlers.onMouseLeave}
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
						{hovered && (
							<ActionIcon
								variant="filled"
								color="dark"
								size="sm"
								radius="md"
								style={{
									position: "absolute",
									top: 8,
									right: 8,
									opacity: 0.8,
									zIndex: 10,
								}}
								onClick={(e: React.MouseEvent) => handleMenuIconClick(e)}
							>
								<Icon icon="lucide:more-vertical" width={16} />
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
				<Menu.Item
					leftSection={<Icon icon="lucide:check-circle" width={18} />}
					onClick={handleMarkFinished}
				>
					Mark finished
				</Menu.Item>
				<Menu.Item
					leftSection={<Icon icon="lucide:rotate-ccw" width={18} />}
					onClick={handleResetProgress}
					color="red"
				>
					Reset progress
				</Menu.Item>
			</Menu.Dropdown>
		</Menu>
	);
}
