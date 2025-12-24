import { UnstyledButton, Group, Box, Text } from "@mantine/core";
import { Icon } from "@iconify/react";
import { ReactNode } from "react";

interface SettingsListItemProps {
  label: string;
  description?: string;
  value?: string | ReactNode;
  onClick?: () => void;
  rightSection?: ReactNode;
  leftSection?: ReactNode;
}

export function SettingsListItem({
  label,
  description,
  value,
  onClick,
  rightSection,
  leftSection,
}: SettingsListItemProps) {
  const content = (
    <Group justify="space-between" className="mantine-Switch-body">
      <Box>
        <Group gap="xs">
          {leftSection && <>{leftSection}</>}
          <Text size="md" fw={500} className="mantine-Switch-label">
            {label}
          </Text>
        </Group>

        {description && (
          <Text size="sm" c="dimmed" className="mantine-Switch-description">
            {description}
          </Text>
        )}
      </Box>
      <Group gap="xs">
        {value && (
          <Text size="md" c="dimmed">
            {value}
          </Text>
        )}
        {rightSection !== undefined ? (
          rightSection
        ) : onClick ? (
          <Icon icon="lucide:chevron-right" width={16} color="gray" />
        ) : null}
      </Group>
    </Group>
  );

  if (onClick) {
    return (
      <UnstyledButton onClick={onClick} style={{ width: "100%" }}>
        {content}
      </UnstyledButton>
    );
  }

  return <div style={{ width: "100%" }}>{content}</div>;
}
