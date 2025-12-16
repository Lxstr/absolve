import HorizontalBookScroll from "../../components/horizontal-book-scroll/HorizontalBookScroll.js";
import { Container } from "@mantine/core";

const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

export default function Page() {
	return (
		<Container className="mx-auto max-w-full! px-0!">
			<HorizontalBookScroll
				endpoint="me/items-in-progress"
				sortField="progressLastUpdate"
				selection="libraryItems"
				sortDesc={1}
				title="Continue listening"
			/>
			<HorizontalBookScroll
				endpoint={`libraries/${LIBRARY_ID}/items`}
				sortField="addedAt"
				selection="results"
				sortDesc={1}
				title="Recently added"
			/>
		</Container>
	);
}
