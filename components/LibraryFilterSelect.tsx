import {
  ActionIcon,
  Modal,
  Select,
  Stack,
  Button,
  Group,
  Switch,
  Divider,
} from "@mantine/core";
import { Icon } from "@iconify/react";
import { useLibraryFilter } from "../utils/libraryFilter";
import { usePlayerPreferences } from "../utils/preferences";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../utils/session";
import { useState, useMemo } from "react";

import { useMediaQuery } from "@mantine/hooks";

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

interface Narrator {
  id: string;
  name: string;
  numBooks: number;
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

async function fetchNarrators(token: string): Promise<Narrator[]> {
  const { authenticatedHttp } = await import("../utils/http");
  const response = await authenticatedHttp.get<{ narrators?: Narrator[] }>(
    `/api/libraries/${LIBRARY_ID}/narrators`,
    token,
  );
  return response.data.narrators || [];
}

// Fetch library items to extract unique values for filters
async function fetchLibraryItemsForFilters(token: string): Promise<{
  publishers: string[];
  tags: string[];
  genres: string[];
  languages: string[];
}> {
  const { authenticatedHttp } = await import("../utils/http");
  const response = await authenticatedHttp.get<{
    results?: Array<{
      media?: {
        metadata?: {
          publisher?: string;
          genres?: string[];
          language?: string;
        };
        tags?: string[];
      };
    }>;
  }>(
    `/api/libraries/${LIBRARY_ID}/items?expanded=1&minified=1&limit=1000`,
    token,
  );

  const items = response.data.results || [];
  const publishersSet = new Set<string>();
  const tagsSet = new Set<string>();
  const genresSet = new Set<string>();
  const languagesSet = new Set<string>();

  items.forEach((item) => {
    const publisher = item.media?.metadata?.publisher;
    if (publisher && publisher.trim().length > 0) {
      publishersSet.add(publisher.trim());
    }

    const tags = item.media?.tags || [];
    tags
      .filter((t) => t && t.trim().length > 0)
      .forEach((t) => tagsSet.add(t.trim()));

    const genres = item.media?.metadata?.genres || [];
    genres
      .filter((g) => g && g.trim().length > 0)
      .forEach((g) => genresSet.add(g.trim()));

    const language = item.media?.metadata?.language;
    if (language && language.trim().length > 0) {
      languagesSet.add(language.trim());
    }
  });

  return {
    publishers: Array.from(publishersSet).sort(),
    tags: Array.from(tagsSet).sort(),
    genres: Array.from(genresSet).sort(),
    languages: Array.from(languagesSet).sort(),
  };
}

// Progress filter options
const progressOptions = [
  { value: "not-started", label: "Not Started" },
  { value: "in-progress", label: "In Progress" },
  { value: "finished", label: "Finished" },
];

export function LibraryFilterSelect() {
  const { token } = useSession();
  const {
    authorId,
    seriesId,
    collectionId,
    narrator,
    publisher,
    tag,
    genre,
    language,
    progress,
    setAuthorId,
    setSeriesId,
    setCollectionId,
    setNarrator,
    setPublisher,
    setTag,
    setGenre,
    setLanguage,
    setProgress,
    clearFilters,
  } = useLibraryFilter();
  const collapseSeries = usePlayerPreferences((s) => s.collapseSeries);
  const setCollapseSeries = usePlayerPreferences((s) => s.setCollapseSeries);
  const isMobile = useMediaQuery("(max-width: 768px)");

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

  const { data: narrators = [] } = useQuery({
    queryKey: ["library", "narrators", LIBRARY_ID],
    queryFn: () => fetchNarrators(token!),
    enabled: !!token && opened,
  });

  const { data: filterValues, isLoading: isLoadingFilterValues } = useQuery({
    queryKey: ["library", "filter-values", LIBRARY_ID],
    queryFn: () => fetchLibraryItemsForFilters(token!),
    enabled: !!token && opened,
  });

  const hasActiveFilters =
    authorId !== null ||
    seriesId !== null ||
    collectionId !== null ||
    narrator !== null ||
    publisher !== null ||
    tag !== null ||
    genre !== null ||
    language !== null ||
    progress !== null;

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

  const narratorOptions = narrators.map((narrator) => ({
    value: narrator.id,
    label: narrator.name,
  }));

  const publisherOptions = useMemo(
    () =>
      (filterValues?.publishers || []).map((p) => ({
        value: p,
        label: p,
      })),
    [filterValues?.publishers],
  );

  const tagOptions = useMemo(
    () =>
      (filterValues?.tags || []).map((t) => ({
        value: t,
        label: t,
      })),
    [filterValues?.tags],
  );

  const genreOptions = useMemo(
    () =>
      (filterValues?.genres || []).map((g) => ({
        value: g,
        label: g,
      })),
    [filterValues?.genres],
  );

  const languageOptions = useMemo(
    () =>
      (filterValues?.languages || []).map((l) => ({
        value: l,
        label: l,
      })),
    [filterValues?.languages],
  );

  return (
    <>
      <ActionIcon
        variant="transparent"
        color="gray"
        size="lg"
        aria-label="Filter options"
        onClick={() => setOpened(true)}
      >
        <Icon
          icon={
            hasActiveFilters ? "heroicons:funnel-solid" : "heroicons:funnel"
          }
          width={20}
          height={20}
        />
      </ActionIcon>

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="Filter options"
        size="sm"
        fullScreen={isMobile}
        centered
      >
        <Stack gap="md">
          <Select
            label="Author"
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
                setOpened(false);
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
                  setOpened(false);
                }
              }
            }}
          />

          <Select
            label="Series"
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
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setSeriesId(value);
                setOpened(false);
              }
            }}
          />

          <Select
            label="Collection"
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
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setCollectionId(value);
                setOpened(false);
              }
            }}
          />

          <Select
            label="Narrator"
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={narratorOptions}
            value={narrator}
            onChange={(value) => {
              if (value === null) {
                setNarrator(null);
              } else if (
                typeof value === "string" &&
                narratorOptions.some((opt) => opt.value === value)
              ) {
                setNarrator(value);
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (value === null) {
                return;
              }
              if (typeof value === "string") {
                const optionExists = narratorOptions.some(
                  (opt) => opt.value === value,
                );
                if (optionExists) {
                  setNarrator(value);
                  setOpened(false);
                }
              }
            }}
          />

          <Select
            label="Publisher"
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={publisherOptions}
            value={publisher}
            onChange={(value) => {
              if (value === null) {
                setPublisher(null);
              } else if (
                typeof value === "string" &&
                publisherOptions.some((opt) => opt.value === value)
              ) {
                setPublisher(value);
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setPublisher(value);
                setOpened(false);
              }
            }}
          />

          <Select
            label="Tag"
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={tagOptions}
            value={tag}
            onChange={(value) => {
              if (value === null) {
                setTag(null);
              } else if (
                typeof value === "string" &&
                tagOptions.some((opt) => opt.value === value)
              ) {
                setTag(value);
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setTag(value);
                setOpened(false);
              }
            }}
          />

          <Select
            label="Genre"
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={genreOptions}
            value={genre}
            onChange={(value) => {
              if (value === null) {
                setGenre(null);
              } else if (
                typeof value === "string" &&
                genreOptions.some((opt) => opt.value === value)
              ) {
                setGenre(value);
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setGenre(value);
                setOpened(false);
              }
            }}
          />

          <Select
            label="Language"
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
            data={languageOptions}
            value={language}
            onChange={(value) => {
              if (value === null) {
                setLanguage(null);
              } else if (
                typeof value === "string" &&
                languageOptions.some((opt) => opt.value === value)
              ) {
                setLanguage(value);
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setLanguage(value);
                setOpened(false);
              }
            }}
          />

          <Select
            label="Progress"
            clearable
            comboboxProps={{ withinPortal: true }}
            data={progressOptions}
            value={progress}
            onChange={(value) => {
              if (value === null) {
                setProgress(null);
              } else if (
                typeof value === "string" &&
                progressOptions.some((opt) => opt.value === value)
              ) {
                setProgress(value);
                setOpened(false);
              }
            }}
            onOptionSubmit={(value) => {
              if (typeof value === "string") {
                setProgress(value);
                setOpened(false);
              }
            }}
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
      </Modal>
    </>
  );
}
