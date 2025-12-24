import { usePageContext } from "vike-react/usePageContext";
import { Title } from "@mantine/core";
import { useUI } from "../utils/ui";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/library", label: "Library" },
  { href: "/authors", label: "Authors" },
  { href: "/settings", label: "Settings" },
];

export function HeaderTitle() {
  const { urlPathname } = usePageContext();
  const pageTitle = useUI((state) => state.pageTitle);
  const isBookPage = urlPathname.startsWith("/book/");
  const isSeriesPage = urlPathname.startsWith("/series/");

  const itemTitle = pageTitle;

  if (urlPathname === "/") return <Title order={3}>Home</Title>;

  // Check for book/series pages first (before nav links)
  if (isBookPage || isSeriesPage) {
    const pathSegment = urlPathname.split("/").filter(Boolean)[0];
    const fallback = pathSegment
      ? pathSegment.charAt(0).toUpperCase() + pathSegment.slice(1)
      : urlPathname;
    return (
      <Title
        order={3}
        className="overflow-hidden text-ellipsis whitespace-nowrap max-w-full line-clamp-1"
      >
        {itemTitle || fallback}
      </Title>
    );
  }

  const matchingLink = navLinks.find(
    (link) => link.href !== "/" && urlPathname.startsWith(link.href),
  );
  if (matchingLink) return <Title order={3}>{matchingLink.label}</Title>;

  const pathSegment = urlPathname.split("/").filter(Boolean)[0];
  const fallback = pathSegment
    ? pathSegment.charAt(0).toUpperCase() + pathSegment.slice(1)
    : "Audiobooks";

  return <Title order={3}>{fallback}</Title>;
}
