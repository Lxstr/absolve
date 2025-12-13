// https://vike.dev/onPageTransitionStart

import type { PageContextClient } from "vike/types";
import { modals } from "@mantine/modals";
import { Capacitor } from "@capacitor/core";
import { usePlayer } from "../utils/player";

export async function onPageTransitionStart(pageContext: Partial<PageContextClient>) {
  console.log("Page transition start");
  console.log("pageContext.isBackwardNavigation", pageContext.isBackwardNavigation);
  document.body.classList.add("page-transition");

  // iOS workaround: Close modals and collapse player on route change (swipe navigation)
  // This handles the case where iOS swipe navigation doesn't trigger backButton event
  if (Capacitor.getPlatform() === "ios") {
    // Check if any Mantine modals are open
    const modalContainer = document.querySelector("[data-mantine-modal-stack]");
    const hasOpenModals = modalContainer && modalContainer.children.length > 0;

    if (hasOpenModals) {
      // Close all modals before navigation
      modals.closeAll();
    }

    // Collapse player if expanded
    const playerState = usePlayer.getState();
    if (playerState.isExpanded) {
      usePlayer.getState().collapse();
    }

    // Note: Reader state (showReader) doesn't exist in React app yet
    // Add similar handling when reader functionality is implemented
  }
}
