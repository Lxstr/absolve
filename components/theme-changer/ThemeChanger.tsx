import { Center, SegmentedControl, useMantineColorScheme } from "@mantine/core";
import { useMounted } from "@mantine/hooks";
import { Icon } from "@iconify/react";
import classes from "./ThemeChanger.module.css";

export default function ThemeChanger({
  showText = false,
}: {
  showText?: boolean;
}) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const mounted = useMounted();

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
        size="sm"
        w={150}
        data={data}
        // className={className}
        classNames={{
          label: classes.label,
          innerLabel: classes.innerLabel,
        }}
      />
    );
  }

  return (
    <SegmentedControl
      value={colorScheme}
      onChange={(value) => setColorScheme(value as "light" | "dark" | "auto")}
      data={data}
      size="sm"
      w={150}
      // className={className}
      classNames={{
        label: classes.label,
        innerLabel: classes.innerLabel,
      }}
    />
  );
}
