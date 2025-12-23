import { useEffect, useRef, useState, ReactNode, useMemo, memo } from "react";
import { usePageContext } from "vike-react/usePageContext";

// Tab routes that should be cached
const TAB_ROUTES = ["/", "/settings"];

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
          position: isActive ? "relative" : "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          display: isActive ? "block" : "none",
          visibility: isActive ? "visible" : "hidden",
          pointerEvents: isActive ? "auto" : "none",
          contain: "layout style paint",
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

  // Cache children when they change for the current route
  useEffect(() => {
    if (isTabRoute && currentRoute && children) {
      // Always update cache with latest children for current route
      // This replaces any placeholder with actual Vike-rendered content
      childrenCacheRef.current.set(currentRoute, children);

      // Ensure current route is in cached routes
      setCachedRoutes((prev) => {
        const next = new Set(prev);
        next.add(currentRoute);
        return next;
      });
    }
  }, [currentRoute, isTabRoute, children]);

  // For non-tab routes, just render children normally
  if (!isTabRoute) {
    return <>{children}</>;
  }

  // Render all preloaded/cached routes
  const routesToRender = Array.from(cachedRoutes);
  if (currentRoute && !cachedRoutes.has(currentRoute)) {
    routesToRender.push(currentRoute);
  }

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {routesToRender.map((route) => {
        const isActive = route === currentRoute;
        // For active route, always use current children (latest from Vike)
        // For inactive routes, use cached children (preloaded or previously visited)
        const cachedContent = childrenCacheRef.current.get(route);
        const content = isActive ? children : cachedContent || null;

        // Don't render if no content available
        if (content === null) return null;

        return (
          <CachedView key={route} isActive={isActive} cacheId={route}>
            {content}
          </CachedView>
        );
      })}
    </div>
  );
}
