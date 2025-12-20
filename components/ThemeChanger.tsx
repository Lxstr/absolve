import {
  ActionIcon,
  Center,
  SegmentedControl,
  useMantineColorScheme,
} from "@mantine/core";
import { useMounted } from "@mantine/hooks";
import { Icon } from "@iconify/react";
export default function ThemeChanger({
  showText = false,
  className,
  variant = "segmented",
}: {
  showText?: boolean;
  className?: string;
  variant?: "segmented" | "icon";
}) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const mounted = useMounted();

  const toggleColorScheme = () => {
    const nextColorScheme = {
      light: "dark",
      dark: "auto",
      auto: "light",
    }[colorScheme] as "light" | "dark" | "auto";

    setColorScheme(nextColorScheme);
  };

  if (variant === "icon") {
    return mounted ? (
      <ActionIcon
        variant="transparent"
        aria-label="Theme changer"
        onClick={toggleColorScheme}
        className={className}
      >
        {colorScheme === "dark" ? (
          <Icon icon="ion:moon-sharp" height={26} />
        ) : colorScheme === "light" ? (
          <Icon icon="ph:sun-fill" height={26} />
        ) : (
          <Icon icon="gg:dark-mode" height={26} />
        )}
      </ActionIcon>
    ) : (
      <ActionIcon
        variant="transparent"
        aria-label="Theme changer"
        className={className}
      >
        <Icon icon="gg:dark-mode" height={26} />
      </ActionIcon>
    );
  }

  const data = [
    {
      value: "light",
      label: showText ? (
        <Center style={{ gap: 8 }}>
          <Icon icon="ph:sun-fill" height={16} />
          <span>Light</span>
        </Center>
      ) : (
        <Icon icon="ph:sun-fill" height={16} />
      ),
    },
    {
      value: "dark",
      label: showText ? (
        <Center style={{ gap: 8 }}>
          <Icon icon="ion:moon-sharp" height={16} />
          <span>Dark</span>
        </Center>
      ) : (
        <Icon icon="ion:moon-sharp" height={16} />
      ),
    },
    {
      value: "auto",
      label: showText ? (
        <Center style={{ gap: 8 }}>
          <Icon icon="gg:dark-mode" height={16} />
          <span>Auto</span>
        </Center>
      ) : (
        <Icon icon="gg:dark-mode" height={16} />
      ),
    },
  ];

  if (!mounted) {
    return (
      <SegmentedControl
        value="auto"
        disabled
        data={data}
        className={className}
      />
    );
  }

  return (
    <SegmentedControl
      value={colorScheme}
      onChange={(value) => setColorScheme(value as "light" | "dark" | "auto")}
      data={data}
      size="md"
      className={className}
    />
  );
}
