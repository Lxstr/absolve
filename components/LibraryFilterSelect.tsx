import {
  ActionIcon,
  Popover,
  Select,
  Stack,
  Button,
  Group,
  Switch,
  Divider,
} from "@mantine/core";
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
    collapseSeries,
    setAuthorId,
    setSeriesId,
    setCollectionId,
    setCollapseSeries,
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
    <Popover
      position="bottom-end"
      withinPortal
      opened={opened}
      onChange={setOpened}
      closeOnClickOutside={true}
      closeOnEscape={true}
    >
      <Popover.Target>
        <ActionIcon
          variant="transparent"
          color="gray"
          size="lg"
          aria-label="Filter options"
          onClick={() => setOpened((o) => !o)}
        >
          <Icon
            icon={
              hasActiveFilters ? "heroicons:funnel-solid" : "heroicons:funnel"
            }
            width={20}
            height={20}
          />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown
        className="bg-toolbar"
        w={300}
        p="md"
        onClick={(e) => {
          // Prevent clicks inside the dropdown from closing the popover
          e.stopPropagation();
        }}
      >
        <Stack gap="md">
          <Select
            label="Author"
            placeholder="Search authors..."
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={authorOptions}
            value={authorId}
            onChange={(value) => {
              if (value === null) {
                setAuthorId(null);
              } else if (
                typeof value === "string" &&
                authorOptions.some((opt) => opt.value === value)
              ) {
                setAuthorId(value);
              }
            }}
            onOptionSubmit={(value) => {
              if (value === null) {
                return;
              }
              if (typeof value === "string") {
                const optionExists = authorOptions.some(
                  (opt) => opt.value === value,
                );
                if (optionExists) {
                  setAuthorId(value);
                }
              }
            }}
            className="bg-toolbar"
          />

          <Select
            label="Series"
            placeholder="Search series..."
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={seriesOptions}
            value={seriesId}
            onChange={(value) => {
              if (value === null) {
                setSeriesId(null);
              } else if (
                typeof value === "string" &&
                seriesOptions.some((opt) => opt.value === value)
              ) {
                setSeriesId(value);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setSeriesId(value);
              }
            }}
            className="bg-toolbar"
          />

          <Select
            label="Collection"
            placeholder="Search collections..."
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={collectionOptions}
            value={collectionId}
            onChange={(value) => {
              if (value === null) {
                setCollectionId(null);
              } else if (
                typeof value === "string" &&
                collectionOptions.some((opt) => opt.value === value)
              ) {
                setCollectionId(value);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setCollectionId(value);
              }
            }}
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
          <Divider my="0" />
          <Switch
            withThumbIndicator={false}
            label="Collapse series"
            checked={collapseSeries}
            onChange={(e) => setCollapseSeries(e.currentTarget.checked)}
            labelPosition="left"
            size="md"
            styles={{ body: { justifyContent: "space-between" } }}
          />
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
