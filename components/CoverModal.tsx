import { Icon } from "@iconify/react";
import { Modal, Image, Box, ActionIcon } from "@mantine/core";
import { useImageUrl } from "../utils/imageUrl";

interface CoverModalProps {
  opened: boolean;
  onClose: () => void;
  coverUrl?: string;
  title?: string;
}

export function CoverModal({
  opened,
  onClose,
  coverUrl,
  title,
}: CoverModalProps) {
  const buildImageUrl = useImageUrl();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      padding={0}
      styles={{
        body: {
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        },
      }}
    >
      <Box
        onClick={onClose}
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1000,
          backgroundColor: "rgba(0,0,0,0)",
        }}
      >
        {/* <ActionIcon
          onClick={onClose}
          variant="transparent"
          size="xl"
          radius="xl"
          style={{
            position: "absolute",
            zIndex: 1000,
            top: "var(--mantine-spacing-md)",
            right: "var(--mantine-spacing-md)",
          }}
          aria-label="Close"
          title="Close"
        >
          <Icon icon="lucide:x" width={16} />
        </ActionIcon> */}
        <Image
          src={coverUrl ? buildImageUrl(coverUrl) : undefined}
          alt={title || "Cover"}
          fallbackSrc="https://placehold.co/600x600?text=♪"
          fit="contain"
          style={{
            height: "100%",
            width: "100%",
            objectFit: "contain",
            objectPosition: "center",
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
        />
      </Box>
    </Modal>
  );
}
