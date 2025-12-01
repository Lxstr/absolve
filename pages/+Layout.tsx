// https://vike.dev/Layout

import "@mantine/core/styles.css";
import "./tailwind.css";
import logoUrl from "../assets/logo.svg";
import type { MantineThemeOverride } from "@mantine/core";
import {
  AppShell,
  Burger,
  createTheme,
  Group,
  Image,
  MantineProvider,
  Stack,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link } from "../components/Link";
import { BottomTab } from "../components/BottomTab";
import { useState } from "react";

const theme: MantineThemeOverride = createTheme({
  /** Put your mantine theme override here */
  primaryColor: "violet",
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
      <MantineProvider theme={theme}>
        <AppShell
          header={{ height: 60 }}
          navbar={{
            width: 300,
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
          <AppShell.Navbar p="md" visibleFrom="sm">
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
          <AppShell.Main> {children} </AppShell.Main>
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
        </AppShell>
      </MantineProvider>
    </QueryClientProvider>
  );
}
