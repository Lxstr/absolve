import { NavLink } from "@mantine/core";
import { Icon } from "@iconify-icon/react";
import { usePageContext } from "vike-react/usePageContext";

export function Link({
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
  return (
    <NavLink
      href={href}
      label={label}
      color="primary"
      variant="subtle"
      active={isActive}
      leftSection={<Icon icon={icon} width={20} height={20} mode="svg" />}
    />
  );
}
