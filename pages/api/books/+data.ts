// API route for fetching books (server-side only)
import type { PageContextServer } from "vike/types";

const SERVER_IP = "http://192.168.4.109:3333/audiobookshelf";
const USERNAME = "lex";
const PASSWORD = "miniml888";
const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281";

async function authenticate(serverAddress: string, username: string, password: string): Promise<string> {
  const loginUrl = `${serverAddress}/login`;
  
  const response = await fetch(loginUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-return-tokens": "true",
    },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    throw new Error(`Authentication failed: ${response.status}`);
  }

  const data = await response.json();
  const token = data.user?.accessToken || data.user?.token;
  
  if (!token) {
    throw new Error("No token received from server");
  }
  
  return token;
}

export async function data(pageContext: PageContextServer) {
  const page = parseInt(pageContext.urlParsed.searchAll.page?.[0] || "0", 10);
  const limit = parseInt(pageContext.urlParsed.searchAll.limit?.[0] || "10", 10);

  try {
    const token = await authenticate(SERVER_IP, USERNAME, PASSWORD);
    const booksUrl = `${SERVER_IP}/api/libraries/${LIBRARY_ID}/items?limit=${limit}&page=${page}&minified=1&sort=updatedAt&sortDesc=true`;
    
    const response = await fetch(booksUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch books: ${response.status}`);
    }

    const data = await response.json();
    const items = data.results || [];

    type LibraryItem = {
      id: string;
      media?: {
        metadata?: {
          title?: string;
          authorName?: string;
          authors?: Array<{ name?: string }>;
          publishedYear?: string;
        };
      };
      title?: string;
    };

    const books = items.map((item: LibraryItem) => ({
      id: item.id,
      title: item.media?.metadata?.title || item.title || "Unknown Title",
      author: item.media?.metadata?.authorName || item.media?.metadata?.authors?.[0]?.name,
      publishedYear: item.media?.metadata?.publishedYear,
      coverUrl: item.id ? `${SERVER_IP}/api/items/${item.id}/cover` : undefined,
    }));

    const total = data.total || 0;
    const hasMore = (page + 1) * limit < total;

    return { books, total, hasMore };
  } catch (error) {
    console.error("[API Books] Error:", error);
    return {
      books: [],
      total: 0,
      hasMore: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

