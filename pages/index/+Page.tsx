import HorizontalBookScroll from "../../components/horizontal-book-scroll/HorizontalBookScroll.js";
import { Container } from "@mantine/core";
import { usePullToRefresh } from "../../utils/pullToRefresh";

const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

export default function Page() {
  // Listen for pull-to-refresh and invalidate book-related queries
  usePullToRefresh([
    // Invalidate all book queries
    ["absplayer", "books"],
    ["absplayer", "personalized"],
  ]);

  return (
    <Container className="mx-auto max-w-full! px-0!">
      <HorizontalBookScroll
        endpoint="me/items-in-progress"
        sortField="progressLastUpdate"
        selection="libraryItems"
        sortDesc={1}
        title="Continue listening"
        height={200}
      />
      <HorizontalBookScroll
        mode="personalized"
        libraryId={LIBRARY_ID}
        shelfId="continue-series"
        pageSize={15}
        endpoint=""
        sortField=""
        sortDesc={0}
        title="Continue series"
      />
      <HorizontalBookScroll
        mode="personalized"
        libraryId={LIBRARY_ID}
        shelfId="listen-again"
        pageSize={15}
        endpoint=""
        sortField=""
        sortDesc={0}
        title="Listen again"
      />
      <HorizontalBookScroll
        mode="personalized"
        libraryId={LIBRARY_ID}
        shelfId="discover"
        pageSize={15}
        endpoint=""
        sortField=""
        sortDesc={0}
        title="Discover"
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
