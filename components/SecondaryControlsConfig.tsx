import { Stack, Text, Group, Checkbox } from "@mantine/core";
import { Icon } from "@iconify/react";

export type SecondaryControlType = "speed" | "timer" | "chapters" | "bookmark";

export interface SecondaryControl {
	id: SecondaryControlType;
	label: string;
	icon: string;
}

const ALL_CONTROLS: SecondaryControl[] = [
	{ id: "speed", label: "Playback Speed", icon: "lucide:gauge" },
	{ id: "timer", label: "Sleep Timer", icon: "lucide:timer" },
	{ id: "chapters", label: "Chapters", icon: "lucide:list" },
	{ id: "bookmark", label: "Bookmark", icon: "lucide:bookmark" },
];

interface SecondaryControlsConfigProps {
	onScreenControls: SecondaryControlType[];
	menuControls: SecondaryControlType[];
	onChange: (
		onScreen: SecondaryControlType[],
		menu: SecondaryControlType[],
	) => void;
}

export function SecondaryControlsConfig({
	onScreenControls,
	menuControls,
	onChange,
}: SecondaryControlsConfigProps) {
	const handleToggle = (controlId: SecondaryControlType, checked: boolean) => {
		if (checked) {
			// Add to on-screen, remove from menu if present
			const newOnScreen = onScreenControls.includes(controlId)
				? onScreenControls
				: [...onScreenControls, controlId];
			const newMenu = menuControls.filter((id) => id !== controlId);
			onChange(newOnScreen, newMenu);
		} else {
			// Remove from on-screen, add to menu if not present
			const newOnScreen = onScreenControls.filter((id) => id !== controlId);
			const newMenu = menuControls.includes(controlId)
				? menuControls
				: [...menuControls, controlId];
			onChange(newOnScreen, newMenu);
		}
	};

	return (
		<Stack gap="md">
			{ALL_CONTROLS.map((control) => {
				const isOnScreen = onScreenControls.includes(control.id);

				return (
					<Group key={control.id} justify="space-between" align="center">
						<Group gap="sm">
							<Icon icon={control.icon} width={20} />
							<Text size="sm" fw={500}>
								{control.label}
							</Text>
						</Group>
						<Checkbox
							checked={isOnScreen}
							onChange={(e) =>
								handleToggle(control.id, e.currentTarget.checked)
							}
						/>
					</Group>
				);
			})}
		</Stack>
	);
}
