/**
 * Synchronously sets the data-show-cards attribute before React hydrates
 * to prevent visual flashes. Similar to Mantine's ColorSchemeScript.
 */
export function ShowCardsScript() {
	return (
		<script
			dangerouslySetInnerHTML={{
				__html: `
try {
  // Read from Zustand persisted storage (syncs with Capacitor Preferences)
  var persisted = localStorage.getItem("absolve-player-preferences");
  if (persisted) {
    var parsed = JSON.parse(persisted);
    var showCards = parsed?.state?.showCards;
    if (showCards === true) {
      document.documentElement.setAttribute("data-show-cards", "true");
    }
  }
} catch (e) {}
`,
			}}
		/>
	);
}

