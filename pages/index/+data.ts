// Client-side only - no server-side data fetching
export type Book = {
  id: string;
  title: string;
  author?: string;
  publishedYear?: string;
  coverUrl?: string;
  updatedAt?: string;
};

export type Data = {
  books: Book[];
  total: number;
  hasMore: boolean;
  error?: string;
};

// Empty data function since we're doing everything client-side
export async function data() {
  return {
    books: [],
    total: 0,
    hasMore: false,
  };
}
