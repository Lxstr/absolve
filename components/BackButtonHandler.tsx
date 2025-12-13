// Back button handler for Capacitor apps
// Handles closing Mantine modals when back button is pressed

import { useEffect } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { modals } from "@mantine/modals";
import { usePlayer } from "../utils/player";

export function BackButtonHandler() {
	const { isExpanded, collapse } = usePlayer();

	useEffect(() => {
		// Only run on native platforms
		if (Capacitor.getPlatform() === "web") {
			return;
		}

		// Android back button handler
		const backButtonListener = App.addListener(
			"backButton",
			async ({ canGoBack }) => {
				// Check if any Mantine modals are open
				// Mantine modals are rendered in a portal, we can check for the modal container
				const modalContainer = document.querySelector(
					"[data-mantine-modal-stack]",
				);
				const hasOpenModals =
					modalContainer && modalContainer.children.length > 0;

				if (hasOpenModals) {
					// Close all modals
					modals.closeAll();
					return; // Don't navigate if we closed a modal
				}

				// Check if player is expanded
				if (isExpanded) {
					collapse();
					return;
				}

				// Default behavior: navigate back or exit app
				if (!canGoBack) {
					// Could show exit confirmation dialog here if needed
					App.exitApp();
				} else {
					window.history.back();
				}
			},
		);

		return () => {
			backButtonListener.then((listener) => listener.remove());
		};
	}, [isExpanded, collapse]);

	return null;
}
