# Codebase Review: Improvements and Simplifications

## Executive Summary

This review identifies opportunities for code simplification, deduplication, and architectural improvements across the Absolve codebase. The codebase is generally well-structured but has several areas where consolidation and simplification would improve maintainability.

---

## 1. Code Duplication Issues

### 1.1 Platform Detection Duplication

**Issue**: Platform detection logic (`Capacitor.isNativePlatform()`) is duplicated across multiple files with similar but not identical implementations.

**Locations**:

- `utils/http.ts` - `isNativePlatform()` with caching
- `utils/secureStorage.ts` - `isNativePlatform()` without caching
- `utils/session.ts` - Multiple inline checks
- `components/book-card/BookCard.tsx` - Platform check for touch detection
- `pages/+Layout.tsx` - Inline platform checks

**Recommendation**: Create a shared platform utility module:

```typescript
// utils/platform.ts
let cachedIsNative: boolean | null = null;
let platformDetectionPromise: Promise<boolean> | null = null;

export async function isNativePlatform(): Promise<boolean> {
  if (cachedIsNative !== null) return cachedIsNative;
  if (platformDetectionPromise) return platformDetectionPromise;

  platformDetectionPromise = (async () => {
    try {
      const { Capacitor } = await import("@capacitor/core");
      cachedIsNative = Capacitor.isNativePlatform();
      return cachedIsNative;
    } catch {
      cachedIsNative = false;
      return false;
    }
  })();

  return platformDetectionPromise;
}

export async function getPlatform(): Promise<string> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    return Capacitor.getPlatform();
  } catch {
    return "web";
  }
}
```

**Impact**: Reduces duplication, ensures consistent behavior, centralizes platform logic.

---

### 1.2 Storage Adapter Duplication

**Issue**: The Capacitor Preferences storage adapter is duplicated in `utils/player.ts` and `utils/preferences.ts`.

**Current Code** (duplicated in both files):

```typescript
const capacitorStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const { value } = await Preferences.get({ key: name });
    return value;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await Preferences.set({ key: name, value });
  },
  removeItem: async (name: string, value: string): Promise<void> => {
    await Preferences.remove({ key: name });
  },
};
```

**Recommendation**: Extract to shared utility:

```typescript
// utils/storage.ts
import { Preferences } from "@capacitor/preferences";
import { createJSONStorage, type StateStorage } from "zustand/middleware";

export const capacitorStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const { value } = await Preferences.get({ key: name });
    return value;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await Preferences.set({ key: name, value });
  },
  removeItem: async (name: string): Promise<void> => {
    await Preferences.remove({ key: name });
  },
};

export const createCapacitorStorage = () =>
  createJSONStorage(() => capacitorStorage);
```

**Impact**: Single source of truth for storage adapter, easier to maintain and test.

---

### 1.3 Settings Modal Duplication

**Issue**: The settings page (`pages/settings/+Page.tsx`) has nearly identical modal code for skip backward and skip forward settings (lines 316-350 and 357-391).

**Recommendation**: Extract to reusable component:

```typescript
// components/SkipValueModal.tsx
interface SkipValueModalProps {
  opened: boolean;
  onClose: () => void;
  value: SkipValue;
  onChange: (value: SkipValue) => void;
  title: string;
}

export function SkipValueModal({
  opened,
  onClose,
  value,
  onChange,
  title,
}: SkipValueModalProps) {
  return (
    <Modal opened={opened} onClose={onClose} title={title} centered size="md">
      <Stack gap="xs">
        <Button
          variant={value === null ? "filled" : "subtle"}
          onClick={() => {
            onChange(null);
            onClose();
          }}
          fullWidth
          justify="start"
        >
          None
        </Button>
        {SKIP_VALUES.map((skipValue) => (
          <Button
            key={skipValue}
            variant={value === skipValue ? "filled" : "subtle"}
            onClick={() => {
              onChange(skipValue);
              onClose();
            }}
            fullWidth
            justify="start"
          >
            {skipValue} seconds
          </Button>
        ))}
      </Stack>
    </Modal>
  );
}
```

**Impact**: Reduces ~70 lines of duplicate code, easier to maintain and extend.

---

### 1.4 Event Listener Setup Duplication

**Issue**: Both `components/Player.tsx` and `components/PlayerManager.tsx` set up similar AbsAudioPlayer event listeners, though with different purposes.

**Current State**:

- `Player.tsx`: Sets up listeners for UI updates (lines 58-184)
- `PlayerManager.tsx`: Sets up listeners for state management (lines 107-263)

**Recommendation**:

- Keep `PlayerManager.tsx` as the single source of truth for event listeners
- Remove duplicate listeners from `Player.tsx` and rely on Zustand store updates
- `Player.tsx` should only poll for time updates and render UI

**Impact**: Eliminates duplicate listener setup, reduces potential race conditions, simplifies architecture.

---

## 2. Debug Code in Production

### 2.1 Console.log Statements

**Issue**: Multiple `console.log` statements left in production code for debugging.

**Locations**:

- `pages/settings/+Page.tsx` lines 38-41: Debug logs for authentication state
- `components/ExpandedPlayer.tsx` lines 86-89: Debug log for chapters
- `components/ExpandedPlayer.tsx` lines 175, 185: Debug logs for chapter navigation
- `utils/session.ts` line 249: Token expiry logging (may be intentional)
- `components/horizontal-book-scroll/HorizontalBookScroll.tsx` lines 213-243: Extensive debug logging

**Recommendation**:

1. Remove or wrap in development-only checks:

```typescript
if (import.meta.env.DEV) {
  console.log(...);
}
```

2. Or use a proper logging utility that can be configured:

```typescript
// utils/logger.ts
export const logger = {
  log: (...args: unknown[]) => {
    if (import.meta.env.DEV) console.log(...args);
  },
  error: (...args: unknown[]) => console.error(...args),
  warn: (...args: unknown[]) => console.warn(...args),
};
```

**Impact**: Cleaner production builds, better performance, no accidental data leaks.

---

## 3. Simplification Opportunities

### 3.1 Settings Page Complexity

**Issue**: The settings page has repetitive Switch components with identical styling.

**Current Code** (repeated 3+ times):

```typescript
<Switch
  withThumbIndicator={false}
  label="Show borders"
  checked={showBorders}
  onChange={(e) => setShowBorders(e.currentTarget.checked)}
  labelPosition="left"
  size="md"
  styles={{ body: { justifyContent: "space-between" } }}
/>
```

**Recommendation**: Create a reusable component:

```typescript
// components/SettingsSwitch.tsx
interface SettingsSwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function SettingsSwitch({
  label,
  checked,
  onChange,
}: SettingsSwitchProps) {
  return (
    <Switch
      withThumbIndicator={false}
      label={label}
      checked={checked}
      onChange={(e) => onChange(e.currentTarget.checked)}
      labelPosition="left"
      size="md"
      styles={{ body: { justifyContent: "space-between" } }}
    />
  );
}
```

**Impact**: Reduces repetition, easier to maintain consistent styling.

---

### 3.2 Layout Component useEffect Consolidation

**Issue**: `pages/+Layout.tsx` has multiple separate `useEffect` hooks for similar DOM manipulation (lines 430-472).

**Current Structure**:

- Separate effects for `showBorders`, `showCards`, `fontFamily`, `fontSize`

**Recommendation**: Consolidate into a single effect or use a custom hook:

```typescript
// hooks/useDocumentAttributes.ts
export function useDocumentAttributes() {
  const { showBorders, showCards, fontFamily, fontSize } =
    usePlayerPreferences();

  useEffect(() => {
    if (typeof document === "undefined") return;

    // Borders
    if (showBorders) {
      document.documentElement.setAttribute("data-show-borders", "true");
    } else {
      document.documentElement.removeAttribute("data-show-borders");
    }

    // Cards
    if (showCards) {
      document.documentElement.setAttribute("data-show-cards", "true");
    } else {
      document.documentElement.removeAttribute("data-show-cards");
    }

    // Font family
    const fontFamilyValue = getFontFamily(fontFamily);
    document.documentElement.style.setProperty(
      "--app-font-family",
      fontFamilyValue
    );
    document.body.style.fontFamily = fontFamilyValue;

    // Font size
    document.documentElement.style.setProperty(
      "--app-font-size",
      `${fontSize}px`
    );
    document.documentElement.style.fontSize = `${fontSize}px`;
  }, [showBorders, showCards, fontFamily, fontSize]);
}
```

**Impact**: Cleaner component, better performance (single effect), easier to test.

---

### 3.3 Session Management Complexity

**Issue**: `utils/session.ts` has complex logic mixing Zustand persistence, Capacitor Preferences, and secure storage with multiple conditional branches.

**Recommendations**:

1. **Extract storage operations**: Create separate functions for storing/retrieving session data
2. **Simplify hydration logic**: Break down `useHasHydrated` into smaller, testable functions
3. **Reduce conditional nesting**: Use early returns and guard clauses

**Example Refactor**:

```typescript
// Extract storage operations
async function storeSessionData(key: string, value: string | null) {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      if (value) {
        await Preferences.set({ key, value });
      } else {
        await Preferences.remove({ key });
      }
    }
  } catch (error) {
    console.warn(`[session] Failed to store ${key}:`, error);
  }
}
```

**Impact**: Easier to understand, test, and maintain.

---

### 3.4 Magic Numbers and Constants

**Issue**: Magic numbers scattered throughout codebase without named constants.

**Examples**:

- `pages/+Layout.tsx` line 514: `const headerHeight = 60;`
- `pages/+Layout.tsx` line 523: `const footerHeight = 60;`
- `components/Player.tsx` line 46: `setInterval(pollTime, 500);` (500ms polling)
- `components/PlayerManager.tsx` line 40: `15000` (15 second timeout)
- `utils/http.ts` line 58: `300` (5 minutes buffer)

**Recommendation**: Extract to constants file:

```typescript
// utils/constants.ts
export const LAYOUT = {
  HEADER_HEIGHT: 60,
  FOOTER_HEIGHT: 60,
} as const;

export const PLAYER = {
  POLL_INTERVAL_MS: 500,
  LOADING_TIMEOUT_MS: 15000,
} as const;

export const AUTH = {
  TOKEN_EXPIRY_BUFFER_SECONDS: 300, // 5 minutes
} as const;
```

**Impact**: Easier to maintain, self-documenting code, single place to adjust values.

---

## 4. Architecture Improvements

### 4.1 Component Organization

**Issue**: Some components are quite large and could be split.

**Examples**:

- `components/ExpandedPlayer.tsx` (817 lines) - Could extract:
  - Speed control menu
  - Chapter list
  - Timer functionality
  - Settings panel
- `pages/settings/+Page.tsx` (465 lines) - Could extract:
  - Server section
  - Player settings section
  - Browsing section

**Recommendation**: Split into smaller, focused components following single responsibility principle.

**Impact**: Better maintainability, easier testing, improved code reusability.

---

### 4.2 Type Safety Improvements

**Issue**: Some `any` types used where more specific types could be defined.

**Locations**:

- `utils/player.ts` line 30: `playbackSession: any | null;`
- `components/PlayerManager.tsx` line 172: `async (session: any) => {`
- `components/ExpandedPlayer.tsx` line 42: `playbackSession`

**Recommendation**: Define proper types for playback session:

```typescript
// utils/types.ts
export interface PlaybackSession {
  id?: string;
  libraryItemId?: string;
  mediaId?: string;
  displayTitle?: string;
  displayAuthor?: string;
  bookName?: string;
  author?: string;
  cover?: string;
  mediaMetadata?: {
    title?: string;
    author?: string;
    coverUrl?: string;
    cover?: string;
  };
  chapters?: Array<{ title: string; start: number; end: number }>;
  currentTime?: number;
  duration?: number;
}
```

**Impact**: Better type safety, improved IDE autocomplete, catch errors at compile time.

---

### 4.3 Error Handling Consistency

**Issue**: Inconsistent error handling patterns across the codebase.

**Examples**:

- Some functions use try-catch with silent failures
- Others use console.error
- Some throw errors, others return null/undefined

**Recommendation**: Establish consistent error handling patterns:

```typescript
// utils/errors.ts
export class AppError extends Error {
  constructor(message: string, public code?: string, public cause?: unknown) {
    super(message);
    this.name = "AppError";
  }
}

export function handleError(error: unknown, context: string): void {
  if (error instanceof AppError) {
    console.error(`[${context}] ${error.message}`, error.cause);
  } else if (error instanceof Error) {
    console.error(`[${context}] ${error.message}`, error);
  } else {
    console.error(`[${context}] Unknown error:`, error);
  }
}
```

**Impact**: Consistent error handling, easier debugging, better user experience.

---

## 5. Performance Optimizations

### 5.1 Unnecessary Re-renders

**Issue**: Some components may re-render unnecessarily due to object/array recreations.

**Example**: `components/ExpandedPlayer.tsx` line 81:

```typescript
const effectiveChapters: Array<{...}> = (chapters?.length ? chapters : playbackSession?.chapters) ?? [];
```

**Recommendation**: Memoize computed values:

```typescript
const effectiveChapters = useMemo(() => {
  return (chapters?.length ? chapters : playbackSession?.chapters) ?? [];
}, [chapters, playbackSession?.chapters]);
```

**Impact**: Reduced re-renders, better performance.

---

### 5.2 Bundle Size

**Issue**: Large components importing entire libraries.

**Recommendation**: Use tree-shaking friendly imports where possible, consider code splitting for large features.

**Impact**: Smaller bundle size, faster load times.

---

## 6. Code Quality Issues

### 6.1 Unused Code

**Issue**: Some commented-out code and unused imports.

**Examples**:

- `pages/+Layout.tsx` lines 228, 235: Commented out Tooltip
- `components/MiniPlayer.tsx` line 131: Commented out icon option
- Various files may have unused imports

**Recommendation**: Remove commented code, use linter to catch unused imports.

**Impact**: Cleaner codebase, easier to read.

---

### 6.2 Inconsistent Naming

**Issue**: Some inconsistencies in naming conventions.

**Examples**:

- `isAuthenticated` vs `isAuthenticated` (both used)
- `serverUrl` vs `serverURL` (should be consistent)

**Recommendation**: Establish and enforce naming conventions, use ESLint/Biome rules.

**Impact**: More consistent, professional codebase.

---

## 7. Testing Opportunities

**Issue**: No visible test files in the codebase structure.

**Recommendation**: Add unit tests for:

- Utility functions (formatTime, getProgress, etc.)
- Storage adapters
- Platform detection
- Error handling utilities

**Impact**: Better code reliability, easier refactoring, documentation through tests.

---

## Priority Recommendations

### High Priority (Do First)

1. ✅ Extract platform detection utility
2. ✅ Extract storage adapter
3. ✅ Remove debug console.log statements
4. ✅ Create reusable SkipValueModal component
5. ✅ Extract magic numbers to constants

### Medium Priority (Do Next)

1. Consolidate Layout useEffect hooks
2. Simplify session management
3. Create SettingsSwitch component
4. Improve type safety (remove `any` types)
5. Extract large components into smaller ones

### Low Priority (Nice to Have)

1. Add unit tests
2. Establish error handling patterns
3. Code splitting for large features
4. Performance optimizations (memoization)

---

## Summary

The codebase is well-structured overall, but there are clear opportunities for improvement:

- **~200-300 lines** of code could be eliminated through deduplication
- **5-10 components** could be extracted for better organization
- **Multiple utilities** should be shared instead of duplicated
- **Debug code** should be removed or properly gated
- **Type safety** could be improved in several areas

Implementing these changes would result in:

- ✅ Reduced code duplication
- ✅ Improved maintainability
- ✅ Better type safety
- ✅ Cleaner production builds
- ✅ Easier testing
- ✅ More consistent codebase
