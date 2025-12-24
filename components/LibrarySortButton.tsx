import { ActionIcon, Menu } from "@mantine/core";
import { Icon } from "@iconify/react";
import { useLibrarySort, type SortField } from "../utils/librarySort";

export function LibrarySortButton() {
  const { sortField, sortDesc, setSortField, toggleSortDirection } =
    useLibrarySort();

  const sortOptions = [
    { value: "addedAt" as const, label: "Date Added" },
    { value: "fileModified" as const, label: "File Modified" },
    { value: "title" as const, label: "Title" },
    { value: "author" as const, label: "Author" },
    { value: "publishedYear" as const, label: "Year Published" },
  ];

  const handleSortFieldClick = (field: SortField) => {
    if (sortField === field) {
      // If already selected, toggle direction
      toggleSortDirection();
    } else {
      // Otherwise, select the new field
      setSortField(field);
    }
  };

  return (
    <Menu position="bottom-end" withinPortal closeOnItemClick={false}>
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
                <Icon
                  icon={
                    sortDesc === 0
                      ? "heroicons:arrow-up"
                      : "heroicons:arrow-down"
                  }
                  width={16}
                  height={16}
                />
              ) : null
            }
            onClick={() => handleSortFieldClick(option.value)}
          >
            {option.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

