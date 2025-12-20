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
  Stack,
  Title,
  useMantineColorScheme,
} from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { useDisclosure } from "@mantine/hooks";
import { Notifications } from "@mantine/notifications";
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
import { Player } from "../components/Player";
import { PlayerManager } from "../components/PlayerManager";
import { BackButtonHandler } from "../components/BackButtonHandler";
import { usePageContext } from "vike-react/usePageContext";
import { usePlayerPreferences } from "../utils/preferences";
import { useUI } from "../utils/ui";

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
      retry: 1,
      // Handle 304 Not Modified responses gracefully
      retryOnMount: false, // Don't retry if we get 304
    },
  },
});

function HeaderTitle() {
  const pageContext = usePageContext();
  const { urlPathname, routeParams } = pageContext;
  const bookId = routeParams?.id;
  const isBookPage = urlPathname.startsWith("/book/");

  const navLinks = [
    { href: "/", label: "Home", icon: "lucide:home" },
    { href: "/library", label: "Library", icon: "lucide:library" },
    { href: "/series", label: "Series", icon: "lucide:layers" },
    { href: "/authors", label: "Authors", icon: "lucide:users" },
    { href: "/settings", label: "Settings", icon: "lucide:settings" },
  ];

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
    <a href="/">
      <Title
        order={3}
        className="overflow-hidden text-ellipsis whitespace-nowrap max-w-full line-clamp-1"
      >
        {currentPageName}
      </Title>
      {/* <Image h={50} fit="contain" src={logoUrl} />{" "} */}
    </a>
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
  const mainRef = useRef<HTMLElement | null>(null);
  const { isNavbarVisible, setIsNavbarVisible } = useUI();
  const lastScrollY = useRef(0);
  const headerScrollOffset = useRef(0);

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

  // Sync navbar visibility to root element class for CSS
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (isNavbarVisible) {
        document.documentElement.classList.add("is-nav-visible");
      } else {
        document.documentElement.classList.remove("is-nav-visible");
      }
    }
  }, [isNavbarVisible]);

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

          console.log("=== Scroll Event ===");
          console.log("currentScrollY:", currentScrollY);
          console.log("lastScrollY:", lastScrollY.current);
          console.log("scrollDelta:", scrollDelta);
          console.log("headerScrollOffset before:", headerScrollOffset.current);

          const headerElement = document.querySelector(
            ".mantine-AppShell-header",
          ) as HTMLElement;

          if (headerElement && scrollDelta !== 0) {
            const headerHeight = 60;
            const computedStyle = getComputedStyle(headerElement);
            const paddingTop = parseFloat(computedStyle.paddingTop) || 0;
            const maxOffset = headerHeight + paddingTop;

            console.log("headerHeight:", headerHeight);
            console.log("paddingTop:", paddingTop);
            console.log("maxOffset:", maxOffset);

            // Adjust scroll offset based on scroll direction
            // Scrolling down (positive delta) -> offset becomes more negative (hides)
            // Scrolling up (negative delta) -> offset becomes less negative (shows)
            console.log(
              "Offset before adjustment:",
              headerScrollOffset.current,
            );
            headerScrollOffset.current -= scrollDelta;
            console.log(
              "Offset after delta adjustment:",
              headerScrollOffset.current,
            );

            // Reset to 0 if at top (within 5px), otherwise clamp
            if (currentScrollY < 5) {
              console.log("At top, resetting to 0");
              headerScrollOffset.current = 0;
            } else {
              // Clamp between -maxOffset (fully hidden) and 0 (fully visible)
              const beforeClamp = headerScrollOffset.current;
              headerScrollOffset.current = Math.max(
                -maxOffset,
                Math.min(0, headerScrollOffset.current),
              );
              if (beforeClamp !== headerScrollOffset.current) {
                console.log(
                  "Clamped from",
                  beforeClamp,
                  "to",
                  headerScrollOffset.current,
                );
              }
            }

            console.log("Final offset:", headerScrollOffset.current);
            headerElement.style.setProperty(
              "--header-scroll-offset",
              `${headerScrollOffset.current}px`,
            );
          }

          lastScrollY.current = currentScrollY;
          console.log("Updated lastScrollY to:", lastScrollY.current);
          ticking = false;
        });
      };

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
  }, [setIsNavbarVisible]);

  const navLinks = [
    { href: "/", label: "Home", icon: "lucide:home" },
    { href: "/library", label: "Library", icon: "lucide:library" },
    { href: "/series", label: "Series", icon: "lucide:layers" },
    { href: "/authors", label: "Authors", icon: "lucide:users" },
    { href: "/settings", label: "Settings", icon: "lucide:settings" },
  ];

  return (
    <QueryClientProvider client={queryClient}>
      <ColorSchemeScript defaultColorScheme="auto" />
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <ModalsProvider>
          <StatusBarConfig />
          <ScrollRestorer scrollElementRef={mainRef} />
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
            footer={{ height: 60, offset: false }}
            padding="md"
          >
            <AppShell.Header
              className={`bg-toolbar ${
                isNavbarVisible ? "navbars-visible" : "navbars-hidden"
              }`}
            >
              <Group h="50px" px="md">
                <HeaderTitle />
              </Group>
            </AppShell.Header>

            <div className="flex flex-col h-screen">
              <div className="flex h-100">
                <AppShell.Navbar
                  p="md"
                  visibleFrom="sm"
                  className="bg-toolbar!"
                >
                  <Stack gap="xs">
                    {navLinks.map((link) => (
                      <Tab
                        key={link.href}
                        href={link.href}
                        label={link.label}
                        icon={link.icon}
                        vertical={false}
                      />
                    ))}
                  </Stack>
                </AppShell.Navbar>
                <AppShell.Main ref={mainRef} className="w-full dark:bg-black!">
                  {children}
                </AppShell.Main>
                <Notifications position="top-right" />
                <Player />
              </div>
            </div>
            <AppShell.Footer
              hiddenFrom="sm"
              p={0}
              withBorder
              className={`bg-toolbar! transition-transform duration-600 ease-out will-change-transform ${
                isNavbarVisible ? "translate-y-0" : "translate-y-full"
              }`}
            >
              <Group justify="space-around" h="100%" gap={0}>
                {navLinks.map((link) => (
                  <Tab
                    key={link.href}
                    href={link.href}
                    label={link.label}
                    icon={link.icon}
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
