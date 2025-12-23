import { Card, Image, Text, Skeleton, Menu, ActionIcon } from "@mantine/core";
import { useState, useRef, useEffect } from "react";
import type { Book, LibraryItemExpanded } from "../../utils/types";
import { usePlayerPreferences } from "../../utils/preferences";
import { usePlayer } from "../../utils/player";
import { Icon } from "@iconify/react";
import { useSession } from "../../utils/session";
import { api } from "../../utils/http";
import { useQueryClient } from "@tanstack/react-query";
import { navigate } from "vike/client/router";
import { useImageUrl } from "../../utils/imageUrl";
import { useLongPress } from "@mantine/hooks";
import { showNotification } from "@mantine/notifications";
import { modals } from "@mantine/modals";

function getErrorMessage(error: unknown) {
  if (error && typeof error === "object") {
    const maybe = error as {
      message?: string;
      response?: { data?: { error?: string; message?: string } };
    };
    return (
      maybe.response?.data?.error ||
      maybe.response?.data?.message ||
      maybe.message ||
      "Please try again."
    );
  }
  return "Please try again.";
}

// Cache touch device detection result (shared across all BookCard instances)
let cachedIsTouchDevice: boolean | null = null;
let detectionPromise: Promise<boolean> | null = null;

async function detectTouchDevice(): Promise<boolean> {
  // Return cached result if available
  if (cachedIsTouchDevice !== null) {
    return cachedIsTouchDevice;
  }

  // If detection is already in progress, return the existing promise
  if (detectionPromise) {
    return detectionPromise;
  }

  // Start detection
  detectionPromise = (async () => {
    try {
      const { Capacitor } = await import("@capacitor/core");
      const platform = Capacitor.getPlatform();
      // If on native platform (android/ios), it's definitely touch
      if (platform === "android" || platform === "ios") {
        cachedIsTouchDevice = true;
        return true;
      }
    } catch {
      // Capacitor not available, fall back to browser detection
    }

    // Fallback: Use browser APIs to detect if the device is touch-only.
    // Use `any-*` queries so hybrid devices (touch + mouse/trackpad) are NOT treated as touch-only.
    let hasAnyHover = false;
    let hasAnyFinePointer = false;
    try {
      hasAnyHover = window.matchMedia("(any-hover: hover)").matches;
      hasAnyFinePointer = window.matchMedia("(any-pointer: fine)").matches;
    } catch {
      // Some environments may not support these media queries
    }

    if (!hasAnyHover && !hasAnyFinePointer) {
      // Fallback to primary input queries if `any-*` isn't supported
      const hasHover = window.matchMedia("(hover: hover)").matches;
      const hasPointerFine = window.matchMedia("(pointer: fine)").matches;
      hasAnyHover = hasHover;
      hasAnyFinePointer = hasPointerFine;
    }

    const isTouchOnly = !hasAnyHover && !hasAnyFinePointer;
    cachedIsTouchDevice = isTouchOnly;
    return isTouchOnly;
  })();

  return detectionPromise;
}

interface BookCardProps {
  book?: Book;
  onClick?: () => void;
  menuOpened?: boolean;
  onMenuChange?: (opened: boolean) => void;
}

// Inner component that manages its own loading state
// Keyed by coverUrl so it remounts and resets state when URL changes
function BookCoverImage({
  coverUrl,
  title,
  height,
}: {
  coverUrl?: string;
  title?: string;
  height?: number;
}) {
  const [imageLoading, setImageLoading] = useState(true);

  if (!coverUrl) {
    return <Skeleton height={height} />;
  }

  return (
    <div style={{ position: "relative", height: `${height}px` }}>
      {imageLoading && (
        <Skeleton height={height} style={{ position: "absolute", inset: 0 }} />
      )}
      <Image
        radius="sm"
        src={`${coverUrl}?width=${height ? height * 2 : 120}&format=webp`}
        alt={`Cover for ${title}`}
        height={height}
        fit="cover"
        loading="lazy"
        style={{
          imageRendering: "auto",
          opacity: imageLoading ? 0 : 1,
          transition: "opacity 0.2s",
        }}
        onLoad={() => setImageLoading(false)}
        onError={() => setImageLoading(false)}
      />
    </div>
  );
}

export function BookCard({
  book,
  onClick,
  menuOpened: controlledMenuOpened,
  onMenuChange,
}: BookCardProps) {
  const { id, title, author, coverUrl, updatedAt } = book || {};
  const { showTitle, showAuthor } = usePlayerPreferences();
  const { token } = useSession();
  const setPlayerBook = usePlayer((state) => state.setBook);
  const expandPlayer = usePlayer((state) => state.expand);
  const queryClient = useQueryClient();
  const [internalMenuOpened, setInternalMenuOpened] = useState(false);
  const [isMouseHovered, setIsMouseHovered] = useState(false);
  const [isKeyboardFocused, setIsKeyboardFocused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const hasMovedRef = useRef(false);
  const [isTouchOnlyDevice, setIsTouchOnlyDevice] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const height = 120;
  const buildImageUrl = useImageUrl();
  const [expandedBookData, setExpandedBookData] =
    useState<LibraryItemExpanded | null>(null);
  const [isLoadingExpanded, setIsLoadingExpanded] = useState(false);

  // Detect if device is touch-only using cached detection (runs once for entire app)
  useEffect(() => {
    detectTouchDevice().then(setIsTouchOnlyDevice);
  }, []);

  // Use controlled state if provided, otherwise use internal state
  const isControlled = controlledMenuOpened !== undefined;
  const menuOpened = isControlled ? controlledMenuOpened : internalMenuOpened;

  const setMenuOpened = (opened: boolean) => {
    // Clear hover state when menu opens to prevent dots showing when menu closes
    if (opened) {
      setIsMouseHovered(false);
      setIsKeyboardFocused(false);
    }
    if (isControlled) {
      onMenuChange?.(opened);
    } else {
      setInternalMenuOpened(opened);
    }
  };

  // Fetch expanded book info and then open menu
  const fetchAndOpenMenu = async () => {
    if (!id || !token) {
      setMenuOpened(true);
      return;
    }

    // Always refetch to avoid stale cached menu data
    // Don't clear expandedBookData to prevent flashing - keep showing old data while loading
    setIsLoadingExpanded(true);
    try {
      const response = await api
        .auth(token)
        .get<LibraryItemExpanded>(`/api/items/${id}`, {
          params: {
            expanded: "1",
            include: "progress",
          },
        });
      setExpandedBookData(response.data);
    } catch (error) {
      console.error("[BookCard] Failed to fetch expanded book data:", error);
      // Still open menu even if fetch fails - will show basic options
    } finally {
      setIsLoadingExpanded(false);
      setMenuOpened(true);
    }
  };

  const handleContextMenuWithGuard = (
    e: React.MouseEvent | React.TouchEvent,
  ) => {
    // Don't open menu if user was swiping
    if (hasMovedRef.current) {
      hasMovedRef.current = false;
      return;
    }
    handleContextMenu(e);
  };

  const longPressHandlers = useLongPress(
    (e: React.MouseEvent | React.TouchEvent) => handleContextMenuWithGuard(e),
  );

  // Track touch movement to cancel long press during swipes
  const handleTouchStart = (e: React.TouchEvent) => {
    hasMovedRef.current = false;
    if (e.touches.length > 0) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
    longPressHandlers.onTouchStart?.(e);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartRef.current && e.touches.length > 0) {
      const dx = e.touches[0].clientX - touchStartRef.current.x;
      const dy = e.touches[0].clientY - touchStartRef.current.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 12) {
        // Mark as moved to prevent menu from opening
        hasMovedRef.current = true;
        touchStartRef.current = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    touchStartRef.current = null;
    longPressHandlers.onTouchEnd?.(e);
  };

  const handleContextMenu = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.cancelable) {
      e.preventDefault();
    }
    e.stopPropagation();
    fetchAndOpenMenu();
  };

  const handleMenuIconClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fetchAndOpenMenu();
  };

  const handlePlay = async () => {
    if (!id || !token) return;
    setMenuOpened(false);
    try {
      const { AbsAudioPlayer } = await import("../../plugins/capacitor");
      const result = await AbsAudioPlayer.prepareLibraryItem({
        libraryItemId: id,
        playWhenReady: true,
        playbackRate: 1,
      });
      if (!result?.error) {
        // Set book in player and expand
        setPlayerBook({
          id,
          title: title || "Unknown",
          author,
          coverUrl,
        });
        expandPlayer();
        // Navigate to book page
        navigate(`/book/${id}`);
      }
    } catch (error) {
      console.error("Failed to play book:", error);
    }
  };

  const handleMarkFinished = async () => {
    if (!id || !token) return;
    setMenuOpened(false);
    try {
      // Always mark finished (one-way). Use duration if available to set currentTime.
      let currentProgress: {
        progress?: number;
        currentTime?: number;
        duration?: number;
      } = {};

      try {
        const progressResp = await api
          .auth(token)
          .get(`/api/me/progress/${id}`);
        currentProgress = (progressResp?.data as typeof currentProgress) ?? {};
      } catch (error) {
        // If no existing progress (404), proceed with defaults instead of failing
        const message =
          error instanceof Error ? error.message : getErrorMessage(error);
        if (!message?.includes("HTTP 404")) {
          throw error;
        }
      }

      const existingTime = currentProgress?.currentTime ?? 0;
      const duration = currentProgress?.duration ?? undefined;

      await api.auth(token).patch(`/api/me/progress/${id}`, {
        isFinished: true,
        progress: 1,
        currentTime: duration ?? existingTime,
        finishedAt: Date.now(),
      });

      // Invalidate queries to refresh UI
      queryClient.invalidateQueries({
        queryKey: ["absplayer", "book", id],
      });
      // Invalidate books queries (progress-based lists like "Continue listening")
      queryClient.invalidateQueries({ queryKey: ["absplayer", "books"] });
      // Invalidate specific personalized shelves that depend on progress
      const { username } = useSession.getState();
      const shelvesToInvalidate = [
        "recent-series", // Continue series
        "listen-again", // Play again / Listen again
      ];
      // Invalidate each shelf (matching any libraryId)
      queryClient.invalidateQueries({
        queryKey: ["absplayer", "personalized", username],
        predicate: (query) => {
          const key = query.queryKey;
          // Query key structure: ["absplayer", "personalized", username, libraryId, shelfId, pageSize]
          if (
            Array.isArray(key) &&
            key.length >= 5 &&
            key[0] === "absplayer" &&
            key[1] === "personalized" &&
            key[2] === username
          ) {
            const shelfId = key[4]; // shelfId is at index 4
            return shelvesToInvalidate.includes(shelfId);
          }
          return false;
        },
      });

      showNotification({
        title: "Marked as finished",
        message: undefined,
        color: "green",
      });
    } catch (error) {
      console.error("Failed to mark as finished:", error);
      showNotification({
        title: "Failed to update progress",
        message: getErrorMessage(error),
        color: "red",
      });
    }
  };

  const handleResetProgress = async () => {
    if (!id || !token) return;

    setMenuOpened(false);

    // Open confirmation modal
    modals.openConfirmModal({
      title: "Reset progress",
      centered: true,
      children: (
        <Text size="sm">
          Are you sure you want to reset your progress for this book? This
          action cannot be undone.
        </Text>
      ),
      labels: { confirm: "Reset", cancel: "Cancel" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        try {
          await api.auth(token).patch(`/api/me/progress/${id}`, {
            currentTime: 0,
            progress: 0,
            isFinished: false,
            finishedAt: null,
          });

          // Invalidate queries to refresh UI
          queryClient.invalidateQueries({
            queryKey: ["absplayer", "book", id],
          });
          // Invalidate books queries (progress-based lists like "Continue listening")
          queryClient.invalidateQueries({ queryKey: ["absplayer", "books"] });
          // Invalidate specific personalized shelves that depend on progress
          const { username } = useSession.getState();
          const shelvesToInvalidate = [
            "recent-series", // Continue series
            "listen-again", // Play again / Listen again
          ];
          // Invalidate each shelf (matching any libraryId)
          queryClient.invalidateQueries({
            queryKey: ["absplayer", "personalized", username],
            predicate: (query) => {
              const key = query.queryKey;
              // Query key structure: ["absplayer", "personalized", username, libraryId, shelfId, pageSize]
              if (
                Array.isArray(key) &&
                key.length >= 5 &&
                key[0] === "absplayer" &&
                key[1] === "personalized" &&
                key[2] === username
              ) {
                const shelfId = key[4]; // shelfId is at index 4
                return shelvesToInvalidate.includes(shelfId);
              }
              return false;
            },
          });

          showNotification({
            title: "Progress reset",
            message: undefined,
            color: "green",
          });
        } catch (error) {
          console.error("Failed to reset progress:", error);
          showNotification({
            title: "Failed to reset progress",
            message: getErrorMessage(error),
            color: "red",
          });
        }
      },
    });
  };

  const handleDownload = async () => {
    if (!id || !token) return;
    setMenuOpened(false);
    // TODO: Implement download functionality
    console.log("Download not yet implemented");
  };

  return (
    <Menu
      opened={menuOpened}
      onChange={setMenuOpened}
      // position="right-start"
      offset={-10}
      withArrow={false}
    >
      <Menu.Target>
        <Card
          className="bg-transparent!"
          key={id}
          padding={0}
          style={{
            minWidth: `${height}px`,
            maxWidth: `${height}px`,
            flexShrink: 0,
            cursor: onClick ? "pointer" : "default",
          }}
          ref={cardRef}
          tabIndex={onClick ? 0 : undefined}
          onClick={onClick}
          onContextMenu={handleContextMenu}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseEnter={() => setIsMouseHovered(true)}
          onMouseLeave={(e) => {
            setIsMouseHovered(false);
            longPressHandlers.onMouseLeave?.(e);
          }}
          onFocus={(e) => {
            // Only show on keyboard focus, not mouse focus (which happens after click)
            if (e.target === e.currentTarget) {
              setIsKeyboardFocused(true);
            }
          }}
          onBlur={() => setIsKeyboardFocused(false)}
          onMouseDown={longPressHandlers.onMouseDown}
          onMouseUp={longPressHandlers.onMouseUp}
        >
          <Card.Section style={{ position: "relative" }}>
            <BookCoverImage
              key={coverUrl}
              coverUrl={
                coverUrl
                  ? buildImageUrl(coverUrl, {
                      // Only add timestamp if updatedAt exists
                      // Using Date.now() would prevent caching on every render
                      ...(updatedAt && { timestamp: updatedAt }),
                    })
                  : undefined
              }
              title={title}
              height={height}
            />
            {!menuOpened &&
            !isLoadingExpanded &&
            (isMouseHovered || isKeyboardFocused) &&
            !isTouchOnlyDevice ? (
              <ActionIcon
                variant="filled"
                className="book-dots-icon dark:bg-black! light:bg-gray-50!"
                size="sm"
                radius="xl"
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  opacity: 0.9,
                  zIndex: 10,
                }}
                onClick={(e: React.MouseEvent) => handleMenuIconClick(e)}
              >
                <Icon
                  icon="lucide:more-vertical"
                  className="dark:text-gray-50! light:text-gray-800!"
                  width={20}
                />
              </ActionIcon>
            ) : null}
          </Card.Section>
          <Card.Section
            px={0}
            className="bg-transparent!"
            style={{
              paddingTop: "calc(var(--mantine-spacing-xs) * 0.5)",
              paddingBottom: "var(--mantine-spacing-xs)",
            }}
          >
            {title && showTitle && (
              <Text size="sm" fw={500} lineClamp={2}>
                {title}
              </Text>
            )}
            {author && showAuthor && (
              <Text size="sm" c="dimmed" lineClamp={1}>
                {author}
              </Text>
            )}
          </Card.Section>
        </Card>
      </Menu.Target>

      <Menu.Dropdown className="bg-toolbar">
        <Menu.Item
          leftSection={<Icon icon="heroicons:play" width={20} />}
          onClick={handlePlay}
        >
          Play
        </Menu.Item>
        <Menu.Item
          leftSection={<Icon icon="heroicons:cloud-arrow-down" width={20} />}
          onClick={handleDownload}
        >
          Download
        </Menu.Item>
        {(expandedBookData?.userMediaProgress?.progress ?? 0) > 0 && (
          <Menu.Item
            leftSection={<Icon icon="heroicons:backspace" width={20} />}
            onClick={handleResetProgress}
          >
            Reset progress
          </Menu.Item>
        )}
        {expandedBookData?.userMediaProgress?.isFinished !== true && (
          <Menu.Item
            leftSection={<Icon icon="heroicons:check-solid" width={20} />}
            onClick={handleMarkFinished}
          >
            Mark finished
          </Menu.Item>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
