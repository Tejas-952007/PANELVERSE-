import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Flag,
  MessageSquare,
  Play,
  Star,
} from 'lucide-react';
import {
  deleteBookmark,
  fetchSeriesDetail,
  flagCommentById,
  postComment,
  saveBookmark,
  submitRating,
} from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { CoverArtwork } from '../components/CoverArtwork.tsx';
import { Button, ErrorBanner, Skeleton } from '../components/ui/Primitives.tsx';
import { formatCompactNumber, formatRelativeDate } from '../lib/utils.ts';
import type { BookmarkStatus, SeriesDetail } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface SeriesDetailPageProps {
  slug: string;
  onNavigate: (next: RouteView) => void;
}

const BOOKMARK_LABELS: Array<{ value: BookmarkStatus; label: string }> = [
  { value: 'reading', label: 'Currently Reading' },
  { value: 'plan_to_read', label: 'Plan to Read' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
];

export function SeriesDetailPage({ slug, onNavigate }: SeriesDetailPageProps) {
  const { profile, signIn } = useAuth();
  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  const [ratingScore, setRatingScore] = useState<number>(9);
  const [ratingText, setRatingText] = useState('');
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingNotice, setRatingNotice] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [flaggedIds, setFlaggedIds] = useState<number[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await fetchSeriesDetail(slug);
      setSeries(detail);
      document.title = `${detail.title} — PANELVERSE`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', detail.synopsis.slice(0, 155));
      if (detail.userRating) {
        setRatingScore(detail.userRating.score);
        setRatingText(detail.userRating.review);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load series details.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleBookmarkChange = async (value: string) => {
    if (!series) return;
    if (!profile) {
      await signIn();
      return;
    }
    setBookmarkBusy(true);
    try {
      if (value === 'remove') {
        await deleteBookmark(series.id);
        setSeries({
          ...series,
          userBookmarkStatus: null,
          bookmarkCount: Math.max(0, series.bookmarkCount - 1),
        });
      } else {
        const nextStatus = value as BookmarkStatus;
        await saveBookmark(series.id, nextStatus);
        setSeries({
          ...series,
          userBookmarkStatus: nextStatus,
          bookmarkCount: series.userBookmarkStatus
            ? series.bookmarkCount
            : series.bookmarkCount + 1,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update bookmark.');
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleRatingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!series) return;
    if (!profile) {
      await signIn();
      return;
    }
    setRatingBusy(true);
    setRatingNotice(null);
    try {
      await submitRating(series.id, ratingScore, ratingText);
      setRatingNotice('Your rating and review have been saved.');
      await load();
    } catch (err) {
      setRatingNotice(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setRatingBusy(false);
    }
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!series || !commentBody.trim()) return;
    if (!profile) {
      await signIn();
      return;
    }
    setCommentBusy(true);
    try {
      const created = await postComment(series.id, commentBody.trim());
      setSeries({ ...series, comments: [created, ...series.comments] });
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleFlag = async (commentId: number) => {
    if (!profile) {
      await signIn();
      return;
    }
    try {
      await flagCommentById(commentId);
      setFlaggedIds((prev) => [...prev, commentId]);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !series) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorBanner message={error ?? 'Series not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const firstChapter = [...series.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber)[0];
  const resumeChapterNumber = series.userProgress?.chapterNumber ?? firstChapter?.chapterNumber ?? 1;

  return (
    <div className="pb-16">
      {/* Banner header */}
      <div className="relative border-b border-white/[0.06]">
        <div className="absolute inset-0 overflow-hidden">
          {(series.bannerUrl || series.coverUrl) && (
            <img
              src={series.bannerUrl || series.coverUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-105 object-cover object-center opacity-35 blur-sm"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#101014] via-[#101014]/80 to-[#101014]/50" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'discover' })}
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#a1a1b0] transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to catalog
          </button>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-end">
            <div className="mx-auto w-48 overflow-hidden rounded-2xl bg-[#19191f] shadow-2xl ring-1 ring-white/10 md:col-span-3 md:mx-0 md:w-full">
              <div className="aspect-[3/4]">
                <CoverArtwork
                  src={series.coverUrl}
                  alt={`${series.title} cover`}
                  title={series.title}
                  artworkKey={series.artworkKey}
                  priority
                />
              </div>
            </div>

            <div className="space-y-4 md:col-span-9">
              <p className="text-xs font-medium text-[#c4b5fd]">
                {series.format} · {series.status} · {series.releaseYear}
              </p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                {series.title}
              </h1>
              {series.altTitles && (
                <p className="text-sm text-[#8f8fa3]">{series.altTitles}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#b5b5c5] tabular-nums">
                <span>Writer: {series.author}</span>
                <span aria-hidden="true">·</span>
                <span>Artist: {series.artist}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#c4b5fd]">
                  <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {series.avgRating.toFixed(1)} ({series.ratingCount})
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatCompactNumber(series.bookmarkCount)} bookmarks</span>
                <span aria-hidden="true">·</span>
                <span>{formatCompactNumber(series.viewsCount)} views</span>
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-[#d4d4df] sm:text-base">
                {series.synopsis}
              </p>

              <p className="text-xs text-[#8f8fa3]">
                {series.genres.map((g) => g.name).join(' · ')}
                {series.tags.length > 0 ? ` — ${series.tags.join(', ')}` : ''}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {series.chapters.length > 0 && (
                  <Button
                    size="lg"
                    onClick={() =>
                      onNavigate({
                        name: 'reader',
                        slug: series.slug,
                        chapterNumber: resumeChapterNumber,
                      })
                    }
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {series.userProgress
                      ? `Continue Ch. ${series.userProgress.chapterNumber}`
                      : 'Start Reading'}
                  </Button>
                )}

                {profile ? (
                  <div className="inline-flex items-center gap-2">
                    <Bookmark
                      className={`h-4 w-4 ${series.userBookmarkStatus ? 'fill-[#8b5cf6] text-[#8b5cf6]' : 'text-[#8f8fa3]'}`}
                    />
                    <select
                      aria-label="Bookmark shelf"
                      value={series.userBookmarkStatus ?? ''}
                      disabled={bookmarkBusy}
                      onChange={(e) => {
                        if (e.target.value) void handleBookmarkChange(e.target.value);
                      }}
                      className="h-11 rounded-lg border border-white/10 bg-[#19191f] px-3 text-sm font-medium text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
                    >
                      <option value="" disabled>
                        Add to Library
                      </option>
                      {BOOKMARK_LABELS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                      {series.userBookmarkStatus && (
                        <option value="remove">Remove bookmark</option>
                      )}
                    </select>
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => void handleBookmarkChange('reading')}
                  >
                    <Bookmark className="h-4 w-4" />
                    Bookmark
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto mt-10 grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Chapters list */}
        <section className="lg:col-span-7">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#f4f4f7]">Chapters</h2>
            <span className="text-xs text-[#8f8fa3] tabular-nums">
              {series.chapters.length} published
            </span>
          </div>

          {series.chapters.length === 0 ? (
            <div className="rounded-xl border border-white/[0.06] bg-[#19191f]/60 p-8 text-center text-sm text-[#8f8fa3]">
              No chapters published yet. Check back soon.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#19191f]/70">
              {series.chapters.map((ch) => {
                const isLastRead = series.userProgress?.chapterId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() =>
                      onNavigate({
                        name: 'reader',
                        slug: series.slug,
                        chapterNumber: ch.chapterNumber,
                      })
                    }
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-[#f4f4f7] tabular-nums">
                        Chapter {ch.chapterNumber}
                        <span className="mx-2 text-[#717182]">·</span>
                        <span className="font-sans font-medium text-[#d4d4df]">{ch.title}</span>
                      </p>
                      <p className="mt-1 text-xs text-[#8f8fa3] tabular-nums">
                        {ch.pageCount} panels · {formatRelativeDate(ch.publishedAt)}
                        {isLastRead ? ' · Last read' : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#a78bfa]">Read</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Ratings & Comments */}
        <aside className="space-y-8 lg:col-span-5">
          {/* Rate & Review */}
          <section className="rounded-xl border border-white/[0.06] bg-[#19191f]/70 p-5">
            <h2 className="font-display text-lg font-semibold text-[#f4f4f7]">Rate &amp; Review</h2>
            <form onSubmit={handleRatingSubmit} className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#a1a1b0]">
                <label htmlFor="rating-range">Your score</label>
                <span className="font-mono font-semibold text-[#c4b5fd] tabular-nums">
                  {ratingScore} / 10
                </span>
              </div>
              <input
                id="rating-range"
                type="range"
                min={1}
                max={10}
                value={ratingScore}
                onChange={(e) => setRatingScore(Number(e.target.value))}
                className="w-full accent-[#8b5cf6]"
              />
              <textarea
                rows={2}
                value={ratingText}
                onChange={(e) => setRatingText(e.target.value)}
                placeholder="Share what stood out (optional)..."
                className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7] placeholder-[#717182] focus:border-[#8b5cf6] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <Button type="submit" size="sm" disabled={ratingBusy}>
                  {ratingBusy ? 'Saving...' : profile ? 'Save Review' : 'Sign in to Rate'}
                </Button>
                {ratingNotice && <span className="text-xs text-[#a78bfa]">{ratingNotice}</span>}
              </div>
            </form>

            {series.reviews.length > 0 && (
              <div className="mt-5 space-y-3 border-t border-white/[0.06] pt-4">
                {series.reviews.slice(0, 4).map((rev) => (
                  <div key={rev.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#f4f4f7]">{rev.username}</span>
                      <span className="font-mono text-[#c4b5fd] tabular-nums">{rev.score}/10</span>
                    </div>
                    {rev.review && (
                      <p className="text-xs leading-relaxed text-[#a1a1b0]">{rev.review}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Community Comments */}
          <section className="rounded-xl border border-white/[0.06] bg-[#19191f]/70 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#f4f4f7]">
              <MessageSquare className="h-4 w-4 text-[#a78bfa]" aria-hidden="true" />
              Reader Comments
            </h2>

            <form onSubmit={handleCommentSubmit} className="mt-4 space-y-2.5">
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Join the discussion..."
                className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7] placeholder-[#717182] focus:border-[#8b5cf6] focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={commentBusy || !commentBody.trim()}>
                {commentBusy ? 'Posting...' : profile ? 'Post Comment' : 'Sign in to Comment'}
              </Button>
            </form>

            <div className="mt-5 divide-y divide-white/[0.05]">
              {series.comments.length === 0 ? (
                <p className="py-4 text-xs text-[#717182]">
                  No comments yet. Be the first reader to share a thought.
                </p>
              ) : (
                series.comments.map((c) => (
                  <div key={c.id} className="py-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#f4f4f7]">{c.username}</span>
                      <div className="flex items-center gap-2 text-[#717182]">
                        <span>{formatRelativeDate(c.createdAt)}</span>
                        <button
                          type="button"
                          onClick={() => void handleFlag(c.id)}
                          disabled={flaggedIds.includes(c.id)}
                          title="Report comment"
                          aria-label="Report comment"
                          className="transition-colors hover:text-rose-400 disabled:text-rose-400/70"
                        >
                          <Flag className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#d4d4df]">{c.body}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
