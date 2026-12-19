import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Columns2,
  EyeOff,
  Maximize2,
  Minimize2,
  Moon,
  ScrollText,
  Settings2,
  Square,
  Sun,
} from 'lucide-react';
import { fetchReaderChapter, syncReadingProgress, updateMe } from '../services/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { ComicPanel } from '../components/ComicPanel.tsx';
import { Button, ErrorBanner, Skeleton } from '../components/ui/Primitives.tsx';
import { cn } from '../lib/utils.ts';
import type { ReaderChapterPayload, ReaderMode, ReaderTheme } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface ReaderPageProps {
  slug: string;
  chapterNumber: number;
  onNavigate: (next: RouteView) => void;
}

const GUEST_PROGRESS_KEY = 'panelverse_guest_progress_v1';

export function ReaderPage({ slug, chapterNumber, onNavigate }: ReaderPageProps) {
  const { profile } = useAuth();
  const [data, setData] = useState<ReaderChapterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<ReaderMode>(profile?.readerMode ?? 'vertical');
  const [theme, setTheme] = useState<ReaderTheme>(profile?.readerTheme ?? 'dark');
  const [width, setWidth] = useState<number>(profile?.readerWidth ?? 780);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [progressPercent, setProgressPercent] = useState(0);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (profile) {
      setMode(profile.readerMode);
      setTheme(profile.readerTheme);
      setWidth(profile.readerWidth);
    }
  }, [profile]);

  const loadChapter = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchReaderChapter(slug, chapterNumber);
      setData(payload);
      document.title = `Ch. ${payload.chapter.chapterNumber} — ${payload.series.title} | PANELVERSE`;
      const initialPage = payload.savedProgress?.pageNumber ?? 1;
      setCurrentPage(Math.max(1, Math.min(payload.pages.length || 1, initialPage)));
      setProgressPercent(payload.savedProgress?.progressPercent ?? 0);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load chapter.');
    } finally {
      setLoading(false);
    }
  }, [slug, chapterNumber]);

  useEffect(() => {
    void loadChapter();
  }, [loadChapter]);

  // Persist reading position (Cloud SQL for signed-in users, localStorage for guests)
  const scheduleProgressSave = useCallback(
    (pageNum: number, pct: number) => {
      if (!data) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      saveTimerRef.current = setTimeout(async () => {
        const clampedPct = Math.max(0, Math.min(100, Math.round(pct)));
        const completed = clampedPct >= 95;

        if (profile) {
          try {
            await syncReadingProgress({
              seriesId: data.series.id,
              chapterId: data.chapter.id,
              pageNumber: pageNum,
              progressPercent: clampedPct,
              completed,
            });
            setSavedLabel('Progress synced');
            setTimeout(() => setSavedLabel(null), 1800);
          } catch {
            // silent retry on next scroll/page turn
          }
        } else {
          try {
            const raw = localStorage.getItem(GUEST_PROGRESS_KEY);
            const map = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
            map[data.series.slug] = {
              seriesSlug: data.series.slug,
              seriesTitle: data.series.title,
              coverUrl: data.series.coverUrl,
              artworkKey: data.series.artworkKey,
              chapterNumber: data.chapter.chapterNumber,
              chapterTitle: data.chapter.title,
              pageNumber: pageNum,
              progressPercent: clampedPct,
              updatedAt: new Date().toISOString(),
            };
            localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(map));
          } catch {
            // ignore storage quota errors
          }
        }
      }, 650);
    },
    [data, profile],
  );

  // Track vertical scroll progress
  useEffect(() => {
    if (!data || mode !== 'vertical') return;
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight <= 0 ? 100 : (window.scrollY / docHeight) * 100;
      const total = data.pages.length || 1;
      const estPage = Math.max(1, Math.min(total, Math.ceil((pct / 100) * total) || 1));
      setProgressPercent(Math.round(pct));
      setCurrentPage(estPage);
      scheduleProgressSave(estPage, pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [data, mode, scheduleProgressSave]);

  // Track single/double page changes
  const stepPage = useCallback(
    (delta: number) => {
      if (!data) return;
      const total = data.pages.length || 1;
      const step = mode === 'double' ? 2 : 1;
      const next = currentPage + delta * step;
      if (next < 1) {
        if (data.prevChapter) {
          onNavigate({
            name: 'reader',
            slug: data.series.slug,
            chapterNumber: data.prevChapter.chapterNumber,
          });
        }
        return;
      }
      if (next > total) {
        if (data.nextChapter) {
          onNavigate({
            name: 'reader',
            slug: data.series.slug,
            chapterNumber: data.nextChapter.chapterNumber,
          });
        }
        return;
      }
      setCurrentPage(next);
      const pct = (next / total) * 100;
      setProgressPercent(Math.round(pct));
      scheduleProgressSave(next, pct);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [data, mode, currentPage, onNavigate, scheduleProgressSave],
  );

  // Persist reader preference updates
  const persistReaderPrefs = (next: {
    readerTheme?: ReaderTheme;
    readerMode?: ReaderMode;
    readerWidth?: number;
  }) => {
    if (!profile) return;
    void updateMe(next).catch(() => {});
  };

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setControlsVisible((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        void toggleFullscreen();
      } else if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setControlsVisible(true);
      } else if (mode !== 'vertical' && e.key === 'ArrowRight') {
        stepPage(1);
      } else if (mode !== 'vertical' && e.key === 'ArrowLeft') {
        stepPage(-1);
      } else if (mode === 'vertical' && e.key === 'ArrowRight' && data?.nextChapter) {
        onNavigate({
          name: 'reader',
          slug: data.series.slug,
          chapterNumber: data.nextChapter.chapterNumber,
        });
      } else if (mode === 'vertical' && e.key === 'ArrowLeft' && data?.prevChapter) {
        onNavigate({
          name: 'reader',
          slug: data.series.slug,
          chapterNumber: data.prevChapter.chapterNumber,
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data, mode, settingsOpen, stepPage, onNavigate]);

  const isLight = theme === 'light';

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#101014] px-4 py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-[540px] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-dvh bg-[#101014] px-4 py-16">
        <div className="mx-auto max-w-xl space-y-4">
          <ErrorBanner message={error ?? 'Chapter not found.'} onRetry={() => void loadChapter()} />
          <Button variant="secondary" onClick={() => onNavigate({ name: 'series', slug })}>
            <ArrowLeft className="h-4 w-4" />
            Back to series
          </Button>
        </div>
      </div>
    );
  }

  const visiblePages =
    mode === 'vertical'
      ? data.pages
      : mode === 'single'
        ? data.pages.slice(currentPage - 1, currentPage)
        : data.pages.slice(currentPage - 1, currentPage + 1);

  return (
    <div
      ref={containerRef}
      className={cn(
        'min-h-dvh transition-colors duration-200',
        isLight ? 'bg-[#f4f2ec] text-neutral-900' : 'bg-[#0b0b0f] text-[#f4f4f7]',
      )}
    >
      {/* Progress hairline */}
      <div className="fixed inset-x-0 top-0 z-50 h-0.5 bg-transparent">
        <div
          className="h-full bg-[#8b5cf6] transition-all duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Floating top reader bar */}
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 border-b backdrop-blur-md transition-transform duration-200',
          isLight
            ? 'border-neutral-300 bg-[#f4f2ec]/92 text-neutral-900'
            : 'border-white/[0.08] bg-[#101014]/92 text-[#f4f4f7]',
          controlsVisible ? 'translate-y-0' : '-translate-y-full',
        )}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'series', slug: data.series.slug })}
              aria-label="Back to series details"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold">{data.series.title}</p>
              <p
                className={cn(
                  'truncate text-xs tabular-nums',
                  isLight ? 'text-neutral-600' : 'text-[#8f8fa3]',
                )}
              >
                Ch. {data.chapter.chapterNumber}: {data.chapter.title}
                {savedLabel ? ` · ${savedLabel}` : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <select
              aria-label="Select chapter"
              value={data.chapter.chapterNumber}
              onChange={(e) =>
                onNavigate({
                  name: 'reader',
                  slug: data.series.slug,
                  chapterNumber: Number(e.target.value),
                })
              }
              className={cn(
                'hidden h-9 rounded-lg border px-2.5 text-xs font-medium focus:border-[#8b5cf6] focus:outline-none sm:block',
                isLight
                  ? 'border-neutral-300 bg-white text-neutral-900'
                  : 'border-white/10 bg-[#19191f] text-[#f4f4f7]',
              )}
            >
              {data.allChapters.map((c) => (
                <option key={c.id} value={c.chapterNumber}>
                  Ch. {c.chapterNumber} — {c.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-label="Reader settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
            >
              <Settings2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="hidden h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10 sm:flex"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setControlsVisible(false)}
              aria-label="Hide controls"
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
            >
              <EyeOff className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Reader settings drawer */}
        {settingsOpen && (
          <div
            className={cn(
              'border-t px-4 py-4',
              isLight ? 'border-neutral-300 bg-white' : 'border-white/[0.08] bg-[#19191f]',
            )}
          >
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5 sm:grid-cols-3">
              {/* Reading mode */}
              <div className="space-y-2">
                <p className="text-xs font-medium opacity-75">Reading Mode</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'vertical', label: 'Scroll', icon: <ScrollText className="h-3.5 w-3.5" /> },
                      { id: 'single', label: 'Single', icon: <Square className="h-3.5 w-3.5" /> },
                      { id: 'double', label: 'Spread', icon: <Columns2 className="h-3.5 w-3.5" /> },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setMode(opt.id);
                        persistReaderPrefs({ readerMode: opt.id });
                      }}
                      className={cn(
                        'inline-flex h-9 items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors',
                        mode === opt.id
                          ? 'bg-[#8b5cf6] text-white'
                          : isLight
                            ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                            : 'bg-[#101014] text-[#a1a1b0] hover:text-white',
                      )}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme */}
              <div className="space-y-2">
                <p className="text-xs font-medium opacity-75">Reader Surface</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('dark');
                      persistReaderPrefs({ readerTheme: 'dark' });
                    }}
                    className={cn(
                      'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium',
                      theme === 'dark'
                        ? 'bg-[#8b5cf6] text-white'
                        : 'bg-neutral-100 text-neutral-700',
                    )}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    Dark
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('light');
                      persistReaderPrefs({ readerTheme: 'light' });
                    }}
                    className={cn(
                      'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium',
                      theme === 'light'
                        ? 'bg-[#8b5cf6] text-white'
                        : 'bg-[#101014] text-[#a1a1b0]',
                    )}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    Paper Light
                  </button>
                </div>
              </div>

              {/* Width slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium opacity-75">Page Width</span>
                  <span className="font-mono tabular-nums">{width}px</span>
                </div>
                <input
                  type="range"
                  min={520}
                  max={1200}
                  step={20}
                  value={width}
                  onChange={(e) => {
                    const nextW = Number(e.target.value);
                    setWidth(nextW);
                    persistReaderPrefs({ readerWidth: nextW });
                  }}
                  className="mt-2 w-full accent-[#8b5cf6]"
                />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Reader Canvas — click toggles distraction-free controls */}
      <main
        className="mx-auto px-2 pb-28 pt-20 sm:px-4"
        style={{ maxWidth: mode === 'double' ? Math.max(width, 1080) : width }}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('button, select, input, a')) return;
          if (settingsOpen) {
            setSettingsOpen(false);
            return;
          }
          setControlsVisible((v) => !v);
        }}
      >
        {data.pages.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#19191f] p-12 text-center text-sm text-[#8f8fa3]">
            This chapter does not have any uploaded panels yet.
          </div>
        ) : (
          <div
            className={cn(
              mode === 'vertical' && 'flex flex-col gap-5',
              mode === 'single' && 'flex flex-col gap-4',
              mode === 'double' && 'grid grid-cols-1 gap-4 md:grid-cols-2',
            )}
          >
            {visiblePages.map((pg) => (
              <ComicPanel key={pg.id} page={pg} theme={theme} compact={mode === 'double'} />
            ))}
          </div>
        )}

        {/* Chapter end navigation */}
        <div
          className={cn(
            'mt-12 rounded-2xl border p-6 text-center',
            isLight ? 'border-neutral-300 bg-white' : 'border-white/[0.08] bg-[#19191f]',
          )}
        >
          <p className="text-xs opacity-70">End of Chapter {data.chapter.chapterNumber}</p>
          <h2 className="mt-1 font-display text-xl font-semibold">{data.chapter.title}</h2>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {data.prevChapter && (
              <Button
                variant="secondary"
                onClick={() =>
                  onNavigate({
                    name: 'reader',
                    slug: data.series.slug,
                    chapterNumber: data.prevChapter!.chapterNumber,
                  })
                }
              >
                <ChevronLeft className="h-4 w-4" />
                Ch. {data.prevChapter.chapterNumber}
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => onNavigate({ name: 'series', slug: data.series.slug })}
            >
              Series Page
            </Button>
            {data.nextChapter ? (
              <Button
                onClick={() =>
                  onNavigate({
                    name: 'reader',
                    slug: data.series.slug,
                    chapterNumber: data.nextChapter!.chapterNumber,
                  })
                }
              >
                Next: Ch. {data.nextChapter.chapterNumber}
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => onNavigate({ name: 'discover' })}>
                Discover More Series
              </Button>
            )}
          </div>
        </div>
      </main>

      {/* Bottom floating reader control bar */}
      <footer
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md transition-transform duration-200',
          isLight
            ? 'border-neutral-300 bg-[#f4f2ec]/92 text-neutral-900'
            : 'border-white/[0.08] bg-[#101014]/92 text-[#f4f4f7]',
          controlsVisible ? 'translate-y-0' : 'translate-y-full',
        )}
      >
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4">
          {mode === 'vertical' ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={!data.prevChapter}
                onClick={() =>
                  data.prevChapter &&
                  onNavigate({
                    name: 'reader',
                    slug: data.series.slug,
                    chapterNumber: data.prevChapter.chapterNumber,
                  })
                }
              >
                <ChevronLeft className="h-4 w-4" />
                Prev Ch.
              </Button>
              <div className="flex flex-col items-center text-xs tabular-nums">
                <span className="font-medium">
                  Page {currentPage} / {data.pages.length || 1}
                </span>
                <span className="opacity-65">{progressPercent}% read</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={!data.nextChapter}
                onClick={() =>
                  data.nextChapter &&
                  onNavigate({
                    name: 'reader',
                    slug: data.series.slug,
                    chapterNumber: data.nextChapter.chapterNumber,
                  })
                }
              >
                Next Ch.
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => stepPage(-1)}>
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <span className="text-xs font-medium tabular-nums">
                Page {currentPage} of {data.pages.length || 1}
              </span>
              <Button variant="ghost" size="sm" onClick={() => stepPage(1)}>
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
