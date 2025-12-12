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

