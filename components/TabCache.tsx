import {
  useEffect,
  useRef,
  useState,
  useMemo,
  memo,
  type ReactNode,
} from "react";
import { usePageContext } from "vike-react/usePageContext";

// Tab routes that should be cached
const TAB_ROUTES = ["/", "/library", "/settings"];

interface TabCacheProps {
  children: ReactNode;
}

// Component that renders children but can be kept alive when hidden
const CachedView = memo(
  ({
    children,
    isActive,
    cacheId,
  }: {
    children: ReactNode;
    isActive: boolean;
    cacheId: string;
  }) => {
    const containerRef = useRef<HTMLDivElement>(null);

    // Use a stable container that doesn't unmount
    return (
      <div
        ref={containerRef}
        data-cache-id={cacheId}
        style={{
          // Hide inactive routes from layout while keeping them mounted
          display: isActive ? "block" : "none",
          height: "100%",
          overflowY: "auto",
        }}
        aria-hidden={!isActive}
      >
        {children}
      </div>
    );
  },
);

CachedView.displayName = "CachedView";

export function TabCache({ children }: TabCacheProps) {
  const { urlPathname } = usePageContext();
  const childrenCacheRef = useRef<Map<string, ReactNode>>(new Map());
  const [cachedRoutes, setCachedRoutes] = useState<Set<string>>(new Set());
  const previousRouteRef = useRef<string | null>(null);

  // Check if current route is a tab route
  const isTabRoute = useMemo(() => {
    return TAB_ROUTES.some((route) =>
      route === "/" ? urlPathname === "/" : urlPathname.startsWith(route),
    );
  }, [urlPathname]);

  // Get the base route for the current pathname
  const getBaseRoute = (pathname: string): string => {
    return (
      TAB_ROUTES.find((route) =>
        route === "/" ? pathname === "/" : pathname.startsWith(route),
      ) || pathname
    );
  };

  const currentRoute = getBaseRoute(urlPathname);

  // Populate cache synchronously on first visit to ensure it's available for rendering
  if (isTabRoute && currentRoute && children) {
    const previousRoute = previousRouteRef.current;

    // Update cache if route changed (navigated to different tab)
    if (previousRoute !== currentRoute) {
      childrenCacheRef.current.set(currentRoute, children);
      previousRouteRef.current = currentRoute;
    } else if (!childrenCacheRef.current.has(currentRoute)) {
      // First time visiting this route, populate cache synchronously
      childrenCacheRef.current.set(currentRoute, children);
    }
  }

  // Update cached routes set in effect to trigger re-render
  useEffect(() => {
    if (isTabRoute && currentRoute) {
      setCachedRoutes((prev) => {
        const next = new Set(prev);
        next.add(currentRoute);
        return next;
      });
    }
  }, [currentRoute, isTabRoute]);

  // Render all preloaded/cached routes
  const routesToRender = Array.from(cachedRoutes);
  if (isTabRoute && currentRoute && !cachedRoutes.has(currentRoute)) {
    routesToRender.push(currentRoute);
  }

  return (
    <>
      {/* Render cached tab routes (hidden when on non-tab route) */}
      {routesToRender.map((route) => {
        const isActive = isTabRoute && route === currentRoute;
        // Use cached content to prevent remounting
        // For active route on first visit, fall back to current children
        const cachedContent = childrenCacheRef.current.get(route);
        const content = cachedContent || (isActive ? children : null);

        // Don't render if no content available
        if (content === null) return null;

        return (
          <CachedView key={route} isActive={isActive} cacheId={route}>
            {content}
          </CachedView>
        );
      })}
      {/* Render current children for non-tab routes */}
      {!isTabRoute && children}
    </>
  );
}
