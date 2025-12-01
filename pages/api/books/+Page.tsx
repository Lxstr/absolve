// API route - returns JSON
import { useData } from "vike-react/useData";
import type { Data } from "./+data.js";
import type { PageContextServer } from "vike/types";

export default function Page(pageContext: PageContextServer) {
  const data = useData<Data>();
  
  // For API routes, we need to return the data directly
  // Vike will serialize this as JSON when accessed via fetch
  return null;
}

// Export a render function that sets headers
export async function render(pageContext: PageContextServer) {
  const data = await import("./+data.js").then((m) => m.data(pageContext));
  
  return {
    pageContext: {
      ...pageContext,
      httpResponse: {
        ...pageContext.httpResponse,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
        body: JSON.stringify(data),
      },
    },
  };
}

