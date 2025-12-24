// https://vike.dev/Layout

import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import "./tailwind.css";
import {
  AppShell,
  createTheme,
  ColorSchemeScript,
  MantineProvider,
  Group,
  ActionIcon,
  Stack,
  Title,
  useMantineColorScheme,
  Tooltip,
} from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { useDisclosure } from "@mantine/hooks";
import { Notifications, showNotification } from "@mantine/notifications";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
} from "react";
import { Tab } from "../components/Tab";
import { LoginModal } from "../components/LoginModal";
import { MiniPlayer } from "../components/MiniPlayer";
import { ExpandedPlayer } from "../components/ExpandedPlayer";
import { PlayerManager } from "../components/PlayerManager";
import { BackButtonHandler } from "../components/BackButtonHandler";
import { PullToRefresh } from "../components/PullToRefresh";
import { TabCache } from "../components/TabCache";
import { usePageContext } from "vike-react/usePageContext";
import { usePlayerPreferences } from "../utils/preferences";
import { Icon } from "@iconify/react";
import { useLibrarySort } from "../utils/librarySort";
import { Menu } from "@mantine/core";

// Query keys for Layout-specific queries
const queryKeys = {
  book: (bookId: string) => ["absplayer", "book", bookId] as const,
};

const theme = createTheme({
  fontFamily:
    'var(--app-font-family, "Source Sans Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif)',
  fontFamilyMonospace: "Monaco, Courier, monospace",
  defaultRadius: "4px",
  primaryColor: "gray",
  primaryShade: { light: 6, dark: 6 },
  focusRing: "auto",
  colors: {
    gray: [
      "#f8f9fa",
      "#e9ecef",
      "#dee2e6",
      "#ced4da",
      "#adb5bd",
      "#6c757d",
      "#495057",
      "#343a40",
      "#212529",
      "#111827", // add a 10th shade if you want a darker endpoint
    ],
  },
});

// Create QueryClient instance outside component
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes (formerly cacheTime)
      refetchOnWindowFocus: false,
      retry: 2,
      // Handle 304 Not Modified responses gracefully
      retryOnMount: false, // Don't retry if we get 304
      onError: (error, query) => {
        // Only show notification if all retries have been exhausted
        // React Query calls onError after the final retry fails
        // Don't show notification for 304 errors (they're handled gracefully - means cached data is still valid)
        // Check multiple ways the 304 status might be encoded in the error
        const has304Status =
          (error &&
            typeof error === "object" &&
            "status" in error &&
            (error as { status?: number }).status === 304) ||
          (error instanceof Error &&
            (error as Error & { status?: number }).status === 304);

        // Also check error message for 304_NOT_MODIFIED pattern (used in HorizontalBookScroll)
        const errorMessageText =
          (error instanceof Error && error.message) ||
          (typeof error === "string" ? error : "");

        // Consider any message containing "304" to be a not-modified signal
        const is304Message =
          errorMessageText.includes("304") ||
          error === "304_NOT_MODIFIED" ||
          error === "ERROR_304";

        if (has304Status || is304Message) {
          return; // 304 is not an error - it means data hasn't changed, use cached version
        }

        const errorMessage =
          error instanceof Error
            ? error.message
            : typeof error === "string"
              ? error
              : "Failed to load data. Please check your connection and try again.";

        showNotification({
          id: "query-error", // Use same key so notifications don't stack
          title: "Error loading data",
          message: errorMessage,
          color: "red",
        });
      },
    },
  },
});

// Navigation links shared across components
const navLinks = [
  {
    href: "/",
    label: "Home",
    icon: "heroicons:home",
    selectedIcon: "heroicons:home-solid",
  },
  {
    href: "/library",
    label: "Library",
    icon: "heroicons:building-library",
    selectedIcon: "heroicons:building-library-20-solid",
  },
  {
    href: "/series",
    label: "Series",
    icon: "heroicons:squares-2x2",
    selectedIcon: "heroicons:squares-2x2-16-solid",
  },
  {
    href: "/authors",
    label: "Authors",
    icon: "heroicons:user-group",
    selectedIcon: "heroicons:user-group-solid",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: "heroicons:cog-6-tooth",
    selectedIcon: "heroicons:cog-6-tooth-solid",
  },
];

function LibrarySortButton() {
  const { sortField, sortDesc, setSortField, setSortDirection } =
    useLibrarySort();

  const sortOptions = [
    { value: "addedAt" as const, label: "Date Added" },
    { value: "title" as const, label: "Title" },
    { value: "author" as const, label: "Author" },
    { value: "publishedYear" as const, label: "Year Published" },
  ];

  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon
          variant="transparent"
          color="gray"
          size="lg"
          aria-label="Sort options"
        >
          <Icon icon="heroicons:bars-arrow-up" width={20} height={20} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="bg-toolbar">
        <Menu.Label>Sort by</Menu.Label>
        {sortOptions.map((option) => (
          <Menu.Item
            key={option.value}
            leftSection={
              sortField === option.value ? (
                <Icon icon="heroicons:check" width={16} height={16} />
              ) : null
            }
            onClick={() => setSortField(option.value)}
          >
            {option.label}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>Order</Menu.Label>
        <Menu.Item
          leftSection={
            sortDesc === 0 ? (
              <Icon icon="heroicons:check" width={16} height={16} />
            ) : null
          }
          onClick={() => setSortDirection("asc")}
        >
          Ascending
        </Menu.Item>
        <Menu.Item
          leftSection={
            sortDesc === 1 ? (
              <Icon icon="heroicons:check" width={16} height={16} />
            ) : null
          }
          onClick={() => setSortDirection("desc")}
        >
          Descending
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

function HeaderTitle() {
  const pageContext = usePageContext();
  const { urlPathname, routeParams } = pageContext;
  const bookId = routeParams?.id;
  const isBookPage = urlPathname.startsWith("/book/");
  const isLibraryPage = urlPathname === "/library";

  const queryClient = useQueryClient();

  // Read book title from cache only - don't fetch, let the book page handle that
  // Use a state to force re-render when cache updates
  const [bookTitle, setBookTitle] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!isBookPage || !bookId) {
      setBookTitle(undefined);
      return;
    }

    // Check cache immediately
    const cached = queryClient.getQueryData<{ title: string }>(
      queryKeys.book(bookId),
    );
    if (cached?.title) {
      setBookTitle(cached.title);
    }

    // Subscribe to cache changes
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (
        event.query.queryKey[0] === "absplayer" &&
        event.query.queryKey[1] === "book" &&
        event.query.queryKey[2] === bookId
      ) {
        const data = event.query.state.data as { title?: string } | undefined;
        if (data?.title) {
          setBookTitle(data.title);
        }
      }
    });

    return () => unsubscribe();
  }, [isBookPage, bookId, queryClient]);

  // Get current page name from pathname
  const getPageName = () => {
    if (urlPathname === "/") return "Home";
    const matchingLink = navLinks.find(
      (link) => link.href !== "/" && urlPathname.startsWith(link.href),
    );
    if (matchingLink) return matchingLink.label;
    if (isBookPage) {
      // Return book title if available, otherwise fallback to "Book"
      return bookTitle || "Book";
    }
    // Fallback: capitalize first letter of pathname
    const pathSegment = urlPathname.split("/").filter(Boolean)[0];
    if (pathSegment) {
      return pathSegment.charAt(0).toUpperCase() + pathSegment.slice(1);
    }
    return "Audiobooks";
  };

  const currentPageName = getPageName();

  return (
    // <Tooltip label={currentPageName}>
    <Title
      order={3}
      className="overflow-hidden text-ellipsis whitespace-nowrap max-w-full line-clamp-1"
    >
      {currentPageName}
    </Title>
    // </Tooltip>
  );
}

const getFontFamily = (fontType: string) => {
  switch (fontType) {
    case "system":
      return '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    case "hyperlegible":
      return '"Atkinson Hyperlegible", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    case "source-sans":
    default:
      return '"Source Sans Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  }
};

function StatusBarConfig() {
  const { colorScheme } = useMantineColorScheme();

  // Configure StatusBar icon style for native platforms
  // Background is transparent (set in Android XML), content shows through
  useEffect(() => {
    const configureStatusBar = async () => {
      try {
        const { Capacitor } = await import("@capacitor/core");
        if (Capacitor.isNativePlatform()) {
          const { SafeArea } = await import("@capacitor-community/safe-area");

          const isDark = colorScheme === "dark";

          // Set status bar icon style (light icons for dark bg, dark icons for light bg)
          await SafeArea.setSystemBarsStyle({
            style: isDark ? "DARK" : "LIGHT",
          });
        }
      } catch (error) {
        // StatusBar plugin not available or error - ignore
        console.debug("StatusBar configuration skipped:", error);
      }
    };

    configureStatusBar();
  }, [colorScheme]);

  return null;
}

function ScrollRestorer({
  scrollElementRef,
}: {
  scrollElementRef?: React.RefObject<HTMLElement | null>;
}) {
  const { urlPathname } = usePageContext();
  const restoredKeysRef = useRef(new Set<string>());
  const scrollKey = `vertical-scroll-${urlPathname || "/"}`;
  const scrollElement = scrollElementRef?.current;

  // Skip scroll restoration for book pages
  const isBookPage = urlPathname.startsWith("/book/");

  const saveScroll = useCallback(() => {
    if (typeof window === "undefined") return;
    const el =
      scrollElementRef?.current ||
      document.scrollingElement ||
      document.documentElement ||
      null;
    const currentY = el ? el.scrollTop : window.scrollY || 0;
    sessionStorage.setItem(scrollKey, String(currentY));
  }, [scrollKey, scrollElementRef]);

  // Save on scroll (throttled via rAF), pagehide, and when tab becomes hidden
  // Skip entirely for book pages
  useEffect(() => {
    if (typeof window === "undefined" || isBookPage) return;

    const target =
      scrollElement ||
      document.scrollingElement ||
      document.documentElement ||
      window;

    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        saveScroll();
        ticking = false;
      });
    };

    const handlePageHide = () => saveScroll();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        saveScroll();
      }
    };

    target.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      target.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      saveScroll();
    };
  }, [saveScroll, scrollElement]);

  // Clear scroll position for book pages to prevent interference
  useEffect(() => {
    if (isBookPage && typeof window !== "undefined") {
      // Clear any saved scroll position for this book page
      sessionStorage.removeItem(scrollKey);
      // Reset scroll to top when navigating to a book page
      const el =
        scrollElementRef?.current ||
        document.scrollingElement ||
        document.documentElement ||
        null;
      if (el) {
        el.scrollTo({ top: 0, behavior: "auto" });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }
  }, [isBookPage, scrollKey, scrollElementRef]);

  // Restore after navigation (only for non-book pages)
  useLayoutEffect(() => {
    if (typeof window === "undefined" || isBookPage) return;
    if (restoredKeysRef.current.has(scrollKey)) return;

    const saved = sessionStorage.getItem(scrollKey);
    restoredKeysRef.current.add(scrollKey);
    if (saved === null) return;

    const targetY = Number(saved);
    const el =
      scrollElement ||
      document.scrollingElement ||
      document.documentElement ||
      null;
    let attempts = 0;
    let frameId: number | null = null;

    const applyScroll = () => {
      if (el) {
        el.scrollTo({ top: targetY, behavior: "auto" });
      } else {
        window.scrollTo({ top: targetY, behavior: "auto" });
      }
      attempts += 1;

      // Retry briefly if layout not ready yet
      const currentY = el ? el.scrollTop : window.scrollY;
      if (attempts < 6 && Math.abs(currentY - targetY) > 1) {
        frameId = requestAnimationFrame(applyScroll);
      }
    };

    applyScroll();

    return () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [scrollKey, scrollElement, isBookPage]);

  return null;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [opened] = useDisclosure();
  const { showBorders, showCards, fontFamily, fontSize } =
    usePlayerPreferences();
  const { urlPathname } = usePageContext();
  const isBookPage = urlPathname.startsWith("/book/");
  const mainRef = useRef<HTMLElement | null>(null);
  const lastScrollY = useRef(0);
  const headerScrollOffset = useRef(0);
  const footerScrollOffset = useRef(0);
  const handleBack = useCallback(() => {
    if (typeof window === "undefined") return;
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = "/";
    }
  }, []);

  // Sync showBorders preference to root element for CSS (updates when preference changes)
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (showBorders) {
        document.documentElement.setAttribute("data-show-borders", "true");
      } else {
        document.documentElement.removeAttribute("data-show-borders");
      }
    }
  }, [showBorders]);

  // Sync showCards preference to root element for CSS (updates when preference changes)
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (showCards) {
        document.documentElement.setAttribute("data-show-cards", "true");
      } else {
        document.documentElement.removeAttribute("data-show-cards");
      }
    }
  }, [showCards]);

  // Apply font family dynamically
  useEffect(() => {
    if (typeof document !== "undefined") {
      const fontFamilyValue = getFontFamily(fontFamily);
      document.documentElement.style.setProperty(
        "--app-font-family",
        fontFamilyValue,
      );
      document.body.style.fontFamily = fontFamilyValue;
    }
  }, [fontFamily]);

  // Apply font size dynamically
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.style.setProperty(
        "--app-font-size",
        `${fontSize}px`,
      );
      document.documentElement.style.fontSize = `${fontSize}px`;
    }
  }, [fontSize]);

  // Handle navbar hide/show on scroll
  useEffect(() => {
    if (typeof window === "undefined") return;

    let mainElement: HTMLElement | null = null;
    let frameId: number | null = null;
    let cleanup: (() => void) | null = null;
    let rafId: number | null = null;
    let ticking = false;

    const setupScrollListener = () => {
      mainElement = mainRef.current;
      if (!mainElement) {
        // Retry on next frame if ref not ready
        frameId = requestAnimationFrame(setupScrollListener);
        return;
      }

      const handleScroll = () => {
        if (!mainElement || ticking) return;

        ticking = true;

        rafId = requestAnimationFrame(() => {
          if (!mainElement) {
            ticking = false;
            return;
          }

          const currentScrollY = mainElement.scrollTop;
          const scrollDelta = currentScrollY - lastScrollY.current;

          const headerElement = document.querySelector(
            ".mantine-AppShell-header",
          ) as HTMLElement;
          const footerElement = document.querySelector(
            ".mantine-AppShell-footer",
          ) as HTMLElement;

          // Calculate header height
          const headerHeight = 60;
          let headerMaxOffset = headerHeight;
          if (headerElement) {
            const computedStyle = getComputedStyle(headerElement);
            const paddingTop = parseFloat(computedStyle.paddingTop) || 0;
            headerMaxOffset = headerHeight + paddingTop;
          }

          // Calculate footer height
          const footerHeight = 60;
          let footerMaxOffset = footerHeight;
          if (footerElement) {
            const computedStyle = getComputedStyle(footerElement);
            const paddingBottom = parseFloat(computedStyle.paddingBottom) || 0;
            footerMaxOffset = footerHeight + paddingBottom;
          }

          if (scrollDelta !== 0) {
            headerScrollOffset.current -= scrollDelta;
            footerScrollOffset.current -= scrollDelta;
          }

          if (currentScrollY < 5) {
            headerScrollOffset.current = 0;
            footerScrollOffset.current = 0;
          } else {
            headerScrollOffset.current = Math.max(
              -headerMaxOffset,
              Math.min(0, headerScrollOffset.current),
            );
            footerScrollOffset.current = Math.max(
              -footerMaxOffset,
              Math.min(0, footerScrollOffset.current),
            );
          }

          // Apply scroll offsets to document element
          document.documentElement.style.setProperty(
            "--header-scroll-offset",
            `${headerScrollOffset.current}px`,
          );
          document.documentElement.style.setProperty(
            "--footer-scroll-offset",
            `${footerScrollOffset.current}px`,
          );

          lastScrollY.current = currentScrollY;
          ticking = false;
        });
      };

      // Initialize the variables
      if (typeof document !== "undefined") {
        document.documentElement.style.setProperty(
          "--header-scroll-offset",
          "0px",
        );
        document.documentElement.style.setProperty(
          "--footer-scroll-offset",
          "0px",
        );
      }

      mainElement.addEventListener("scroll", handleScroll, { passive: true });

      cleanup = () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
        mainElement?.removeEventListener("scroll", handleScroll);
      };
    };

    setupScrollListener();

    return () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
      cleanup?.();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ColorSchemeScript defaultColorScheme="auto" />
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <ModalsProvider>
          <StatusBarConfig />
          <ScrollRestorer scrollElementRef={mainRef} />
          <PullToRefresh scrollElementRef={mainRef} />
          <BackButtonHandler />
          <LoginModal />
          <PlayerManager />

          <AppShell
            header={{ height: 60 }}
            navbar={{
              width: 150,
              breakpoint: "sm",
              collapsed: { mobile: !opened },
            }}
            footer={{ height: 50, offset: false }}
            padding="md"
          >
            <AppShell.Header className="bg-toolbar content-center">
              <Group wrap="nowrap" my="xs" gap="sm" px="sm" justify="space-between">
                <Group wrap="nowrap" gap="sm" style={{ flex: 1, minWidth: 0 }}>
                  {isBookPage && (
                    <ActionIcon
                      variant="transparent"
                      color="gray"
                      size="lg"
                      aria-label="Go back"
                      onClick={handleBack}
                    >
                      <Icon icon="heroicons:arrow-left" width={20} height={20} />
                    </ActionIcon>
                  )}
                  <HeaderTitle />
                </Group>
                {urlPathname === "/library" && <LibrarySortButton />}
              </Group>
            </AppShell.Header>

            <div className="flex flex-col h-screen">
              <div className="flex h-100">
                <AppShell.Navbar
                  p="md"
                  visibleFrom="sm"
                  className="bg-toolbar!"
                >
                  <Stack gap="md" pt="md">
                    {navLinks.map((link) => (
                      <Tab
                        key={link.href}
                        href={link.href}
                        label={link.label}
                        icon={link.icon}
                        selectedIcon={link.selectedIcon}
                        vertical={false}
                      />
                    ))}
                  </Stack>
                </AppShell.Navbar>
                <AppShell.Main
                  ref={mainRef}
                  className="w-full dark:bg-black! relative"
                >
                  <TabCache>{children}</TabCache>
                </AppShell.Main>
                <Notifications position="top-right" />
                <MiniPlayer />
                <ExpandedPlayer />
              </div>
            </div>
            <AppShell.Footer hiddenFrom="sm" withBorder className="bg-toolbar!">
              <Group
                justify="space-around"
                h="100%"
                gap={0}
                p="xs"
                className="content-center"
              >
                {navLinks.map((link) => (
                  <Tab
                    key={link.href}
                    href={link.href}
                    label={link.label}
                    icon={link.icon}
                    selectedIcon={link.selectedIcon}
                    vertical={true}
                  />
                ))}
              </Group>
            </AppShell.Footer>
          </AppShell>
        </ModalsProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
}
