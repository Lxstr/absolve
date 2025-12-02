// https://vike.dev/Layout

import "@mantine/core/styles.css";
import "./tailwind.css";
import logoUrl from "../assets/logo.svg";
import type { MantineColorsTuple, MantineThemeOverride } from "@mantine/core";
import {
  AppShell,
  Burger,
  ColorSchemeScript,
  createTheme,
  Group,
  Image,
  MantineProvider,
  Stack,
  virtualColor,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link } from "../components/Link";
import { BottomTab } from "../components/BottomTab";
import { useState } from "react";

const myColor: MantineColorsTuple = [
  "#edf8fd",
  "#dceef5",
  "#b3dced",
  "#87c9e5",
  "#67b9de",
  "#54b0da",
  "#49abda",
  "#3b95c1",
  "#2e85ad",
  "#0c4359",
];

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
  // '"Source Sans Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontFamilyMonospace: "Monaco, Courier, monospace",
  // headings: {
  //   fontFamily: "Shippori Mincho",
  // },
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

// Create a QueryClient instance
function createQueryClient() {
  return new QueryClient({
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
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [opened, { toggle }] = useDisclosure();
  // Create QueryClient once per component instance
  const [queryClient] = useState(() => createQueryClient());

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
        <AppShell
          header={{ height: 60, offset: false }}
          navbar={{
            width: "fit-content",
            breakpoint: "sm",
            collapsed: { mobile: !opened },
          }}
          footer={{ height: 60, offset: false }}
          padding="md"
        >
          <AppShell.Header>
            <Group h="100%" px="md">
              <Burger
                opened={opened}
                onClick={toggle}
                visibleFrom="sm"
                size="sm"
              />
              <a href="/">
                {" "}
                <Image h={50} fit="contain" src={logoUrl} />{" "}
              </a>
            </Group>
          </AppShell.Header>

          <div className="flex flex-col h-full">
            <div className="flex h-100">
              <AppShell.Navbar p="md" visibleFrom="sm" className="">
                <Stack gap="xs">
                  {navLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      label={link.label}
                      icon={link.icon}
                    />
                  ))}
                </Stack>
              </AppShell.Navbar>
              <AppShell.Main>{children}</AppShell.Main>
            </div>
            <AppShell.Footer hiddenFrom="sm" p={0} withBorder>
              <Group justify="space-around" h="100%" gap={0}>
                {navLinks.map((link) => (
                  <BottomTab
                    key={link.href}
                    href={link.href}
                    label={link.label}
                    icon={link.icon}
                  />
                ))}
              </Group>
            </AppShell.Footer>
          </div>
        </AppShell>
      </MantineProvider>
    </QueryClientProvider>
  );
}
