// https://vike.dev/Layout

import "@mantine/core/styles.css";
import "./tailwind.css";
import type { MantineColorsTuple } from "@mantine/core";
import {
  AppShell,
  createTheme,
  ColorSchemeScript,
  MantineProvider,
  Group,
  Stack,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Tab } from "../components/Tab";
import { LoginModal } from "../components/LoginModal";
import { usePageContext } from "vike-react/usePageContext";

// Query keys for Layout-specific queries
const queryKeys = {
  book: (bookId: string) => ["audiobookshelf", "book", bookId] as const,
};

const theme = createTheme({
  colors: {
    primary: [
      "#fffae1",
      "#fff4cb",
      "#ffe79a",
      "#ffda64",
      "#ffcf38",
      "#ffc81c",
      "#ffc409",
      "#e3ad00",
      "#ca9900",
      "#af8400",
    ],
  },
  // fontFamily: "Lato, sans-serif",
  black: "#444444",
  primaryShade: { light: 6, dark: 7 },
  fontFamily:
    '"Source Sans Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontFamilyMonospace: "Monaco, Courier, monospace",
  defaultRadius: "4px",
  components: {
    Anchor: {
      classNames: {
        // root: "text-brand",
      },
    },
    ActionIcon: {
      defaultProps: {
        color: "var(--mantine-color-anchor)",
      },
      classNames: {
        // root: "!text-white",
      },
    },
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
        event.query.queryKey[0] === "audiobookshelf" &&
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
        order={2}
        className="overflow-hidden text-ellipsis whitespace-nowrap max-w-full line-clamp-1"
      >
        {currentPageName}
      </Title>
      {/* <Image h={50} fit="contain" src={logoUrl} />{" "} */}
    </a>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [opened, { toggle }] = useDisclosure();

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
        <LoginModal />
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
          <AppShell.Header>
            <Group h="100%" px="md">
              <HeaderTitle />
            </Group>
          </AppShell.Header>

          <div className="flex flex-col h-full">
            <div className="flex h-100">
              <AppShell.Navbar p="md" visibleFrom="sm" className="">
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
              <AppShell.Main>{children}</AppShell.Main>
            </div>
          </div>
          <AppShell.Footer hiddenFrom="sm" p={0} withBorder>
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
      </MantineProvider>
    </QueryClientProvider>
  );
}
