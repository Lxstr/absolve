import {
  Card,
  Text,
  Stack,
  Group,
  Button,
  Divider,
  Badge,
  Container,
  Loader,
  Switch,
  Modal,
  Box,
  Select,
  ActionIcon,
} from "@mantine/core";
import { SettingsListItem } from "../../components/SettingsListItem";
import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { useSession, useAuthModal } from "../../utils/session";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../utils/http";
import {
  usePlayerPreferences,
  SKIP_VALUES,
  type SkipValue,
  type FontType,
  formatSkipValue,
} from "../../utils/preferences";
import ThemeChanger from "../../components/theme-changer/ThemeChanger";

export default function SettingsPage() {
  const { token, username, serverUrl, reset } = useSession();
  const { openLogin } = useAuthModal();
  const queryClient = useQueryClient();

  const isAuthenticated = !!token;

  const {
    miniSkipBackward,
    miniSkipForward,
    showTitle,
    showAuthor,
    showBorders,
    showCards,
    fontFamily,
    fontSize,
    showTabBarText,
    setMiniSkipBackward,
    setMiniSkipForward,
    setShowTitle,
    setShowAuthor,
    setShowBorders,
    setShowCards,
    setFontFamily,
    setFontSize,
    setShowTabBarText,
  } = usePlayerPreferences();

  const [showMiniBackwardModal, setShowMiniBackwardModal] = useState(false);
  const [showMiniForwardModal, setShowMiniForwardModal] = useState(false);
  const [showFontSizeModal, setShowFontSizeModal] = useState(false);

  // Clear stale ping result when logged out so UI doesn't show "online"
  useEffect(() => {
    if (!isAuthenticated) {
      queryClient.removeQueries({ queryKey: ["server", "ping"] });
    }
  }, [isAuthenticated, queryClient]);

  // Ping server to check connectivity
  const { data: serverStatus, isLoading: isCheckingServer } = useQuery({
    queryKey: ["server", "ping"],
    queryFn: async () => {
      try {
        const response = await api.get("/ping");
        return { online: response.status === 200 };
      } catch {
        return { online: false };
      }
    },
    enabled: isAuthenticated,
    refetchInterval: 30000,
    staleTime: 10000,
  });

  const handleLogout = async () => {
    const { logout } = await import("../../utils/auth");
    await logout();
  };

  const handleChangeServer = () => {
    // Reset session and open login modal
    reset();
    openLogin();
  };

  return (
    <Container size="xs">
      <Stack gap="lg">
        {/* Server Authentication Section */}
        <Card withBorder padding="lg" className="bg-card">
          <Group gap="sm" c="dimmed" mb="md" mt="md" justify="space-between">
            <Group gap="sm">
              <Icon icon="heroicons:server-stack" width={20} />
              <Text size="md" fw={500}>
                {"Server"}
              </Text>
            </Group>
            {isCheckingServer && isAuthenticated ? (
              <Badge
                color="gray"
                variant="light"
                leftSection={<Loader size={10} />}
              >
                Checking...
              </Badge>
            ) : (
              <Badge
                color={
                  isAuthenticated && serverStatus?.online ? "green" : "red"
                }
                variant="light"
              >
                {isAuthenticated && serverStatus?.online
                  ? "Server Online"
                  : "Server Offline"}
              </Badge>
            )}
          </Group>

          {/* <Divider mb="md" /> */}

          {isAuthenticated ? (
            <Stack gap="md">
              <Group gap="xs">
                <Icon icon="lucide:globe" width={16} color="gray" />
                <Text size="md" c="dimmed">
                  {serverUrl
                    ?.replace(/^(https?:\/\/)?(www\.)?/i, "")
                    .replace(/\/$/, "") || "Using proxy (development mode)"}
                </Text>
              </Group>

              <Group gap="xs">
                <Icon icon="lucide:user" width={16} color="gray" />
                <Text size="md" c="dimmed">
                  {username || "Unknown"}
                </Text>
              </Group>

              <Group>
                {/* <Button
                  variant="light"
                  leftSection={<Icon icon="lucide:wifi" width={16} />}
                  onClick={() => recheckServer()}
                  loading={isCheckingServer}
                >
                  Test Connection
                </Button> */}
                <Button
                  variant="light"
                  color="blue"
                  leftSection={<Icon icon="lucide:refresh-cw" width={16} />}
                  onClick={handleChangeServer}
                >
                  Change Server
                </Button>
                <Button
                  variant="light"
                  color="red"
                  leftSection={<Icon icon="lucide:log-out" width={16} />}
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </Group>
            </Stack>
          ) : (
            <Stack gap="md">
              <Text c="dimmed">
                You are not connected to an Audiobookshelf server.
              </Text>
              <Button
                leftSection={<Icon icon="lucide:log-in" width={16} />}
                onClick={openLogin}
              >
                Connect to Server
              </Button>
            </Stack>
          )}
        </Card>

        {/* Player Settings Section */}
        <Card withBorder padding="lg" className="bg-card">
          <Stack gap="md">
            <Group gap="sm" my="0" c="dimmed">
              <Icon icon="heroicons:swatch" width={20} />
              <Text size="md" fw={500}>
                {"Theme"}
              </Text>
            </Group>
            <SettingsListItem
              label="Color scheme"
              rightSection={<ThemeChanger />}
            />

            <SettingsListItem
              label="Font"
              rightSection={
                <Select
                  variant="filled"
                  size="sm"
                  maw={150}
                  h={22}
                  value={fontFamily}
                  styles={{
                    input: {
                      height: "30px",
                      minHeight: "unset !important",
                    },
                  }}
                  onChange={(value) => setFontFamily(value as FontType)}
                  data={[
                    { value: "system", label: "System" },
                    { value: "hyperlegible", label: "Hyperlegible" },
                    { value: "source-sans", label: "Source Sans" },
                  ]}
                />
              }
            />
            <Modal
              opened={showFontSizeModal}
              onClose={() => setShowFontSizeModal(false)}
              title="Font Size"
              centered
              size="md"
            >
              <Stack gap="md" p="md">
                <Group justify="center" align="center" gap="xs" py="md">
                  <ActionIcon
                    variant="outline"
                    size="md"
                    className="flex-1 overflow-visible"
                    onClick={() => {
                      const newSize = Math.max(12, fontSize - 1);
                      setFontSize(newSize);
                    }}
                  >
                    <Icon icon="lucide:minus" width={16} />
                  </ActionIcon>
                  <Text
                    size="sm"
                    fw={600}
                    ta="center"
                    className="flex-1 overflow-visible"
                  >
                    {fontSize}px
                  </Text>
                  <ActionIcon
                    variant="outline"
                    size="md"
                    className="flex-1"
                    onClick={() => {
                      const newSize = Math.min(24, fontSize + 1);
                      setFontSize(newSize);
                    }}
                  >
                    <Icon icon="lucide:plus" width={16} />
                  </ActionIcon>
                </Group>
                <Button
                  variant="subtle"
                  fullWidth
                  onClick={() => setFontSize(16)}
                  disabled={fontSize === 16}
                >
                  Reset to default (16px)
                </Button>
              </Stack>
            </Modal>
            <SettingsListItem
              label="Font size"
              value={`${fontSize}px`}
              onClick={() => setShowFontSizeModal(true)}
            />

            <Switch
              withThumbIndicator={false}
              label="Show borders"
              checked={showBorders}
              onChange={(e) => setShowBorders(e.currentTarget.checked)}
              labelPosition="left"
              size="md"
              styles={{ body: { justifyContent: "space-between" } }}
            />

            <Switch
              withThumbIndicator={false}
              label="Show cards"
              checked={showCards}
              onChange={(e) => setShowCards(e.currentTarget.checked)}
              labelPosition="left"
              size="md"
              styles={{ body: { justifyContent: "space-between" } }}
            />

            <Switch
              withThumbIndicator={false}
              label="Show tab bar text"
              checked={showTabBarText}
              onChange={(e) => setShowTabBarText(e.currentTarget.checked)}
              labelPosition="left"
              size="md"
              styles={{ body: { justifyContent: "space-between" } }}
            />
          </Stack>
        </Card>

        <Card withBorder padding="lg" className="bg-card">
          <Stack gap="md">
            <Group gap="sm" c="dimmed" my="0">
              <Icon icon="heroicons:play" width={20} />
              <Text size="md" fw={500}>
                {"Mini player"}
              </Text>
            </Group>
            <Modal
              opened={showMiniBackwardModal}
              onClose={() => setShowMiniBackwardModal(false)}
              title="Mini Player - Skip Backward"
              centered
              size="md"
            >
              <Stack gap="xs">
                <Button
                  variant={miniSkipBackward === null ? "filled" : "subtle"}
                  onClick={() => {
                    setMiniSkipBackward(null);
                    setShowMiniBackwardModal(false);
                  }}
                  fullWidth
                  justify="start"
                >
                  None
                </Button>
                {SKIP_VALUES.map((value) => (
                  <Button
                    key={value}
                    variant={miniSkipBackward === value ? "filled" : "subtle"}
                    onClick={() => {
                      setMiniSkipBackward(value);
                      setShowMiniBackwardModal(false);
                    }}
                    fullWidth
                    justify="start"
                  >
                    {value} seconds
                  </Button>
                ))}
              </Stack>
            </Modal>

            <SettingsListItem
              label="Skip backward"
              value={formatSkipValue(miniSkipBackward)}
              onClick={() => setShowMiniBackwardModal(true)}
            />
            <Modal
              opened={showMiniForwardModal}
              onClose={() => setShowMiniForwardModal(false)}
              title="Mini Player - Skip Forward"
              centered
              size="md"
            >
              <Stack gap="xs">
                <Button
                  variant={miniSkipForward === null ? "filled" : "subtle"}
                  onClick={() => {
                    setMiniSkipForward(null);
                    setShowMiniForwardModal(false);
                  }}
                  fullWidth
                  justify="start"
                >
                  None
                </Button>
                {SKIP_VALUES.map((value) => (
                  <Button
                    key={value}
                    variant={miniSkipForward === value ? "filled" : "subtle"}
                    onClick={() => {
                      setMiniSkipForward(value);
                      setShowMiniForwardModal(false);
                    }}
                    fullWidth
                    justify="start"
                  >
                    {value} seconds
                  </Button>
                ))}
              </Stack>
            </Modal>
            <SettingsListItem
              label="Skip forward"
              value={formatSkipValue(miniSkipForward)}
              onClick={() => setShowMiniForwardModal(true)}
            />
          </Stack>
        </Card>
        <Card withBorder padding="lg" className="bg-card">
          <Stack gap="md">
            <Group gap="sm" c="dimmed" my="0">
              <Icon icon="heroicons:square-2-stack" width={20} />
              <Text size="md" fw={500}>
                {"Browsing"}
              </Text>
            </Group>

            <Switch
              withThumbIndicator={false}
              label="Show title"
              checked={showTitle}
              size="md"
              onChange={(e) => setShowTitle(e.currentTarget.checked)}
              labelPosition="left"
              styles={{ body: { justifyContent: "space-between" } }}
            />

            <Switch
              withThumbIndicator={false}
              label="Show author"
              checked={showAuthor}
              size="md"
              onChange={(e) => setShowAuthor(e.currentTarget.checked)}
              labelPosition="left"
              styles={{ body: { justifyContent: "space-between" } }}
            />
          </Stack>
        </Card>

        <Card withBorder padding="lg" className="bg-card">
          <Stack gap="md">
            <Group gap="sm" c="dimmed" mb="0" mt="0">
              <Icon icon="heroicons:information-circle" width={20} />
              <Text size="md" fw={500}>
                {"About"}
              </Text>
            </Group>
            <Group gap="xs">
              <Text size="md" c="dimmed">
                App Name:
              </Text>
              <Text size="md">Absolve</Text>
            </Group>
            <Group gap="xs">
              <Text size="md" c="dimmed">
                Version:
              </Text>
              <Text size="md">1.0.0</Text>
            </Group>
            <SettingsListItem
              label="Report Bugs and Contribute"
              onClick={() => {
                window.open("https://github.com/your-repo", "_blank");
              }}
              rightSection={
                <Icon icon="lucide:external-link" width={16} color="gray" />
              }
            />
          </Stack>
        </Card>
      </Stack>
    </Container>
  );
}
