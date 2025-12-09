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
  UnstyledButton,
  Box,
} from "@mantine/core";
import { useState } from "react";
import { Icon } from "@iconify/react";
import { useSession, useAuthModal } from "../../utils/session";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../utils/http";
import {
  usePlayerPreferences,
  SKIP_VALUES,
  type SkipValue,
} from "../../utils/preferences";

function PlayerSettings() {
  const {
    skipBackward,
    skipForward,
    miniSkipBackward,
    miniSkipForward,
    showChapterProgress,
    showTotalProgress,
    showCurrentChapter,
    showTitle,
    showAuthor,
    hideSecondaryControls,
    setSkipBackward,
    setSkipForward,
    setMiniSkipBackward,
    setMiniSkipForward,
    setShowChapterProgress,
    setShowTotalProgress,
    setShowCurrentChapter,
    setShowTitle,
    setShowAuthor,
    setHideSecondaryControls,
  } = usePlayerPreferences();

  const [showBackwardModal, setShowBackwardModal] = useState(false);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const [showMiniBackwardModal, setShowMiniBackwardModal] = useState(false);
  const [showMiniForwardModal, setShowMiniForwardModal] = useState(false);

  const formatSkipValue = (value: SkipValue) =>
    value === null ? "None" : `${value}s`;

  return (
    <Stack gap="md">
      {/* Expanded Player Skip Times */}
      <Text size="sm" fw={500} c="dimmed">
        Expanded Player
      </Text>

      <UnstyledButton onClick={() => setShowBackwardModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="sm" fw={500}>
              Skip Backward
            </Text>
            <Text size="xs" c="dimmed">
              Rewind button duration
            </Text>
          </Box>
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {formatSkipValue(skipBackward)}
            </Text>
            <Icon icon="lucide:chevron-right" width={16} color="gray" />
          </Group>
        </Group>
      </UnstyledButton>

      <UnstyledButton onClick={() => setShowForwardModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="sm" fw={500}>
              Skip Forward
            </Text>
            <Text size="xs" c="dimmed">
              Fast-forward button duration
            </Text>
          </Box>
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {formatSkipValue(skipForward)}
            </Text>
            <Icon icon="lucide:chevron-right" width={16} color="gray" />
          </Group>
        </Group>
      </UnstyledButton>

      <Divider my="xs" />

      {/* Mini Player Skip Times */}
      <Text size="sm" fw={500} c="dimmed">
        Mini Player
      </Text>

      <UnstyledButton onClick={() => setShowMiniBackwardModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="sm" fw={500}>
              Skip Backward
            </Text>
            <Text size="xs" c="dimmed">
              Rewind button duration
            </Text>
          </Box>
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {formatSkipValue(miniSkipBackward)}
            </Text>
            <Icon icon="lucide:chevron-right" width={16} color="gray" />
          </Group>
        </Group>
      </UnstyledButton>

      <UnstyledButton onClick={() => setShowMiniForwardModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="sm" fw={500}>
              Skip Forward
            </Text>
            <Text size="xs" c="dimmed">
              Fast-forward button duration
            </Text>
          </Box>
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {formatSkipValue(miniSkipForward)}
            </Text>
            <Icon icon="lucide:chevron-right" width={16} color="gray" />
          </Group>
        </Group>
      </UnstyledButton>

      <Divider my="xs" />

      {/* Display Options */}
      <Text size="sm" fw={500} c="dimmed">
        Display Options
      </Text>

      <Switch
        label="Show chapter progress"
        description="Display progress within current chapter"
        checked={showChapterProgress}
        onChange={(e) => setShowChapterProgress(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        label="Show total progress"
        description="Display overall book progress"
        checked={showTotalProgress}
        onChange={(e) => setShowTotalProgress(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        label="Show current chapter"
        description="Display chapter name in player"
        checked={showCurrentChapter}
        onChange={(e) => setShowCurrentChapter(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        label="Show title"
        description="Display book title in player"
        checked={showTitle}
        onChange={(e) => setShowTitle(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        label="Show author"
        description="Display author name in player"
        checked={showAuthor}
        onChange={(e) => setShowAuthor(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Divider my="xs" />

      <Switch
        label="Hide secondary controls"
        description="Move speed, timer, chapters, bookmark to menu"
        checked={hideSecondaryControls}
        onChange={(e) => setHideSecondaryControls(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      {/* Skip Backward Modal */}
      <Modal
        opened={showBackwardModal}
        onClose={() => setShowBackwardModal(false)}
        title="Skip Backward"
        centered
        size="xs"
      >
        <Stack gap="xs">
          <Button
            variant={skipBackward === null ? "filled" : "subtle"}
            onClick={() => {
              setSkipBackward(null);
              setShowBackwardModal(false);
            }}
            fullWidth
            justify="start"
          >
            None
          </Button>
          {SKIP_VALUES.map((value) => (
            <Button
              key={value}
              variant={skipBackward === value ? "filled" : "subtle"}
              onClick={() => {
                setSkipBackward(value);
                setShowBackwardModal(false);
              }}
              fullWidth
              justify="start"
            >
              {value} seconds
            </Button>
          ))}
        </Stack>
      </Modal>

      {/* Skip Forward Modal */}
      <Modal
        opened={showForwardModal}
        onClose={() => setShowForwardModal(false)}
        title="Skip Forward"
        centered
        size="xs"
      >
        <Stack gap="xs">
          <Button
            variant={skipForward === null ? "filled" : "subtle"}
            onClick={() => {
              setSkipForward(null);
              setShowForwardModal(false);
            }}
            fullWidth
            justify="start"
          >
            None
          </Button>
          {SKIP_VALUES.map((value) => (
            <Button
              key={value}
              variant={skipForward === value ? "filled" : "subtle"}
              onClick={() => {
                setSkipForward(value);
                setShowForwardModal(false);
              }}
              fullWidth
              justify="start"
            >
              {value} seconds
            </Button>
          ))}
        </Stack>
      </Modal>

      {/* Mini Skip Backward Modal */}
      <Modal
        opened={showMiniBackwardModal}
        onClose={() => setShowMiniBackwardModal(false)}
        title="Mini Player - Skip Backward"
        centered
        size="xs"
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

      {/* Mini Skip Forward Modal */}
      <Modal
        opened={showMiniForwardModal}
        onClose={() => setShowMiniForwardModal(false)}
        title="Mini Player - Skip Forward"
        centered
        size="xs"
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
    </Stack>
  );
}

export default function SettingsPage() {
  const { token, username, serverUrl, reset } = useSession();
  const { openLogin } = useAuthModal();

  const isAuthenticated = !!token;

  // Ping server to check connectivity
  const {
    data: serverStatus,
    isLoading: isCheckingServer,
    refetch: recheckServer,
  } = useQuery({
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

  const handleLogout = () => {
    reset();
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
        <Card withBorder padding="lg">
          <Group justify="space-between" mb="md">
            <Group gap="sm">
              <Icon icon="lucide:server" width={20} />
              <Text fw={600} size="lg">
                Server Connection
              </Text>
            </Group>
            {isCheckingServer ? (
              <Badge
                color="gray"
                variant="light"
                leftSection={<Loader size={10} />}
              >
                Checking...
              </Badge>
            ) : (
              <Badge
                color={serverStatus?.online ? "green" : "red"}
                variant="light"
              >
                {serverStatus?.online ? "Server Online" : "Server Offline"}
              </Badge>
            )}
          </Group>

          <Divider mb="md" />

          {isAuthenticated ? (
            <Stack gap="md">
              <Group gap="xs">
                <Icon icon="lucide:globe" width={16} color="gray" />
                <Text size="sm" c="dimmed">
                  Server URL
                </Text>
              </Group>
              <Text size="sm" ml="xl">
                {serverUrl || "Using proxy (development mode)"}
              </Text>

              <Group gap="xs">
                <Icon icon="lucide:user" width={16} color="gray" />
                <Text size="sm" c="dimmed">
                  Username
                </Text>
              </Group>
              <Text size="sm" ml="xl">
                {username || "Unknown"}
              </Text>

              <Divider my="sm" />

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

        {/* About Section */}
        <Card withBorder padding="lg">
          <Group gap="sm" mb="md">
            <Icon icon="lucide:info" width={20} />
            <Text fw={600} size="lg">
              About
            </Text>
          </Group>

          <Divider mb="md" />

          <Stack gap="xs">
            <Group gap="xs">
              <Text size="sm" c="dimmed">
                App Name:
              </Text>
              <Text size="sm">Absolve</Text>
            </Group>
            <Group gap="xs">
              <Text size="sm" c="dimmed">
                Description:
              </Text>
              <Text size="sm">Audiobookshelf client</Text>
            </Group>
          </Stack>
        </Card>

        {/* Player Settings Section */}
        <Card withBorder padding="lg">
          <Group gap="sm" mb="md">
            <Icon icon="lucide:play-circle" width={20} />
            <Text fw={600} size="lg">
              Player Settings
            </Text>
          </Group>
          <Divider mb="md" />
          <PlayerSettings />
        </Card>
      </Stack>
    </Container>
  );
}
