import {
  usePlayerPreferences,
  SKIP_VALUES,
  formatSkipValue,
} from "@/utils/preferences";
import {
  Switch,
  Text,
  Divider,
  Stack,
  Modal,
  Button,
  UnstyledButton,
  Group,
  Box,
  Select,
} from "@mantine/core";
import { useState } from "react";
import { Icon } from "@iconify/react";
import { SecondaryControlsConfig } from "./SecondaryControlsConfig";

function PlayerSettings() {
  const {
    showChapterProgress,
    showTotalProgress,
    showCurrentChapter,
    showPlayerTitle,
    setShowPlayerTitle,
    showPlayerAuthor,
    setShowPlayerAuthor,
    showNextPreviousButtons,
    setShowNextPreviousButtons,
    setShowChapterProgress,
    setShowTotalProgress,
    setShowCurrentChapter,
    setSkipBackward,
    setSkipForward,
    setSecondaryControlsOnScreen,
    setSecondaryControlsInMenu,
    secondaryControlsOnScreen,
    secondaryControlsInMenu,
    skipBackward,
    skipForward,
  } = usePlayerPreferences();


  const [showBackwardModal, setShowBackwardModal] = useState(false);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const [showSecondaryControlsModal, setShowSecondaryControlsModal] =
    useState(false);

  return (
    <Stack gap="md">
      <UnstyledButton onClick={() => setShowSecondaryControlsModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="md" fw={500}>
              Configure secondary controls
            </Text>
          </Box>
          <Icon icon="lucide:chevron-right" width={16} color="gray" />
        </Group>
      </UnstyledButton>
      <UnstyledButton onClick={() => setShowBackwardModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="md" fw={500}>
              Skip Backward
            </Text>
            {/* <Text size="md" c="dimmed">
							Rewind button duration
						</Text> */}
          </Box>
          <Group gap="xs">
            <Text size="md" c="dimmed">
              {formatSkipValue(skipBackward)}
            </Text>
            <Icon icon="lucide:chevron-right" width={16} color="gray" />
          </Group>
        </Group>
      </UnstyledButton>

      <UnstyledButton onClick={() => setShowForwardModal(true)}>
        <Group justify="space-between">
          <Box>
            <Text size="md" fw={500}>
              Skip Forward
            </Text>
            {/* <Text size="md" c="dimmed">
							Fast-forward button duration
						</Text> */}
          </Box>
          <Group gap="xs">
            <Text size="md" c="dimmed">
              {formatSkipValue(skipForward)}
            </Text>
            <Icon icon="lucide:chevron-right" width={16} color="gray" />
          </Group>
        </Group>
      </UnstyledButton>
      <Switch
        withThumbIndicator={false}
        label="Show previous/next buttons"
        checked={
          showNextPreviousButtons
        }
        onChange={(e) => {
          setShowNextPreviousButtons(e.currentTarget.checked);
        }}
        labelPosition="left"
        size="md"
        styles={{ body: { justifyContent: "space-between" } }}
      />
      <Switch
        withThumbIndicator={false}
        label="Show chapter progress"
        // description="Display progress within current chapter"
        checked={showChapterProgress}
        onChange={(e) => setShowChapterProgress(e.currentTarget.checked)}
        labelPosition="left"
        size="md"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        withThumbIndicator={false}
        label="Show total progress"
        // description="Display overall book progress"
        checked={showTotalProgress}
        onChange={(e) => setShowTotalProgress(e.currentTarget.checked)}
        labelPosition="left"
        size="md"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        withThumbIndicator={false}
        label="Show current chapter"
        // description="Display chapter name in player"
        checked={showCurrentChapter}
        onChange={(e) => setShowCurrentChapter(e.currentTarget.checked)}
        labelPosition="left"
        size="md"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        withThumbIndicator={false}
        label="Show title"
        checked={showPlayerTitle}
        size="md"
        onChange={(e) => setShowPlayerTitle(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />

      <Switch
        withThumbIndicator={false}
        label="Show author"
        checked={showPlayerAuthor}
        size="md"
        onChange={(e) => setShowPlayerAuthor(e.currentTarget.checked)}
        labelPosition="left"
        styles={{ body: { justifyContent: "space-between" } }}
      />
      
      <Modal
        opened={showBackwardModal}
        onClose={() => setShowBackwardModal(false)}
        title="Skip Backward"
        centered
        size="md"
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
        size="md"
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

      {/* Secondary Controls Configuration Modal */}
      <Modal
        opened={showSecondaryControlsModal}
        onClose={() => setShowSecondaryControlsModal(false)}
        title="Configure Secondary Controls"
        centered
        size="md"
      >
        <SecondaryControlsConfig
          onScreenControls={secondaryControlsOnScreen}
          menuControls={secondaryControlsInMenu}
          onChange={(onScreen, menu) => {
            setSecondaryControlsOnScreen(onScreen);
            setSecondaryControlsInMenu(menu);
          }}
        />
      </Modal>
    </Stack>
  );
}

export default PlayerSettings;
