// Client-side only - no server-side data fetching
export type Chapter = {
  title: string;
  start: number;
  end: number;
};

export type BookDetails = {
  id: string;
  title: string;
  subtitle?: string;
  author?: string;
  authors?: Array<{ name?: string }>;
  publishedYear?: string;
  description?: string;
  coverUrl?: string;
  duration?: number;
  size?: number;
  genres?: string[];
  tags?: string[];
  narrator?: string;
  narrators?: string[];
  series?: string;
  seriesNumber?: string;
  publisher?: string;
  language?: string;
  chapters?: Chapter[];
};

export type Data = {
  book?: BookDetails;
  error?: string;
};

// Empty data function since we're doing everything client-side
export async function data() {
  return {
    book: undefined,
  };
}

