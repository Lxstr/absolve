// Client-side only - no server-side data fetching
export type Book = {
  id: string;
  title: string;
  author?: string;
  publishedYear?: string;
  coverUrl?: string;
  updatedAt?: string;
  userMediaProgress?: UserMediaProgress;
  isCollapsedSeries?: boolean;
  numBooks?: number;
};

export type UserMediaProgress = {
  id: string;
  libraryItemId: string;
  episodeId: string | null;
  duration: number;
  progress: number;
  currentTime: number;
  isFinished: boolean;
  hideFromContinueListening?: boolean;
  lastUpdate: number;
  startedAt: number;
  finishedAt: number | null;
};

export type Data = {
  books: Book[];
  total: number;
  hasMore: boolean;
  error?: string;
};

// Expanded Library Item types
export type FileMetadata = {
  filename: string;
  ext: string;
  path: string;
  relPath: string;
  size: number;
  mtimeMs: number;
  ctimeMs: number;
  birthtimeMs: number;
};

export type Author = {
  id: string;
  asin: string | null;
  name: string;
  description: string | null;
  imagePath: string | null;
  addedAt: number;
  updatedAt: number;
};

export type Series = {
  id: string;
  name: string;
  sequence: string;
};

export type BookMetadata = {
  title: string;
  titleIgnorePrefix: string;
  subtitle: string | null;
  authors: Author[];
  narrators: string[];
  series: Series[];
  genres: string[];
  publishedYear: string | null;
  publishedDate: string | null;
  publisher: string | null;
  description: string | null;
  isbn: string | null;
  asin: string | null;
  language: string | null;
  explicit: boolean;
  authorName: string;
  authorNameLF: string;
  narratorName: string;
  seriesName: string;
};

export type AudioFileMetaTags = {
  tagAlbum?: string;
  tagArtist?: string;
  tagGenre?: string;
  tagTitle?: string;
  tagTrack?: string;
  tagAlbumArtist?: string;
  tagComposer?: string;
};

export type AudioFile = {
  index: number;
  ino: string;
  metadata: FileMetadata;
  addedAt: number;
  updatedAt: number;
  trackNumFromMeta: number | null;
  discNumFromMeta: number | null;
  trackNumFromFilename: number | null;
  discNumFromFilename: number | null;
  manuallyVerified: boolean;
  exclude: boolean;
  error: string | null;
  format: string;
  duration: number;
  bitRate: number;
  language: string | null;
  codec: string;
  timeBase: string;
  channels: number;
  channelLayout: string;
  chapters: unknown[];
  embeddedCoverArt: unknown | null;
  metaTags: AudioFileMetaTags;
  mimeType: string;
};

export type Chapter = {
  id: number;
  start: number;
  end: number;
  title: string;
};

export type Track = {
  index: number;
  startOffset: number;
  duration: number;
  title: string;
  contentUrl: string;
  mimeType: string;
  metadata: FileMetadata;
};

export type BookMedia = {
  libraryItemId: string;
  metadata: BookMetadata;
  coverPath: string;
  tags: string[];
  audioFiles: AudioFile[];
  chapters: Chapter[];
  duration: number;
  size: number;
  tracks: Track[];
  ebookFile: unknown | null;
};

export type LibraryFile = {
  ino: string;
  metadata: FileMetadata;
  addedAt: number;
  updatedAt: number;
  fileType: string;
};

export type LibraryItemExpanded = {
  id: string;
  ino: string;
  libraryId: string;
  folderId: string;
  path: string;
  relPath: string;
  isFile: boolean;
  mtimeMs: number;
  ctimeMs: number;
  birthtimeMs: number;
  addedAt: number;
  updatedAt: number;
  lastScan: number;
  scanVersion: string;
  isMissing: boolean;
  isInvalid: boolean;
  mediaType: string;
  media: BookMedia;
  libraryFiles: LibraryFile[];
  size: number;
  userMediaProgress: UserMediaProgress;
  rssFeedUrl: string | null;
};

