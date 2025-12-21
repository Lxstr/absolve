import { Text, UnstyledButton } from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePageContext } from "vike-react/usePageContext";
import { navigate } from "vike/client/router";
import { usePlayerPreferences } from "../utils/preferences";

export function Tab({
  href,
  label,
  icon,
  selectedIcon,
  vertical = true,
}: {
  href: string;
  label: string;
  icon: string;
  selectedIcon: string;
  vertical?: boolean;
}) {
  const { showTabBarText } = usePlayerPreferences();
  const pageContext = usePageContext();
  const { urlPathname } = pageContext;
  const isActive =
    href === "/" ? urlPathname === href : urlPathname.startsWith(href);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(href);
  };

  return (
    <UnstyledButton
      onClick={handleClick}
      // color={
      //   isActive
      //     ? "var(--mantine-color-primary)"
      //     : "var(--mantine-color-dimmed)"
      // }
      style={{
        display: "flex",
        flexDirection: vertical ? "column" : "row",
        alignItems: "center",
        justifyContent: vertical ? "center" : "start",
        textDecoration: "none",
        color: isActive
          ? "var(--mantine-color-primary)"
          : "var(--mantine-color-dimmed)",
        flex: 1,
        // padding: "8px 4px",
        borderRadius: "8px",
        transition: "all 0.2s ease",
        minWidth: 0,
        gap: vertical ? "4px" : "8px",
        border: "none",
        background: "transparent",
        cursor: "pointer",
      }}
    >
      <Icon
        icon={isActive ? selectedIcon : icon}
        width={20}
        height={20}
        mode="svg"
        // style={{
        //   color: isActive
        //     ? "var(--mantine-color-primary)"
        //     : "var(--mantine-color-dimmed)",
        // }}
      />
      {/* Only show text if showTabBarText is true, or if it's not a vertical tab (desktop navbar) */}
      {(showTabBarText || !vertical) && (
        <Text size="sm" fw={isActive ? 600 : 400} ta="center" lineClamp={1}>
          {label}
        </Text>
      )}
    </UnstyledButton>
  );
}
