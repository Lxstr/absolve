import { useEffect } from "react";
import { usePlayer } from "../utils/player";

/**
 * Registers AbsAudioPlayer listeners once and keeps the player store in sync.
 * Should be mounted near the app root (e.g., in +Layout).
 */
export function PlayerManager() {
	const {
		setPlaying,
		setLoading,
		setCurrentTime,
		setDuration,
		setBook,
		setPlaybackSession,
		show,
		hide,
		reset,
	} = usePlayer();

	useEffect(() => {
		let onPlayingUpdateListener: { remove: () => void } | null = null;
		let onPlaybackClosedListener: { remove: () => void } | null = null;
		let onPlaybackFailedListener: { remove: () => void } | null = null;
		let onMetadataListener: { remove: () => void } | null = null;
		let onPlaybackSessionListener: { remove: () => void } | null = null;

		const setup = async () => {
			// Wait for Capacitor to be ready (especially on first launch)
			if (typeof window !== "undefined" && "Capacitor" in window) {
				const { Capacitor } = await import("@capacitor/core");
				// Give Capacitor a moment to initialize
				await new Promise((resolve) => setTimeout(resolve, 100));
			}

			const { AbsAudioPlayer } = await import("../plugins/capacitor");

			onPlayingUpdateListener = await AbsAudioPlayer.addListener(
				"onPlayingUpdate",
				(data: { value: boolean }) => {
					setPlaying(data.value);
					if (data.value) {
						setLoading(false);
						show();
					}
				},
			);

			onMetadataListener = await AbsAudioPlayer.addListener(
				"onMetadata",
				(data: { duration: number; currentTime: number; playerState: number }) => {
					if (typeof data.duration === "number") setDuration(data.duration);
					if (typeof data.currentTime === "number") setCurrentTime(data.currentTime);
					// playerState READY/PLAYING => stop loading
					if (data.playerState !== undefined && data.playerState !== 0) {
						setLoading(false);
					}
				},
			);

			onPlaybackSessionListener = await AbsAudioPlayer.addListener(
				"onPlaybackSession",
				(session: any) => {
					setPlaybackSession(session);
					// Best-effort derive book info for mini/expanded players
					if (session) {
						const title =
							session.displayTitle ||
							session.mediaMetadata?.title ||
							session.bookName ||
							"Unknown";
						const author =
							session.displayAuthor ||
							session.mediaMetadata?.author ||
							session.author ||
							undefined;
						const coverUrl =
							session.cover ||
							session.mediaMetadata?.coverUrl ||
							session.mediaMetadata?.cover ||
							undefined;
						const id =
							session.libraryItemId ||
							session.mediaId ||
							session.id ||
							"unknown";

						setBook({
							id,
							title,
							author,
							coverUrl,
						});
						show();
					}
					setLoading(false);
				},
			);

			onPlaybackClosedListener = await AbsAudioPlayer.addListener(
				"onPlaybackClosed",
				() => {
					setLoading(false);
					setPlaying(false);
					hide();
					reset();
				},
			);

			onPlaybackFailedListener = await AbsAudioPlayer.addListener(
				"onPlaybackFailed",
				() => {
					setLoading(false);
					setPlaying(false);
				},
			);
		};

		setup();

		return () => {
			onPlayingUpdateListener?.remove();
			onPlaybackSessionListener?.remove();
			onMetadataListener?.remove();
			onPlaybackClosedListener?.remove();
			onPlaybackFailedListener?.remove();
		};
	}, [
		hide,
		reset,
		setBook,
		setCurrentTime,
		setDuration,
		setLoading,
		setPlaybackSession,
		setPlaying,
		show,
	]);

	return null;
}

