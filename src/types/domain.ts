export type SeriesFormat = 'Webtoon' | 'Manhwa' | 'Manga' | 'Manhua';
export type SeriesStatus = 'Ongoing' | 'Completed' | 'Hiatus';
export type BookmarkStatus = 'reading' | 'completed' | 'plan_to_read' | 'on_hold';
export type ReaderTheme = 'dark' | 'light';
export type ReaderMode = 'vertical' | 'single' | 'double';

export interface GenreItem {
  id: number;
  name: string;
  slug: string;
  description: string;
  seriesCount?: number;
}

export interface SeriesSummary {
  id: number;
  slug: string;
  title: string;
  altTitles: string;
  author: string;
  artist: string;
  synopsis: string;
  format: SeriesFormat;
  status: SeriesStatus;
  coverUrl: string;
  bannerUrl: string;
  artworkKey: string;
  tags: string[];
  releaseYear: number;
  viewsCount: number;
  isFeatured: boolean;
  isEditorsPick: boolean;
  isTrending: boolean;
  isNewRelease: boolean;
  isPublished: boolean;
  genres: GenreItem[];
  chapterCount: number;
  latestChapterNumber: number | null;
  latestChapterTitle: string | null;
  latestChapterAt: string | null;
  avgRating: number;
  ratingCount: number;
  bookmarkCount: number;
  userBookmarkStatus: BookmarkStatus | null;
  userProgress: {
    chapterId: number;
    chapterNumber: number;
    pageNumber: number;
    progressPercent: number;
    completed: boolean;
    updatedAt: string;
  } | null;
  updatedAt: string;
}

export interface ChapterSummary {
  id: number;
  seriesId: number;
  chapterNumber: number;
  title: string;
  notes: string;
  isPublished: boolean;
  pageCount: number;
  publishedAt: string;
}

export interface ComicPage {
  id: number;
  chapterId: number;
  pageNumber: number;
  imageUrl: string;
  panelTitle: string;
  caption: string;
  dialogue: string;
  sfx: string;
  sceneTheme: string;
  layoutVariant: string;
}

export interface RatingItem {
  id: number;
  userId: number;
  username: string;
  avatarUrl: string;
  score: number;
  review: string;
  createdAt: string;
}

export interface CommentItem {
  id: number;
  userId: number;
  seriesId: number;
  seriesTitle?: string;
  chapterId: number | null;
  username: string;
  avatarUrl: string;
  body: string;
  isFlagged: boolean;
  isHidden: boolean;
  createdAt: string;
}

export interface SeriesDetail extends SeriesSummary {
  chapters: ChapterSummary[];
  reviews: RatingItem[];
  userRating: { score: number; review: string } | null;
  comments: CommentItem[];
}

export interface ReaderChapterPayload {
  series: {
    id: number;
    slug: string;
    title: string;
    author: string;
    artist: string;
    format: SeriesFormat;
    coverUrl: string;
    artworkKey: string;
  };
  chapter: ChapterSummary;
  pages: ComicPage[];
  allChapters: ChapterSummary[];
  prevChapter: { id: number; chapterNumber: number; title: string } | null;
  nextChapter: { id: number; chapterNumber: number; title: string } | null;
  savedProgress: {
    pageNumber: number;
    progressPercent: number;
    completed: boolean;
  } | null;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  username: string;
  bio: string;
  avatarUrl: string;
  favouriteGenres: string[];
  role: 'reader' | 'admin';
  readerTheme: ReaderTheme;
  readerMode: ReaderMode;
  readerWidth: number;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  seriesId: number | null;
  seriesSlug: string | null;
  chapterId: number | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReadingHistoryItem {
  id: number;
  seriesId: number;
  seriesSlug: string;
  seriesTitle: string;
  coverUrl: string;
  artworkKey: string;
  format: SeriesFormat;
  chapterId: number;
  chapterNumber: number;
  chapterTitle: string;
  pageNumber: number;
  progressPercent: number;
  completed: boolean;
  updatedAt: string;
}

export interface HomePayload {
  featured: SeriesSummary | null;
  trending: SeriesSummary[];
  popularManhwa: SeriesSummary[];
  recentlyUpdated: SeriesSummary[];
  newReleases: SeriesSummary[];
  editorsPicks: SeriesSummary[];
  continueReading: ReadingHistoryItem[];
  recommended: SeriesSummary[];
  genres: GenreItem[];
}

export interface AdminDashboardStats {
  totalSeries: number;
  publishedSeries: number;
  totalChapters: number;
  totalPages: number;
  totalUsers: number;
  totalComments: number;
  flaggedComments: number;
  totalBookmarks: number;
}
