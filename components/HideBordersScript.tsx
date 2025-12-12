/**
 * Synchronously sets the data-show-borders attribute before React hydrates
 * to prevent visual flashes. Similar to Mantine's ColorSchemeScript.
 */
export function HideBordersScript() {
	return (
		<script
			dangerouslySetInnerHTML={{
				__html: `
try {
  // Read from Zustand persisted storage (syncs with Capacitor Preferences)
  var persisted = localStorage.getItem("absolve-player-preferences");
  if (persisted) {
    var parsed = JSON.parse(persisted);
    var showBorders = parsed?.state?.showBorders;
    if (showBorders === true) {
      document.documentElement.setAttribute("data-show-borders", "true");
    }
  } else {
    // Default: show borders (set attribute if not in storage)
    document.documentElement.setAttribute("data-show-borders", "true");
  }
} catch (e) {}
`,
			}}
		/>
	);
}

