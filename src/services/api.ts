import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import type {
  AdminDashboardStats,
  BookmarkStatus,
  ChapterSummary,
  CommentItem,
  GenreItem,
  HomePayload,
  NotificationItem,
  ReaderChapterPayload,
  ReaderMode,
  ReaderTheme,
  ReadingHistoryItem,
  SeriesDetail,
  SeriesFormat,
  SeriesStatus,
  SeriesSummary,
  UserProfile,
} from '../types/domain.ts';

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody && typeof errBody.error === 'string') {
        message = errBody.error;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchHome(): Promise<HomePayload> {
  const res = await optionalAuthFetch('/api/home');
  return handleJson<HomePayload>(res);
}

export async function fetchGenres(): Promise<GenreItem[]> {
  const res = await fetch('/api/genres');
  const data = await handleJson<{ genres: GenreItem[] }>(res);
  return data.genres;
}

export interface DiscoverFilters {
  q?: string;
  genre?: string;
  format?: string;
  status?: string;
  sort?: 'trending' | 'popular' | 'latest' | 'rating' | 'title';
  page?: number;
  limit?: number;
}

export async function fetchSeriesCatalog(filters: DiscoverFilters = {}): Promise<{
  items: SeriesSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.genre && filters.genre !== 'all') params.set('genre', filters.genre);
  if (filters.format && filters.format !== 'all') params.set('format', filters.format);
  if (filters.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));

  const res = await optionalAuthFetch(`/api/series?${params.toString()}`);
  return handleJson(res);
}

export async function fetchSeriesDetail(slug: string): Promise<SeriesDetail> {
  const res = await optionalAuthFetch(`/api/series/${encodeURIComponent(slug)}`);
  const data = await handleJson<{ series: SeriesDetail }>(res);
  return data.series;
}

export async function fetchReaderChapter(
  slug: string,
  chapterNumber: number,
): Promise<ReaderChapterPayload> {
  const res = await optionalAuthFetch(
    `/api/reader/${encodeURIComponent(slug)}/${encodeURIComponent(String(chapterNumber))}`,
  );
  return handleJson<ReaderChapterPayload>(res);
}

export async function fetchMe(): Promise<{
  user: UserProfile;
  stats: {
    totalBookmarks: number;
    chaptersRead: number;
    completedSeries: number;
    reviewsWritten: number;
    commentsPosted: number;
  };
  notifications: NotificationItem[];
}> {
  const res = await authFetch('/api/me');
  return handleJson(res);
}

export async function updateMe(input: {
  username?: string;
  bio?: string;
  favouriteGenres?: string[];
  readerTheme?: ReaderTheme;
  readerMode?: ReaderMode;
  readerWidth?: number;
}): Promise<UserProfile> {
  const res = await authFetch('/api/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  const data = await handleJson<{ user: UserProfile }>(res);
  return data.user;
}

export async function fetchLibrary(): Promise<{
  bookmarks: SeriesSummary[];
  history: ReadingHistoryItem[];
}> {
  const res = await authFetch('/api/library');
  return handleJson(res);
}

export async function saveBookmark(seriesId: number, listStatus: BookmarkStatus): Promise<void> {
  const res = await authFetch('/api/bookmarks', {
    method: 'PUT',
    body: JSON.stringify({ seriesId, listStatus }),
  });
  await handleJson(res);
}

export async function deleteBookmark(seriesId: number): Promise<void> {
  const res = await authFetch(`/api/bookmarks/${seriesId}`, {
    method: 'DELETE',
  });
  await handleJson(res);
}

export async function syncReadingProgress(input: {
  seriesId: number;
  chapterId: number;
  pageNumber: number;
  progressPercent: number;
  completed?: boolean;
}): Promise<void> {
  const res = await authFetch('/api/progress', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  await handleJson(res);
}

export async function submitRating(seriesId: number, score: number, review: string) {
  const res = await authFetch('/api/ratings', {
    method: 'PUT',
    body: JSON.stringify({ seriesId, score, review }),
  });
  return handleJson<{ rating: { id: number; score: number; review: string; username: string; avatarUrl: string; userId: number; createdAt: string } }>(res);
}

export async function postComment(seriesId: number, body: string, chapterId?: number | null) {
  const res = await authFetch('/api/comments', {
    method: 'POST',
    body: JSON.stringify({ seriesId, body, chapterId: chapterId ?? null }),
  });
  const data = await handleJson<{ comment: CommentItem }>(res);
  return data.comment;
}

export async function flagCommentById(commentId: number): Promise<void> {
  const res = await authFetch(`/api/comments/${commentId}/flag`, {
    method: 'POST',
  });
  await handleJson(res);
}

export async function markAllNotificationsRead(): Promise<void> {
  const res = await authFetch('/api/notifications/read', {
    method: 'POST',
  });
  await handleJson(res);
}

// Admin API
export interface AdminOverviewPayload {
  stats: AdminDashboardStats;
  series: SeriesSummary[];
  genres: GenreItem[];
  users: Array<{ id: number; uid: string; email: string; username: string; role: string; createdAt: string }>;
  comments: CommentItem[];
}

export async function fetchAdminOverview(): Promise<AdminOverviewPayload> {
  const res = await authFetch('/api/admin/overview');
  return handleJson<AdminOverviewPayload>(res);
}

export async function adminCreateSeriesApi(input: {
  title: string;
  altTitles?: string;
  author: string;
  artist: string;
  synopsis: string;
  format: SeriesFormat;
  status: SeriesStatus;
  coverUrl?: string;
  bannerUrl?: string;
  artworkKey?: string;
  tags?: string;
  isTrending?: boolean;
  isEditorsPick?: boolean;
  isPublished?: boolean;
  genreIds?: number[];
}): Promise<SeriesSummary> {
  const res = await authFetch('/api/admin/series', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const data = await handleJson<{ series: SeriesSummary }>(res);
  return data.series;
}

export async function adminUpdateSeriesApi(
  seriesId: number,
  input: Record<string, unknown>,
): Promise<SeriesSummary> {
  const res = await authFetch(`/api/admin/series/${seriesId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  const data = await handleJson<{ series: SeriesSummary }>(res);
  return data.series;
}

export async function adminDeleteSeriesApi(seriesId: number): Promise<void> {
  const res = await authFetch(`/api/admin/series/${seriesId}`, { method: 'DELETE' });
  await handleJson(res);
}

export async function adminFetchChapters(seriesId: number): Promise<ChapterSummary[]> {
  const res = await authFetch(`/api/admin/series/${seriesId}/chapters`);
  const data = await handleJson<{ chapters: ChapterSummary[] }>(res);
  return data.chapters;
}

export async function adminCreateChapterApi(input: {
  seriesId: number;
  chapterNumber: number;
  title: string;
  notes?: string;
  isPublished?: boolean;
}) {
  const res = await authFetch('/api/admin/chapters', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleJson(res);
}

export async function adminAddPageApi(input: {
  chapterId: number;
  pageNumber: number;
  imageUrl?: string;
  panelTitle?: string;
  caption?: string;
  dialogue?: string;
  sfx?: string;
  sceneTheme?: string;
  layoutVariant?: 'full' | 'split' | 'wide' | 'dramatic';
}) {
  const res = await authFetch('/api/admin/pages', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return handleJson(res);
}

export async function adminCreateGenreApi(name: string, description: string) {
  const res = await authFetch('/api/admin/genres', {
    method: 'POST',
    body: JSON.stringify({ name, description }),
  });
  return handleJson(res);
}

export async function adminDeleteGenreApi(genreId: number): Promise<void> {
  const res = await authFetch(`/api/admin/genres/${genreId}`, { method: 'DELETE' });
  await handleJson(res);
}

export async function adminUpdateUserRoleApi(userId: number, role: 'reader' | 'admin') {
  const res = await authFetch(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
  return handleJson(res);
}

export async function adminModerateCommentApi(
  commentId: number,
  action: 'hide' | 'restore' | 'delete' | 'unflag',
) {
  const res = await authFetch(`/api/admin/comments/${commentId}`, {
    method: 'PATCH',
    body: JSON.stringify({ action }),
  });
  return handleJson(res);
}
