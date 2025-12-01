import { Text, UnstyledButton } from "@mantine/core";
import { Icon } from "@iconify/react";
import { usePageContext } from "vike-react/usePageContext";
import { navigate } from "vike/client/router";

export function BottomTab({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: string;
}) {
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
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textDecoration: "none",
        color: isActive
          ? "var(--mantine-color-primary)"
          : "var(--mantine-color-dimmed)",
        flex: 1,
        padding: "8px 4px",
        borderRadius: "8px",
        transition: "all 0.2s ease",
        minWidth: 0,
        gap: "4px",
        border: "none",
        background: "transparent",
        cursor: "pointer",
      }}
    >
      <Icon
        icon={icon}
        width={20}
        height={20}
        mode="svg"
        // style={{
        //   color: isActive
        //     ? "var(--mantine-color-primary)"
        //     : "var(--mantine-color-dimmed)",
        // }}
      />
      <Text size="xs" fw={isActive ? 600 : 400} ta="center" lineClamp={1}>
        {label}
      </Text>
    </UnstyledButton>
  );
}
