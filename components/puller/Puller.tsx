import { Box, Text, Loader, Transition } from "@mantine/core";
import { Icon } from "@iconify/react";
import { useCallback, useEffect, useRef, useState } from "react";

interface PullerProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  disabled?: boolean;
  pullThreshold?: number;
  maxPull?: number;
  resistance?: number;
}

export function Puller({
  onRefresh,
  children,
  disabled = false,
  pullThreshold = 30,
  maxPull = 120,
  resistance = 3,
}: PullerProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [rawPullDistance, setRawPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const currentY = useRef<number | null>(null);
  const isPulling = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Find the scrollable container
  const getScrollContainer = useCallback(() => {
    const main = document.querySelector(
      '[data-mantine-component="AppShell.Main"]',
    ) as HTMLElement;
    if (main && main.scrollHeight > main.clientHeight) {
      return main;
    }
    return document.documentElement;
  }, []);

  const isAtTop = useCallback(() => {
    const container = getScrollContainer();
    return container.scrollTop === 0;
  }, [getScrollContainer]);

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (disabled || isRefreshing || !isAtTop()) return;
      startY.current = e.touches[0].clientY;
      currentY.current = e.touches[0].clientY;
      isPulling.current = false;
    },
    [disabled, isRefreshing, isAtTop],
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (startY.current === null || !isAtTop()) return;

      currentY.current = e.touches[0].clientY;
      const deltaY = currentY.current - startY.current;

      // Only allow pull if moving down (positive delta)
      if (deltaY > 0) {
        isPulling.current = true;
        // Store raw distance for container movement
        const rawPull = Math.min(deltaY, maxPull * resistance);
        setRawPullDistance(rawPull);
        // Use 1/3 of pull distance for indicator
        const pull = Math.min(rawPull / resistance, maxPull);
        setPullDistance(pull);

        // Prevent default scrolling when pulling
        if (pull > 5) {
          e.preventDefault();
        }
      } else {
        // Moving up, cancel pull
        isPulling.current = false;
        setPullDistance(0);
        setRawPullDistance(0);
        startY.current = null;
        currentY.current = null;
      }
    },
    [isAtTop, resistance, maxPull],
  );

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling.current || startY.current === null) {
      startY.current = null;
      currentY.current = null;
      return;
    }

    if (pullDistance >= pullThreshold) {
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }

    // Reset
    setPullDistance(0);
    setRawPullDistance(0);
    startY.current = null;
    currentY.current = null;
    isPulling.current = false;
  }, [pullDistance, pullThreshold, onRefresh]);

  // Mouse events for desktop
  const handleMouseDown = useCallback(
    (e: MouseEvent) => {
      if (disabled || isRefreshing || !isAtTop() || e.button !== 0) return;
      startY.current = e.clientY;
      currentY.current = e.clientY;
      isPulling.current = false;
    },
    [disabled, isRefreshing, isAtTop],
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (startY.current === null || !isAtTop()) return;

      currentY.current = e.clientY;
      const deltaY = currentY.current - startY.current;

      // Only allow pull if moving down (positive delta)
      if (deltaY > 0) {
        isPulling.current = true;
        // Store raw distance for container movement
        const rawPull = Math.min(deltaY, maxPull * resistance);
        setRawPullDistance(rawPull);
        // Use 1/3 of pull distance for indicator
        const pull = Math.min(rawPull / resistance, maxPull);
        setPullDistance(pull);

        // Prevent default when pulling
        if (pull > 5) {
          e.preventDefault();
        }
      } else {
        // Moving up, cancel pull
        isPulling.current = false;
        setPullDistance(0);
        setRawPullDistance(0);
        startY.current = null;
        currentY.current = null;
      }
    },
    [isAtTop, resistance, maxPull],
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
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }

    // Reset
    setPullDistance(0);
    setRawPullDistance(0);
    startY.current = null;
    currentY.current = null;
    isPulling.current = false;
  }, [pullDistance, pullThreshold, onRefresh]);

  // Cancel pull if user scrolls down
  const handleScroll = useCallback(() => {
    const container = getScrollContainer();
    if (container.scrollTop > 0 && isPulling.current) {
      setPullDistance(0);
      setRawPullDistance(0);
      startY.current = null;
      currentY.current = null;
      isPulling.current = false;
    }
  }, [getScrollContainer]);

  useEffect(() => {
    if (disabled) return;

    const container = getScrollContainer();

    // Add overscroll-behavior to prevent browser default pull-to-refresh
    const originalOverscroll = container.style.overscrollBehavior;
    container.style.overscrollBehavior = "contain";

    container.addEventListener("touchstart", handleTouchStart, {
      passive: false,
    });
    container.addEventListener("touchmove", handleTouchMove, {
      passive: false,
    });
    container.addEventListener("touchend", handleTouchEnd);
    container.addEventListener("mousedown", handleMouseDown);
    container.addEventListener("mousemove", handleMouseMove);
    container.addEventListener("mouseup", handleMouseUp);
    container.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      container.style.overscrollBehavior = originalOverscroll;
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEnd);
      container.removeEventListener("mousedown", handleMouseDown);
      container.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mouseup", handleMouseUp);
      container.removeEventListener("scroll", handleScroll);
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
    getScrollContainer,
  ]);

  const pullProgress = Math.min(pullDistance / pullThreshold, 1);
  // Show indicator when there's enough space (about 30px for icon + text)
  const shouldShow = pullDistance > 30 || isRefreshing;
  const iconRotation = pullProgress * 180;

  return (
    <Box
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        transform:
          rawPullDistance > 0 ? `translateY(${rawPullDistance}px)` : undefined,
        transition: rawPullDistance === 0 ? "transform 0.3s ease-out" : "none",
      }}
    >
      <Transition
        mounted={shouldShow}
        transition="slide-down"
        duration={200}
        timingFunction="ease"
      >
        {(styles) => (
          <Box
            style={{
              ...styles,
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "60px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "var(--mantine-color-body)",
              zIndex: 1000,
            }}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
              }}
            >
              {isRefreshing ? (
                <Loader size="sm" color="violet" />
              ) : (
                <Icon
                  icon="lucide:arrow-down"
                  width={24}
                  height={24}
                  style={{
                    transform: `rotate(${iconRotation}deg)`,
                    transition: "transform 0.2s ease",
                    color: "var(--mantine-color-violet-6)",
                  }}
                />
              )}
              <Text
                size="sm"
                c={pullDistance >= pullThreshold ? "violet" : "dimmed"}
                fw={pullDistance >= pullThreshold ? 600 : 400}
              >
                {isRefreshing
                  ? "Refreshing..."
                  : pullDistance >= pullThreshold
                    ? "Release to refresh"
                    : "Pull to refresh"}
              </Text>
            </Box>
          </Box>
        )}
      </Transition>
      {children}
    </Box>
  );
}
