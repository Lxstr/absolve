import { ActionIcon, Menu, Select, Stack, Button, Group } from "@mantine/core";
import { Icon } from "@iconify/react";
import { useLibraryFilter } from "../utils/libraryFilter";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../utils/session";
import { useState } from "react";

const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

interface Author {
  id: string;
  name: string;
}

interface Series {
  id: string;
  name: string;
}

interface Collection {
  id: string;
  name: string;
}

async function fetchAuthors(token: string): Promise<Author[]> {
  const { authenticatedHttp } = await import("../utils/http");
  const response = await authenticatedHttp.get<{ authors?: Author[] }>(
    `/api/libraries/${LIBRARY_ID}/authors`,
    token,
  );
  return response.data.authors || [];
}

async function fetchSeries(token: string): Promise<Series[]> {
  const { authenticatedHttp } = await import("../utils/http");
  const response = await authenticatedHttp.get<{ results?: Series[] }>(
    `/api/libraries/${LIBRARY_ID}/series?minified=1&limit=10000`,
    token,
  );
  return response.data.results || [];
}

async function fetchCollections(token: string): Promise<Collection[]> {
  const { authenticatedHttp } = await import("../utils/http");
  const response = await authenticatedHttp.get<{ results?: Collection[] }>(
    `/api/libraries/${LIBRARY_ID}/collections?minified=1&limit=1000`,
    token,
  );
  return response.data.results || [];
}

export function LibraryFilterSelect() {
  const { token } = useSession();
  const {
    authorId,
    seriesId,
    collectionId,
    setAuthorId,
    setSeriesId,
    setCollectionId,
    clearFilters,
  } = useLibraryFilter();

  const [opened, setOpened] = useState(false);

  // Fetch filter options
  const { data: authors = [] } = useQuery({
    queryKey: ["library", "authors", LIBRARY_ID],
    queryFn: () => fetchAuthors(token!),
    enabled: !!token && opened,
  });

  const { data: series = [] } = useQuery({
    queryKey: ["library", "series", LIBRARY_ID],
    queryFn: () => fetchSeries(token!),
    enabled: !!token && opened,
  });

  const { data: collections = [] } = useQuery({
    queryKey: ["library", "collections", LIBRARY_ID],
    queryFn: () => fetchCollections(token!),
    enabled: !!token && opened,
  });

  const hasActiveFilters =
    authorId !== null || seriesId !== null || collectionId !== null;

  const authorOptions = authors.map((author) => ({
    value: author.id,
    label: author.name,
  }));

  const seriesOptions = series.map((s) => ({
    value: s.id,
    label: s.name,
  }));

  const collectionOptions = collections.map((col) => ({
    value: col.id,
    label: col.name,
  }));

  return (
    <Menu
      position="bottom-end"
      withinPortal
      opened={opened}
      onChange={setOpened}
      closeOnItemClick={false}
    >
      <Menu.Target>
        <ActionIcon
          variant="transparent"
          color="gray"
          size="lg"
          aria-label="Filter options"
        >
          <Icon
            icon={
              hasActiveFilters ? "heroicons:funnel-solid" : "heroicons:funnel"
            }
            width={20}
            height={20}
          />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="bg-toolbar" w={300} p="md">
        <Stack gap="md">
          <Select
            label="Author"
            placeholder="Search authors..."
            searchable
            clearable
            data={authorOptions}
            value={authorId}
            onChange={(value) => setAuthorId(value)}
            className="bg-toolbar"
          />

          <Select
            label="Series"
            placeholder="Search series..."
            searchable
            clearable
            data={seriesOptions}
            value={seriesId}
            onChange={(value) => setSeriesId(value)}
            className="bg-toolbar"
          />

          <Select
            label="Collection"
            placeholder="Search collections..."
            searchable
            clearable
            data={collectionOptions}
            value={collectionId}
            onChange={(value) => setCollectionId(value)}
            className="bg-toolbar"
          />

          {hasActiveFilters && (
            <Group justify="flex-end" mt="xs">
              <Button
                variant="subtle"
                size="xs"
                onClick={() => {
                  clearFilters();
                }}
              >
                Clear all
              </Button>
            </Group>
          )}
        </Stack>
      </Menu.Dropdown>
    </Menu>
  );
}
