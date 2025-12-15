// Client-side only - no server-side data fetching
export type Chapter = {
  title: string;
  start: number;
  end: number;
};

export type BookDetails = {
  id: string;
  updatedAt?: string;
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

