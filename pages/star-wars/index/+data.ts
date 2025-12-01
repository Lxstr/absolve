// https://vike.dev/data

import { useConfig } from "vike-react/useConfig";

// Hardcoded credentials - TODO: move to environment variables
const SERVER_IP = "http://192.168.4.109:3333/audiobookshelf"; // Change this to your server IP
const USERNAME = "lex"; // Change this to your username
const PASSWORD = "miniml888"; // Change this to your password
const LIBRARY_ID = "9535b62f-0c2f-429b-8cc6-fe4160c91281"; // Change this to your library ID

export type Book = {
  id: string;
  title: string;
  author?: string;
  publishedYear?: string;
};

export type Data = Awaited<ReturnType<typeof data>> & {
  error?: string;
};

async function authenticate(serverAddress: string, username: string, password: string): Promise<string> {
  const loginUrl = `${serverAddress}/login`;
  console.log("[Audiobookshelf] Attempting to authenticate to:", loginUrl);
  
  try {
    const response = await fetch(loginUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-return-tokens": "true",
      },
      body: JSON.stringify({ username, password }),
    });

    console.log("[Audiobookshelf] Login response status:", response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Audiobookshelf] Authentication failed:", response.status, errorText);
      throw new Error(`Authentication failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const token = data.user?.accessToken || data.user?.token || null;
    
    if (!token) {
      console.error("[Audiobookshelf] No token in response:", data);
      throw new Error("No token received from server");
    }
    
    console.log("[Audiobookshelf] Authentication successful");
    return token;
  } catch (error) {
    console.error("[Audiobookshelf] Error authenticating:", error);
    throw error;
  }
}

async function fetchBooks(serverAddress: string, libraryId: string, token: string): Promise<Book[]> {
  const booksUrl = `${serverAddress}/api/libraries/${libraryId}/items?limit=50&minified=1`;
  console.log("[Audiobookshelf] Fetching books from:", booksUrl);
  
  try {
    const response = await fetch(booksUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    console.log("[Audiobookshelf] Books response status:", response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Audiobookshelf] Failed to fetch books:", response.status, errorText);
      throw new Error(`Failed to fetch books: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log("[Audiobookshelf] Received data:", data);
    
    const items = data.items || data || [];
    console.log("[Audiobookshelf] Number of items:", items.length);

    // Sort by most recently added/modified
    type LibraryItem = {
      id: string;
      addedAt?: string;
      updatedAt?: string;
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
    
    const sortedItems = items
      .sort((a: LibraryItem, b: LibraryItem) => {
        const aTime = new Date(a.addedAt || a.updatedAt || 0).getTime();
        const bTime = new Date(b.addedAt || b.updatedAt || 0).getTime();
        return bTime - aTime;
      })
      .slice(0, 20); // Get 20 most recent

    const books = sortedItems.map((item: LibraryItem) => ({
      id: item.id,
      title: item.media?.metadata?.title || item.title || "Unknown Title",
      author: item.media?.metadata?.authorName || item.media?.metadata?.authors?.[0]?.name,
      publishedYear: item.media?.metadata?.publishedYear,
    }));
    
    console.log("[Audiobookshelf] Processed books:", books.length);
    return books;
  } catch (error) {
    console.error("[Audiobookshelf] Error fetching books:", error);
    throw error;
  }
}

export async function data() {
  const config = useConfig();

  try {
    console.log("[Audiobookshelf] Starting data fetch...");
    console.log("[Audiobookshelf] Server:", SERVER_IP);
    console.log("[Audiobookshelf] Library ID:", LIBRARY_ID);

    // Authenticate first
    const token = await authenticate(SERVER_IP, USERNAME, PASSWORD);
    
    // Fetch books
    const books = await fetchBooks(SERVER_IP, LIBRARY_ID, token);

    config({
      title: `${books.length} Recent Books`,
    });

    console.log("[Audiobookshelf] Successfully fetched", books.length, "books");
    return { books };
  } catch (error) {
    console.error("[Audiobookshelf] Fatal error in data():", error);
    config({
      title: "Error loading books",
    });
    // Return empty array but log the error
    return { books: [], error: error instanceof Error ? error.message : String(error) };
  }
}
