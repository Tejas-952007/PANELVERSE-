import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldAlert, Trash2 } from 'lucide-react';
import {
  adminAddPageApi,
  adminCreateChapterApi,
  adminCreateGenreApi,
  adminCreateSeriesApi,
  adminDeleteGenreApi,
  adminDeleteSeriesApi,
  adminFetchChapters,
  adminModerateCommentApi,
  adminUpdateSeriesApi,
  adminUpdateUserRoleApi,
  fetchAdminOverview,
  type AdminOverviewPayload,
} from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { Button, EmptyState, ErrorBanner, Skeleton } from '../components/ui/Primitives.tsx';
import { formatRelativeDate } from '../lib/utils.ts';
import type { ChapterSummary, SeriesFormat, SeriesStatus } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface AdminPageProps {
  onNavigate: (next: RouteView) => void;
}

type AdminTab = 'series' | 'chapters' | 'genres' | 'users' | 'moderation';

export function AdminPage({ onNavigate }: AdminPageProps) {
  const { profile, signIn } = useAuth();
  const [tab, setTab] = useState<AdminTab>('series');
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add series form state
  const [sTitle, setSTitle] = useState('');
  const [sAuthor, setSAuthor] = useState('');
  const [sArtist, setSArtist] = useState('');
  const [sSynopsis, setSSynopsis] = useState('');
  const [sFormat, setSFormat] = useState<SeriesFormat>('Manhwa');
  const [sStatus, setSStatus] = useState<SeriesStatus>('Ongoing');
  const [sCoverUrl, setSCoverUrl] = useState('');
  const [sGenreIds, setSGenreIds] = useState<number[]>([]);

  // Chapters & Pages state
  const [selectedSeriesId, setSelectedSeriesId] = useState<number | null>(null);
  const [seriesChapters, setSeriesChapters] = useState<ChapterSummary[]>([]);
  const [chNumber, setChNumber] = useState('1');
  const [chTitle, setChTitle] = useState('');
  const [chNotes, setChNotes] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [pgNumber, setPgNumber] = useState('1');
  const [pgTitle, setPgTitle] = useState('');
  const [pgCaption, setPgCaption] = useState('');
  const [pgDialogue, setPgDialogue] = useState('');
  const [pgSfx, setPgSfx] = useState('');
  const [pgImageUrl, setPgImageUrl] = useState('');

  // Genre form
  const [gName, setGName] = useState('');
  const [gDesc, setGDesc] = useState('');

  const load = useCallback(async () => {
    if (!profile || profile.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchAdminOverview();
      setData(overview);
      if (!selectedSeriesId && overview.series[0]) {
        setSelectedSeriesId(overview.series[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Admin Studio.');
    } finally {
      setLoading(false);
    }
  }, [profile, selectedSeriesId]);

  useEffect(() => {
    document.title = 'Creator Studio — PANELVERSE';
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedSeriesId || !profile || profile.role !== 'admin') return;
    adminFetchChapters(selectedSeriesId)
      .then((chs) => {
        setSeriesChapters(chs);
        if (chs[0]) setSelectedChapterId(chs[0].id);
      })
      .catch(() => {});
  }, [selectedSeriesId, profile]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3200);
  };

  if (!profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          icon={<ShieldAlert className="h-10 w-10" />}
          title="Administrator Sign-In Required"
          description="Sign in with an authorized administrator account to manage series, chapters, genres, and moderation."
          action={<Button onClick={() => void signIn()}>Sign in</Button>}
        />
      </div>
    );
  }

  if (profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          icon={<ShieldAlert className="h-10 w-10" />}
          title="Access Restricted"
          description="This Creator Studio workspace is restricted to PANELVERSE administrators."
          action={
            <Button variant="secondary" onClick={() => onNavigate({ name: 'home' })}>
              Return Home
            </Button>
          }
        />
      </div>
    );
  }

  const handleCreateSeries = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminCreateSeriesApi({
        title: sTitle,
        author: sAuthor,
        artist: sArtist,
        synopsis: sSynopsis,
        format: sFormat,
        status: sStatus,
        coverUrl: sCoverUrl,
        genreIds: sGenreIds,
        isPublished: true,
      });
      setSTitle('');
      setSAuthor('');
      setSArtist('');
      setSSynopsis('');
      setSCoverUrl('');
      setSGenreIds([]);
      flash('Series created and published.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create series.');
    }
  };

  const handleTogglePublish = async (seriesId: number, current: boolean) => {
    try {
      await adminUpdateSeriesApi(seriesId, { isPublished: !current });
      flash(current ? 'Series moved to draft.' : 'Series published.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDeleteSeries = async (seriesId: number) => {
    try {
      await adminDeleteSeriesApi(seriesId);
      flash('Series deleted.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete series.');
    }
  };

  const handleCreateChapter = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSeriesId) return;
    try {
      await adminCreateChapterApi({
        seriesId: selectedSeriesId,
        chapterNumber: Number(chNumber),
        title: chTitle,
        notes: chNotes,
        isPublished: true,
      });
      setChTitle('');
      setChNotes('');
      const refreshed = await adminFetchChapters(selectedSeriesId);
      setSeriesChapters(refreshed);
      if (refreshed[0]) setSelectedChapterId(refreshed[0].id);
      flash('Chapter added and subscribers notified.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create chapter.');
    }
  };

  const handleAddPage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChapterId) return;
    try {
      await adminAddPageApi({
        chapterId: selectedChapterId,
        pageNumber: Number(pgNumber),
        imageUrl: pgImageUrl,
        panelTitle: pgTitle,
        caption: pgCaption,
        dialogue: pgDialogue,
        sfx: pgSfx,
        layoutVariant: 'full',
      });
      setPgNumber(String(Number(pgNumber) + 1));
      setPgTitle('');
      setPgCaption('');
      setPgDialogue('');
      setPgSfx('');
      setPgImageUrl('');
      flash('Panel page added to chapter.');
      if (selectedSeriesId) {
        setSeriesChapters(await adminFetchChapters(selectedSeriesId));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add panel page.');
    }
  };

  const handleCreateGenre = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminCreateGenreApi(gName, gDesc);
      setGName('');
      setGDesc('');
      flash('Genre created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create genre.');
    }
  };

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4f4f7]">
            Creator Studio
          </h1>
          <p className="mt-1 text-sm text-[#8f8fa3]">
            Manage authorized series, chapters, comic panels, genres, members, and comment moderation.
          </p>
        </div>
        {notice && <p className="text-sm font-medium text-[#a78bfa]">{notice}</p>}
      </header>

      {/* Metrics row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Published Series', value: `${data.stats.publishedSeries}/${data.stats.totalSeries}` },
          { label: 'Chapters / Panels', value: `${data.stats.totalChapters} / ${data.stats.totalPages}` },
          { label: 'Members', value: String(data.stats.totalUsers) },
          { label: 'Flagged Comments', value: String(data.stats.flaggedComments) },
        ].map((m) => (
          <div key={m.label} className="rounded-xl border border-white/[0.06] bg-[#19191f] p-4">
            <p className="font-display text-2xl font-bold text-[#f4f4f7] tabular-nums">{m.value}</p>
            <p className="mt-0.5 text-xs text-[#8f8fa3]">{m.label}</p>
          </div>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {(
          [
            { id: 'series', label: 'Series Catalog' },
            { id: 'chapters', label: 'Chapters & Panels' },
            { id: 'genres', label: 'Genres' },
            { id: 'users', label: 'Users' },
            { id: 'moderation', label: `Moderation (${data.stats.flaggedComments})` },
          ] as const
        ).map((t) => (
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

      {/* TAB: Series */}
      {tab === 'series' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreateSeries}
            className="space-y-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-5 lg:col-span-5"
          >
            <h2 className="font-display text-lg font-semibold text-[#f4f4f7]">Add New Series</h2>
            <input
              type="text"
              required
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder="Series title"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={sAuthor}
                onChange={(e) => setSAuthor(e.target.value)}
                placeholder="Author"
                className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
              />
              <input
                type="text"
                required
                value={sArtist}
                onChange={(e) => setSArtist(e.target.value)}
                placeholder="Artist"
                className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={sFormat}
                onChange={(e) => setSFormat(e.target.value as SeriesFormat)}
                className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
              >
                <option value="Manhwa">Manhwa</option>
                <option value="Webtoon">Webtoon</option>
                <option value="Manga">Manga</option>
                <option value="Manhua">Manhua</option>
              </select>
              <select
                value={sStatus}
                onChange={(e) => setSStatus(e.target.value as SeriesStatus)}
                className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
              >
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Hiatus">Hiatus</option>
              </select>
            </div>
            <input
              type="url"
              value={sCoverUrl}
              onChange={(e) => setSCoverUrl(e.target.value)}
              placeholder="Cover artwork URL (optional — uses editorial cover if empty)"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
            />
            <textarea
              rows={3}
              required
              value={sSynopsis}
              onChange={(e) => setSSynopsis(e.target.value)}
              placeholder="Synopsis (at least 10 characters)"
              className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {data.genres.map((g) => {
                const checked = sGenreIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      setSGenreIds((prev) =>
                        checked ? prev.filter((id) => id !== g.id) : [...prev, g.id],
                      )
                    }
                    className={`rounded-md px-2.5 py-1 text-xs ${
                      checked ? 'bg-[#8b5cf6] text-white' : 'bg-[#101014] text-[#8f8fa3]'
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
            <Button type="submit" className="w-full">
              Create Series
            </Button>
          </form>

          <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#19191f] lg:col-span-7">
            <div className="divide-y divide-white/[0.06]">
              {data.series.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-[#f4f4f7]">
                      {s.title}
                    </p>
                    <p className="text-xs text-[#8f8fa3] tabular-nums">
                      {s.format} · {s.status} · {s.chapterCount} ch. ·{' '}
                      {s.isPublished ? 'Published' : 'Draft'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedSeriesId(s.id);
                        setTab('chapters');
                      }}
                    >
                      Chapters
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleTogglePublish(s.id, s.isPublished)}
                    >
                      {s.isPublished ? 'Unpublish' : 'Publish'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSeries(s.id)}
                      aria-label={`Delete ${s.title}`}
                      className="rounded-lg p-1.5 text-[#717182] hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: Chapters & Panels */}
      {tab === 'chapters' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <form
            onSubmit={handleCreateChapter}
            className="space-y-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-5"
          >
            <h2 className="font-display text-lg font-semibold text-[#f4f4f7]">Add Chapter</h2>
            <select
              value={selectedSeriesId ?? ''}
              onChange={(e) => setSelectedSeriesId(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
            >
              {data.series.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                step="0.5"
                required
                value={chNumber}
                onChange={(e) => setChNumber(e.target.value)}
                placeholder="Ch #"
                className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
              />
              <input
                type="text"
                required
                value={chTitle}
                onChange={(e) => setChTitle(e.target.value)}
                placeholder="Chapter title"
                className="col-span-2 h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
              />
            </div>
            <input
              type="text"
              value={chNotes}
              onChange={(e) => setChNotes(e.target.value)}
              placeholder="Author note (optional)"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
            />
            <Button type="submit" className="w-full">
              Publish Chapter
            </Button>

            <div className="divide-y divide-white/[0.05] pt-2">
              {seriesChapters.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="text-[#f4f4f7] tabular-nums">
                    Ch. {c.chapterNumber}: {c.title}
                  </span>
                  <span className="text-[#8f8fa3] tabular-nums">{c.pageCount} panels</span>
                </div>
              ))}
            </div>
          </form>

          <form
            onSubmit={handleAddPage}
            className="space-y-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-5"
          >
            <h2 className="font-display text-lg font-semibold text-[#f4f4f7]">Upload Comic Panel</h2>
            <select
              value={selectedChapterId ?? ''}
              onChange={(e) => setSelectedChapterId(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
            >
              {seriesChapters.length === 0 ? (
                <option value="">Create a chapter first</option>
              ) : (
                seriesChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Ch. {c.chapterNumber} — {c.title}
                  </option>
                ))
              )}
            </select>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                required
                min={1}
                value={pgNumber}
                onChange={(e) => setPgNumber(e.target.value)}
                placeholder="Page #"
                className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
              />
              <input
                type="text"
                value={pgTitle}
                onChange={(e) => setPgTitle(e.target.value)}
                placeholder="Panel title"
                className="col-span-2 h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
              />
            </div>
            <input
              type="url"
              value={pgImageUrl}
              onChange={(e) => setPgImageUrl(e.target.value)}
              placeholder="Panel image URL (optional)"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
            />
            <textarea
              rows={2}
              value={pgCaption}
              onChange={(e) => setPgCaption(e.target.value)}
              placeholder="Narration caption"
              className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7]"
            />
            <textarea
              rows={2}
              value={pgDialogue}
              onChange={(e) => setPgDialogue(e.target.value)}
              placeholder="Dialogue speech bubble text"
              className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7]"
            />
            <input
              type="text"
              value={pgSfx}
              onChange={(e) => setPgSfx(e.target.value)}
              placeholder="SFX lettering (e.g., SHING!)"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
            />
            <Button type="submit" disabled={!selectedChapterId} className="w-full">
              Add Panel Page
            </Button>
          </form>
        </div>
      )}

      {/* TAB: Genres */}
      {tab === 'genres' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreateGenre}
            className="space-y-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-5 lg:col-span-4"
          >
            <h2 className="font-display text-lg font-semibold text-[#f4f4f7]">Create Genre</h2>
            <input
              type="text"
              required
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="Genre name"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7]"
            />
            <textarea
              rows={2}
              value={gDesc}
              onChange={(e) => setGDesc(e.target.value)}
              placeholder="Short description"
              className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7]"
            />
            <Button type="submit" className="w-full">
              Add Genre
            </Button>
          </form>

          <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#19191f] lg:col-span-8">
            {data.genres.map((g) => (
              <div key={g.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#f4f4f7]">
                    {g.name}{' '}
                    <span className="font-normal text-[#8f8fa3] tabular-nums">
                      · {g.seriesCount ?? 0} series
                    </span>
                  </p>
                  <p className="text-xs text-[#717182]">{g.description}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminDeleteGenreApi(g.id);
                    flash('Genre removed.');
                    await load();
                  }}
                  aria-label={`Delete ${g.name}`}
                  className="rounded-lg p-1.5 text-[#717182] hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Users */}
      {tab === 'users' && (
        <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#19191f]">
          {data.users.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-[#f4f4f7]">{u.username}</p>
                <p className="text-xs text-[#8f8fa3]">
                  {u.email} · Joined {formatRelativeDate(u.createdAt)}
                </p>
              </div>
              <select
                aria-label={`Role for ${u.username}`}
                value={u.role}
                onChange={async (e) => {
                  const nextRole = e.target.value as 'reader' | 'admin';
                  await adminUpdateUserRoleApi(u.id, nextRole);
                  flash(`Updated ${u.username} to ${nextRole}.`);
                  await load();
                }}
                className="h-9 rounded-lg border border-white/10 bg-[#101014] px-3 text-xs text-[#f4f4f7]"
              >
                <option value="reader">Reader</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {/* TAB: Moderation */}
      {tab === 'moderation' && (
        <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#19191f]">
          {data.comments.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#8f8fa3]">No community comments yet.</p>
          ) : (
            data.comments.map((c) => (
              <div key={c.id} className="flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="text-xs text-[#8f8fa3]">
                    <span className="font-semibold text-[#f4f4f7]">{c.username}</span> on{' '}
                    <span className="text-[#c4b5fd]">{c.seriesTitle}</span> ·{' '}
                    {formatRelativeDate(c.createdAt)}
                    {c.isFlagged ? ' · Flagged' : ''}
                    {c.isHidden ? ' · Hidden' : ''}
                  </p>
                  <p className="text-sm text-[#d4d4df]">{c.body}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {c.isFlagged && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await adminModerateCommentApi(c.id, 'unflag');
                        flash('Flag cleared.');
                        await load();
                      }}
                    >
                      Clear flag
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await adminModerateCommentApi(c.id, c.isHidden ? 'restore' : 'hide');
                      flash(c.isHidden ? 'Comment restored.' : 'Comment hidden.');
                      await load();
                    }}
                  >
                    {c.isHidden ? 'Restore' : 'Hide'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      await adminModerateCommentApi(c.id, 'delete');
                      flash('Comment deleted.');
                      await load();
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
