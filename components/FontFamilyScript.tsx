/**
 * Synchronously sets the font family before React hydrates
 * to prevent visual flashes. Similar to Mantine's ColorSchemeScript.
 */
export function FontFamilyScript() {
	return (
		<script
			dangerouslySetInnerHTML={{
				__html: `
try {
  // Read from Zustand persisted storage (syncs with Capacitor Preferences)
  var persisted = localStorage.getItem("absolve-player-preferences");
  if (persisted) {
    var parsed = JSON.parse(persisted);
    var fontFamily = parsed?.state?.fontFamily || "source-sans";
    
    var fontFamilyValue;
    switch (fontFamily) {
      case "system":
        fontFamilyValue = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
        break;
      case "hyperlegible":
        fontFamilyValue = '"Atkinson Hyperlegible", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        break;
      case "source-sans":
      default:
        fontFamilyValue = '"Source Sans Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
        break;
    }
    
    document.documentElement.style.setProperty("--app-font-family", fontFamilyValue);
    if (document.body) {
      document.body.style.fontFamily = fontFamilyValue;
    }
  } else {
    // Default: Source Sans
    var defaultFont = '"Source Sans Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    document.documentElement.style.setProperty("--app-font-family", defaultFont);
    if (document.body) {
      document.body.style.fontFamily = defaultFont;
    }
  }
} catch (e) {}
`,
			}}
		/>
	);
}

