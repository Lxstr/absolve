import { Icon } from "@iconify/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePullToRefreshStore } from "../utils/pullToRefresh";

interface PullToRefreshProps {
  scrollElementRef?: React.RefObject<HTMLElement | null>;
  disabled?: boolean;
  pullThreshold?: number;
  maxPull?: number;
  resistance?: number;
}

export function PullToRefresh({
  scrollElementRef,
  disabled = false,
  pullThreshold = 50,
  maxPull = 120,
  resistance = 2.5,
}: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(60);
  const startY = useRef<number | null>(null);
  const currentY = useRef<number | null>(null);
  const isPulling = useRef(false);
  const queryClient = useQueryClient();
  const triggerRefresh = usePullToRefreshStore((state) => state.triggerRefresh);

  // Find the scrollable container
  const getScrollContainer = useCallback(() => {
    // First, check if there's an active TabCache scroll container
    // TabCache creates divs with data-cache-id and overflowY: auto
    // The active one won't have display: none
    const cachedViews = document.querySelectorAll('[data-cache-id]');
    for (const view of cachedViews) {
      const computedStyle = window.getComputedStyle(view as HTMLElement);
      if (computedStyle.display !== 'none') {
        // This is the active scroll container
        return view as HTMLElement;
      }
    }
    
    // Fallback to provided ref
    if (scrollElementRef?.current) {
      return scrollElementRef.current;
    }
    // Try to find the main element
    const main = document.querySelector(
      '[data-mantine-component="AppShell.Main"]',
    ) as HTMLElement;
    if (main) {
      return main;
    }
    // Fallback to document element
    return document.documentElement || document.body;
  }, [scrollElementRef]);

  const isAtTop = useCallback(() => {
    const container = getScrollContainer();
    // Allow small tolerance for floating point precision
    return container.scrollTop <= 1;
  }, [getScrollContainer]);

  const handleRefresh = useCallback(async () => {
    // Trigger Zustand store update - pages can subscribe to this
    triggerRefresh();

    // Also invalidate all queries as fallback (in case pages don't use the hook)
    await queryClient.invalidateQueries();
  }, [queryClient, triggerRefresh]);

  const startX = useRef<number | null>(null);

  // Check if target is inside the scrollable container
  const isInsideContainer = useCallback(
    (target: HTMLElement | null, container: HTMLElement): boolean => {
      if (!target) return false;
      return container.contains(target);
    },
    [],
  );

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (disabled || isRefreshing || !isAtTop()) return;
      
      const container = getScrollContainer();
      const target = e.target as HTMLElement;
      
      // Only start pull if touch is inside the main scrollable container
      if (!isInsideContainer(target, container)) {
        return;
      }
      
      startY.current = e.touches[0].clientY;
      startX.current = e.touches[0].clientX;
      currentY.current = e.touches[0].clientY;
      isPulling.current = false;
    },
    [disabled, isRefreshing, isAtTop, getScrollContainer, isInsideContainer],
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (startY.current === null || startX.current === null) return;

      const container = getScrollContainer();
      const target = e.target as HTMLElement;
      
      // Cancel pull if touch moves outside the container
      if (!isInsideContainer(target, container)) {
        isPulling.current = false;
        setPullDistance(0);
        startY.current = null;
        startX.current = null;
        currentY.current = null;
        return;
      }

      // Check if we're still at top, but don't cancel if we've already started pulling
      if (!isPulling.current && !isAtTop()) {
        startY.current = null;
        startX.current = null;
        currentY.current = null;
        return;
      }

      currentY.current = e.touches[0].clientY;
      const currentX = e.touches[0].clientX;
      const deltaY = currentY.current - startY.current;
      const deltaX = currentX - startX.current;

      // Only allow pull if moving down (positive deltaY) and more vertical than horizontal
      if (deltaY > 0 && Math.abs(deltaY) > Math.abs(deltaX)) {
        isPulling.current = true;
        // Apply resistance for smoother feel
        const pull = Math.min(deltaY / resistance, maxPull);
        setPullDistance(pull);

        // Prevent default scrolling when pulling
        if (pull > 5) {
          e.preventDefault();
        }
      } else if (deltaY <= 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
        // Moving up or more horizontal than vertical, cancel pull
        isPulling.current = false;
        setPullDistance(0);
        startY.current = null;
        startX.current = null;
        currentY.current = null;
      }
    },
    [isAtTop, resistance, maxPull, getScrollContainer, isInsideContainer],
  );

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling.current || startY.current === null) {
      startY.current = null;
      startX.current = null;
      currentY.current = null;
      return;
    }

    if (pullDistance >= pullThreshold) {
      setIsRefreshing(true);
      try {
        await handleRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }

    // Reset
    startY.current = null;
    startX.current = null;
    currentY.current = null;
    isPulling.current = false;
  }, [pullDistance, pullThreshold, handleRefresh]);

  // Mouse events for desktop
  const handleMouseDown = useCallback(
    (e: MouseEvent) => {
      if (disabled || isRefreshing || !isAtTop() || e.button !== 0) return;
      
      const container = getScrollContainer();
      const target = e.target as HTMLElement;
      
      // Only start pull if click is inside the main scrollable container
      if (!isInsideContainer(target, container)) {
        return;
      }
      
      startY.current = e.clientY;
      currentY.current = e.clientY;
      isPulling.current = false;
    },
    [disabled, isRefreshing, isAtTop, getScrollContainer, isInsideContainer],
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (startY.current === null) return;

      const container = getScrollContainer();
      const target = e.target as HTMLElement;
      
      // Cancel pull if mouse moves outside the container
      if (!isInsideContainer(target, container)) {
        isPulling.current = false;
        setPullDistance(0);
        startY.current = null;
        currentY.current = null;
        return;
      }

      // Check if we're still at top, but don't cancel if we've already started pulling
      if (!isPulling.current && !isAtTop()) {
        startY.current = null;
        currentY.current = null;
        return;
      }

      currentY.current = e.clientY;
      const deltaY = currentY.current - startY.current;

      // Only allow pull if moving down (positive delta)
      if (deltaY > 0) {
        isPulling.current = true;
        // Apply resistance for smoother feel
        const pull = Math.min(deltaY / resistance, maxPull);
        setPullDistance(pull);

        // Prevent default when pulling
        if (pull > 5) {
          e.preventDefault();
        }
      } else {
        // Moving up, cancel pull
        isPulling.current = false;
        setPullDistance(0);
        startY.current = null;
        currentY.current = null;
      }
    },
    [isAtTop, resistance, maxPull, getScrollContainer, isInsideContainer],
  );

  const handleMouseUp = useCallback(async () => {
    if (!isPulling.current || startY.current === null) {
      startY.current = null;
      currentY.current = null;
      return;
    }

    if (pullDistance >= pullThreshold) {
      setIsRefreshing(true);
      try {
        await handleRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }

    // Reset
    startY.current = null;
    currentY.current = null;
    isPulling.current = false;
  }, [pullDistance, pullThreshold, handleRefresh]);

  // Cancel pull if user scrolls down
  const handleScroll = useCallback(() => {
    const container = getScrollContainer();
    if (container.scrollTop > 1 && isPulling.current) {
      setPullDistance(0);
      startY.current = null;
      startX.current = null;
      currentY.current = null;
      isPulling.current = false;
    }
  }, [getScrollContainer]);

  // Get actual header height
  useEffect(() => {
    const updateHeaderHeight = () => {
      const header = document.querySelector(
        ".mantine-AppShell-header",
      ) as HTMLElement;
      if (header) {
        const rect = header.getBoundingClientRect();
        setHeaderHeight(rect.height);
      }
    };

    updateHeaderHeight();
    // Update on resize
    window.addEventListener("resize", updateHeaderHeight);
    // Also update after a short delay to catch dynamic changes
    const timeout = setTimeout(updateHeaderHeight, 100);

    return () => {
      window.removeEventListener("resize", updateHeaderHeight);
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (disabled) return;

    // Use a stable parent container for event listeners
    // This ensures events work even when TabCache switches active containers
    const stableContainer = scrollElementRef?.current || 
      (document.querySelector('[data-mantine-component="AppShell.Main"]') as HTMLElement) ||
      document.documentElement;

    // Apply overscroll-behavior to all potential scroll containers
    const cachedViews = document.querySelectorAll('[data-cache-id]');
    const originalOverscrolls = new Map<HTMLElement, string>();
    cachedViews.forEach((view) => {
      const el = view as HTMLElement;
      originalOverscrolls.set(el, el.style.overscrollBehavior);
      el.style.overscrollBehavior = "contain";
    });
    // Also apply to stable container
    const originalOverscroll = stableContainer.style.overscrollBehavior;
    stableContainer.style.overscrollBehavior = "contain";

    // Attach events to the stable container
    // Handlers will dynamically find the active scroll container
    stableContainer.addEventListener("touchstart", handleTouchStart, {
      passive: false,
    });
    stableContainer.addEventListener("touchmove", handleTouchMove, {
      passive: false,
    });
    stableContainer.addEventListener("touchend", handleTouchEnd);
    stableContainer.addEventListener("mousedown", handleMouseDown);
    stableContainer.addEventListener("mousemove", handleMouseMove);
    stableContainer.addEventListener("mouseup", handleMouseUp);
    
    // Attach scroll listeners to all potential scroll containers
    const scrollHandlers: Array<{ element: HTMLElement; handler: () => void }> = [];
    cachedViews.forEach((view) => {
      const el = view as HTMLElement;
      el.addEventListener("scroll", handleScroll, { passive: true });
      scrollHandlers.push({ element: el, handler: handleScroll });
    });
    // Also attach to stable container
    stableContainer.addEventListener("scroll", handleScroll, { passive: true });
    scrollHandlers.push({ element: stableContainer, handler: handleScroll });

    return () => {
      // Restore original overscroll behavior
      originalOverscrolls.forEach((original, el) => {
        el.style.overscrollBehavior = original;
      });
      stableContainer.style.overscrollBehavior = originalOverscroll;
      
      // Remove event listeners
      stableContainer.removeEventListener("touchstart", handleTouchStart);
      stableContainer.removeEventListener("touchmove", handleTouchMove);
      stableContainer.removeEventListener("touchend", handleTouchEnd);
      stableContainer.removeEventListener("mousedown", handleMouseDown);
      stableContainer.removeEventListener("mousemove", handleMouseMove);
      stableContainer.removeEventListener("mouseup", handleMouseUp);
      scrollHandlers.forEach(({ element, handler }) => {
        element.removeEventListener("scroll", handler);
      });
    };
  }, [
    disabled,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleScroll,
    scrollElementRef,
  ]);

  // Calculate progress: 1.0 when pullDistance equals threshold (full pull)
  // Allow slight overshoot (up to 1.2) for visual feedback beyond threshold
  const pullProgress = Math.min(pullDistance / pullThreshold, 1.2);
  const shouldShow = pullDistance > 10 || isRefreshing;
  // Rotate icon based on pull progress - 360 degrees at full pull (threshold)
  // Rotation should be smooth and continuous from 0 to 360 degrees
  const iconRotation = pullProgress * 360;

  // Log pull progress for debugging
  useEffect(() => {
    if (pullDistance > 0) {
      console.log("Pull progress:", {
        pullDistance: pullDistance.toFixed(2),
        pullThreshold,
        pullProgress: pullProgress.toFixed(3),
        iconRotation: iconRotation.toFixed(1),
      });
    }
  }, [pullDistance, pullThreshold, pullProgress, iconRotation]);

  if (!shouldShow) return null;

  // Position icon below header, moving down as user pulls
  // Start moving immediately from the beginning of the pull
  const baseTop = headerHeight + pullDistance;

  return (
    <div
      style={{
        position: "fixed",
        top: `${baseTop}px`,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1000,
        pointerEvents: "none",
        transition:
          pullDistance === 0
            ? "opacity 0.2s ease-out, top 0.2s ease-out"
            : "none",
        opacity: shouldShow ? 1 : 0,
      }}
    >
      <Icon
        icon="iconoir:refresh-circle-solid"
        width={32}
        color="white"
        height={32}
        className={isRefreshing ? "pull-refresh-icon-spinning" : ""}
        style={{
          transform: isRefreshing
            ? undefined
            : `rotate(${iconRotation.toFixed(1)}deg)`,
          transition: "none", // No transition for immediate response
          //   color: "var(--mantine-color-text)",
          filter: "drop-shadow(0 1px 2px rgba(0, 0, 0, 0.1))",
          willChange: "transform", // Optimize for smooth animation
        }}
      />
    </div>
  );
}
