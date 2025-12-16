import HorizontalBookScroll from "../../components/horizontal-book-scroll/HorizontalBookScroll.js";
import { Container } from "@mantine/core";

export default function Page() {
	return (
		<Container className="mx-auto max-w-full! px-0!">
			<HorizontalBookScroll sortField="addedAt" sortDesc={1} />
		</Container>
	);
}
