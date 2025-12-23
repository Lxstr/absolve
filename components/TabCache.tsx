import { useEffect, useRef, useState, ReactNode, useMemo, memo } from "react";
import { usePageContext } from "vike-react/usePageContext";
import { navigate } from "vike/client/router";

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
  const [isPreloaded, setIsPreloaded] = useState(false);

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

  // Preload all tab components in the background using idle time
  // This ensures they're cached and ready for instant switching
  useEffect(() => {
    if (!isPreloaded && isTabRoute && currentRoute) {
      // Mark as preloading to prevent loops
      setIsPreloaded(true);

      // Initialize all routes in cache set immediately (they'll be populated as we visit them)
      setCachedRoutes(new Set(TAB_ROUTES));

      // Preload all other tab routes in the background when browser is idle
      // We'll visit each route briefly to cache it, keeping them hidden
      const originalRoute = currentRoute;
      const routesToPreload = TAB_ROUTES.filter(
        (route) => route !== originalRoute,
      );

      // Use requestIdleCallback if available, otherwise use setTimeout
      const schedulePreload = (callback: () => void) => {
        if (typeof window !== "undefined" && "requestIdleCallback" in window) {
          window.requestIdleCallback(callback, { timeout: 2000 });
        } else {
          setTimeout(callback, 500);
        }
      };

      let preloadIndex = 0;
      const preloadNext = () => {
        if (preloadIndex < routesToPreload.length) {
          const route = routesToPreload[preloadIndex];
          // Navigate to preload the route
          // Since we hide inactive tabs with CSS, this navigation won't be visible
          navigate(route)
            .then(() => {
              // Wait briefly for the component to mount and cache, then continue
              setTimeout(() => {
                preloadIndex++;
                if (preloadIndex < routesToPreload.length) {
                  schedulePreload(preloadNext);
                } else {
                  // Return to original route after preloading all
                  navigate(originalRoute);
                }
              }, 100);
            })
            .catch(() => {
              // If navigation fails, continue to next route
              preloadIndex++;
              if (preloadIndex < routesToPreload.length) {
                schedulePreload(preloadNext);
              }
            });
        }
      };

      // Start preloading when browser is idle (after initial render)
      schedulePreload(preloadNext);
    }
  }, [isTabRoute, isPreloaded, currentRoute]);

  // Cache children when they change for the current route (replace placeholders with actual content)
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
