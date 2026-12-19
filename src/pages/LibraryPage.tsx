import { useCallback, useEffect, useState } from 'react';
import { BookMarked, Clock, Trash2 } from 'lucide-react';
import { deleteBookmark, fetchLibrary, saveBookmark } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { CoverArtwork } from '../components/CoverArtwork.tsx';
import { Button, EmptyState, ErrorBanner, Skeleton } from '../components/ui/Primitives.tsx';
import { formatRelativeDate } from '../lib/utils.ts';
import type { BookmarkStatus, ReadingHistoryItem, SeriesSummary } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface LibraryPageProps {
  onNavigate: (next: RouteView) => void;
}

type ShelfTab = 'all' | BookmarkStatus | 'history';

const SHELF_TABS: Array<{ id: ShelfTab; label: string }> = [
  { id: 'all', label: 'All Bookmarks' },
  { id: 'reading', label: 'Reading' },
  { id: 'plan_to_read', label: 'Plan to Read' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'completed', label: 'Completed' },
  { id: 'history', label: 'History' },
];

export function LibraryPage({ onNavigate }: LibraryPageProps) {
  const { profile, loading: authLoading, signIn } = useAuth();
  const [tab, setTab] = useState<ShelfTab>('all');
  const [bookmarks, setBookmarks] = useState<SeriesSummary[]>([]);
  const [history, setHistory] = useState<ReadingHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guestHistory, setGuestHistory] = useState<
    Array<{
      seriesSlug: string;
      seriesTitle: string;
      coverUrl: string;
      artworkKey: string;
      chapterNumber: number;
      chapterTitle: string;
      pageNumber: number;
      progressPercent: number;
      updatedAt: string;
    }>
  >([]);

  useEffect(() => {
    document.title = 'My Library — PANELVERSE';
    try {
      const raw = localStorage.getItem('panelverse_guest_progress_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, typeof guestHistory[number]>;
        setGuestHistory(
          Object.values(parsed).sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
          ),
        );
      }
    } catch {
      // ignore
    }
  }, []);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLibrary();
      setBookmarks(data.bookmarks);
      setHistory(data.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load library.');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMove = async (seriesId: number, status: BookmarkStatus) => {
    try {
      await saveBookmark(seriesId, status);
      setBookmarks((prev) =>
        prev.map((s) => (s.id === seriesId ? { ...s, userBookmarkStatus: status } : s)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update shelf.');
    }
  };

  const handleRemove = async (seriesId: number) => {
    try {
      await deleteBookmark(seriesId);
      setBookmarks((prev) => prev.filter((s) => s.id !== seriesId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove bookmark.');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          icon={<BookMarked className="h-10 w-10" />}
          title="Sign in to sync your library"
          description="Bookmark series, organize reading shelves, and pick up your exact chapter across devices."
          action={<Button onClick={() => void signIn()}>Sign in with Google</Button>}
        />

        {guestHistory.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#f4f4f7]">
              Recent Reading on This Device
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {guestHistory.map((item) => (
                <button
                  key={item.seriesSlug}
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'reader',
                      slug: item.seriesSlug,
                      chapterNumber: item.chapterNumber,
                    })
                  }
                  className="flex items-center gap-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-3 text-left transition-colors hover:bg-[#22222b]"
                >
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg">
                    <CoverArtwork
                      src={item.coverUrl}
                      alt={item.seriesTitle}
                      title={item.seriesTitle}
                      artworkKey={item.artworkKey}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-semibold text-[#f4f4f7]">
                      {item.seriesTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[#8f8fa3] tabular-nums">
                      Ch. {item.chapterNumber} · {item.progressPercent}%
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const filteredBookmarks =
    tab === 'all' ? bookmarks : bookmarks.filter((b) => b.userBookmarkStatus === tab);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4f4f7]">
          My Library
        </h1>
        <p className="text-sm text-[#8f8fa3]">
          Organize bookmarked titles and track your synced reading history.
        </p>
      </header>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
        {SHELF_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-[#8b5cf6] text-white'
                : 'bg-[#19191f] text-[#a1a1b0] hover:bg-[#22222b] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : tab === 'history' ? (
        history.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-10 w-10" />}
            title="No reading history yet"
            description="Open any chapter in PANELVERSE and your progress will save automatically."
            action={
              <Button variant="secondary" onClick={() => onNavigate({ name: 'discover' })}>
                Browse Series
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#19191f]/70">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'reader',
                      slug: item.seriesSlug,
                      chapterNumber: item.chapterNumber,
                    })
                  }
                  className="flex min-w-0 flex-1 items-center gap-4 text-left"
                >
                  <div className="h-16 w-12 shrink-0 overflow-hidden rounded-md bg-[#101014]">
                    <CoverArtwork
                      src={item.coverUrl}
                      alt={item.seriesTitle}
                      title={item.seriesTitle}
                      artworkKey={item.artworkKey}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-[#f4f4f7] hover:text-[#a78bfa]">
                      {item.seriesTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[#8f8fa3] tabular-nums">
                      Ch. {item.chapterNumber}: {item.chapterTitle} · Page {item.pageNumber} ·{' '}
                      {item.progressPercent}%
                    </p>
                  </div>
                </button>
                <span className="text-xs text-[#717182]">{formatRelativeDate(item.updatedAt)}</span>
              </div>
            ))}
          </div>
        )
      ) : filteredBookmarks.length === 0 ? (
        <EmptyState
          icon={<BookMarked className="h-10 w-10" />}
          title="No series on this shelf"
          description="Bookmark any title from its series page to organize your personal reading queue."
          action={
            <Button variant="secondary" onClick={() => onNavigate({ name: 'discover' })}>
              Discover Titles
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredBookmarks.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-3.5"
            >
              <button
                type="button"
                onClick={() => onNavigate({ name: 'series', slug: item.slug })}
                className="h-24 w-[68px] shrink-0 overflow-hidden rounded-lg bg-[#101014]"
              >
                <CoverArtwork
                  src={item.coverUrl}
                  alt={item.title}
                  title={item.title}
                  artworkKey={item.artworkKey}
                />
              </button>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'series', slug: item.slug })}
                    className="truncate font-display text-base font-semibold text-[#f4f4f7] hover:text-[#a78bfa]"
                  >
                    {item.title}
                  </button>
                  <p className="text-xs text-[#8f8fa3] tabular-nums">
                    {item.format} · {item.chapterCount} ch.
                    {item.userProgress ? ` · At Ch. ${item.userProgress.chapterNumber}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Change shelf for ${item.title}`}
                    value={item.userBookmarkStatus ?? 'reading'}
                    onChange={(e) => void handleMove(item.id, e.target.value as BookmarkStatus)}
                    className="h-8 rounded-md border border-white/10 bg-[#101014] px-2 text-xs text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
                  >
                    <option value="reading">Reading</option>
                    <option value="plan_to_read">Plan to Read</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onNavigate({
                        name: 'reader',
                        slug: item.slug,
                        chapterNumber: item.userProgress?.chapterNumber ?? 1,
                      })
                    }
                  >
                    Read
                  </Button>
                  <button
                    type="button"
                    onClick={() => void handleRemove(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="ml-auto rounded-lg p-1.5 text-[#717182] transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
