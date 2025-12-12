// https://vike.dev/Head

import { ColorSchemeScript } from "@mantine/core";
import logoUrl from "../assets/logo.svg";
import { HideBordersScript } from "../components/HideBordersScript";
import { ShowCardsScript } from "../components/ShowCardsScript";
import { FontFamilyScript } from "../components/FontFamilyScript";

export function Head() {
	return (
		<>
			<link rel="icon" href={logoUrl} />
			<link rel="preconnect" href="https://fonts.googleapis.com" />
			<link
				rel="preconnect"
				href="https://fonts.gstatic.com"
				crossOrigin="anonymous"
			/>
			<link
				href="https://fonts.googleapis.com/css2?family=Source+Sans+Pro:ital,wght@0,200;0,300;0,400;0,600;0,700;0,900;1,200;1,300;1,400;1,600;1,700;1,900&display=swap"
				rel="stylesheet"
			/>
			<link
				href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap"
				rel="stylesheet"
			/>
			<meta
				name="viewport"
				content="viewport-fit=cover, width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no"
			/>
			<ColorSchemeScript />
			<HideBordersScript />
			<ShowCardsScript />
			<FontFamilyScript />
		</>
	);
}
