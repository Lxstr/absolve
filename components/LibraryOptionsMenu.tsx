import { ActionIcon, Menu, Switch } from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePlayerPreferences } from "../utils/preferences";

export function LibraryOptionsMenu() {
  const collapseSeries = usePlayerPreferences((s) => s.collapseSeries);
  const setCollapseSeries = usePlayerPreferences((s) => s.setCollapseSeries);
  const showUnfinished = usePlayerPreferences((s) => s.showUnfinished);
  const setShowUnfinished = usePlayerPreferences((s) => s.setShowUnfinished);

  return (
    <Menu position="bottom-end" withinPortal closeOnItemClick={false}>
      <Menu.Target>
        <ActionIcon
          variant="transparent"
          color="gray"
          size="lg"
          aria-label="Library options"
        >
          <Icon icon="heroicons:ellipsis-vertical" width={20} height={20} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="bg-toolbar">
        <Menu.Label>Library Options</Menu.Label>
        <Menu.Item
          leftSection={
            <Switch
              checked={collapseSeries}
              onChange={(e) => setCollapseSeries(e.currentTarget.checked)}
              onClick={(e) => e.stopPropagation()}
              size="sm"
            />
          }
          onClick={(e) => {
            e.preventDefault();
            setCollapseSeries(!collapseSeries);
          }}
        >
          Collapse series
        </Menu.Item>
        <Menu.Item
          leftSection={
            <Switch
              checked={showUnfinished}
              onChange={(e) => setShowUnfinished(e.currentTarget.checked)}
              onClick={(e) => e.stopPropagation()}
              size="sm"
            />
          }
          onClick={(e) => {
            e.preventDefault();
            setShowUnfinished(!showUnfinished);
          }}
        >
          Show unfinished
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

