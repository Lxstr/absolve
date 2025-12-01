// https://vike.dev/Layout

import "@mantine/core/styles.css";
import logoUrl from "../assets/logo.svg";
import type { MantineThemeOverride } from "@mantine/core";
import { AppShell, Burger, createTheme, Group, Image, MantineProvider } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link } from "../components/Link";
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
  
  return (
    <QueryClientProvider client={queryClient}>
      <MantineProvider theme={theme}>
        <AppShell
          header={{ height: 60 }}
          navbar={{ width: 300, breakpoint: "sm", collapsed: { mobile: !opened } }}
          padding="md"
        >
          <AppShell.Header>
            <Group h="100%" px="md">
              <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
              <a href="/">
                {" "}
                <Image h={50} fit="contain" src={logoUrl} />{" "}
              </a>
            </Group>
          </AppShell.Header>
          <AppShell.Navbar p="md">
            <Link href="/" label="Welcome" />
            <Link href="/todo" label="Todo" />
            <Link href="/star-wars" label="Data Fetching" />
          </AppShell.Navbar>
          <AppShell.Main> {children} </AppShell.Main>
        </AppShell>
      </MantineProvider>
    </QueryClientProvider>
  );
}
