import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Play, Star } from 'lucide-react';
import { fetchHome } from '../services/api.ts';
import { CoverArtwork } from '../components/CoverArtwork.tsx';
import { SeriesCard } from '../components/SeriesCard.tsx';
import { Button, ErrorBanner, SectionHeader, Skeleton } from '../components/ui/Primitives.tsx';
import { formatCompactNumber, formatRelativeDate } from '../lib/utils.ts';
import type { HomePayload } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface HomePageProps {
  onNavigate: (next: RouteView) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<string>('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchHome();
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load PANELVERSE catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'PANELVERSE — Webtoon & Manhwa Reading Platform';
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-[420px] w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2.5">
              <Skeleton className="aspect-[3/4] w-full rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorBanner message={error ?? 'Failed to load catalog.'} onRetry={() => void load()} />
      </div>
    );
  }

  const featured = data.featured;
  const genreFiltered =
    selectedGenre === 'all'
      ? data.recommended
      : [
          ...data.trending,
          ...data.popularManhwa,
          ...data.newReleases,
          ...data.editorsPicks,
          ...data.recentlyUpdated,
        ]
          .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
          .filter((item) => item.genres.some((g) => g.slug === selectedGenre))
          .slice(0, 6);

  return (
    <div className="space-y-14 pb-8">
      {/* Featured Hero Banner */}
      {featured && (
        <section className="relative overflow-hidden border-b border-white/[0.06]">
          <div className="absolute inset-0">
            <img
              src={featured.bannerUrl || featured.coverUrl}
              alt={featured.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101014] via-[#101014]/65 to-[#101014]/25" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#101014] via-[#101014]/75 to-transparent" />
          </div>

          <div className="relative mx-auto flex min-h-[420px] max-w-7xl items-end px-4 py-12 sm:min-h-[480px] sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-4">
              <p className="text-xs font-medium tracking-wide text-[#c4b5fd]">
                Featured {featured.format} · {featured.genres.map((g) => g.name).slice(0, 2).join(' · ')}
              </p>
              <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
                {featured.title}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#d4d4df] sm:text-base line-clamp-3">
                {featured.synopsis}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#a1a1b0] tabular-nums">
                <span>By {featured.author}</span>
                <span aria-hidden="true">·</span>
                <span>{featured.status}</span>
                <span aria-hidden="true">·</span>
                <span>{featured.chapterCount} Chapters</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#c4b5fd]">
                  <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {featured.avgRating.toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatCompactNumber(featured.viewsCount)} views</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={() =>
                    onNavigate({
                      name: 'reader',
                      slug: featured.slug,
                      chapterNumber: featured.userProgress?.chapterNumber ?? 1,
                    })
                  }
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {featured.userProgress
                    ? `Continue Ch. ${featured.userProgress.chapterNumber}`
                    : 'Start Reading'}
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => onNavigate({ name: 'series', slug: featured.slug })}
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  Series Details
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
        {/* Continue Reading (signed-in readers with progress) */}
        {data.continueReading.length > 0 && (
          <section>
            <SectionHeader
              title="Continue Reading"
              subtitle="Pick up exactly where you left off."
              actionLabel="My Library"
              onAction={() => onNavigate({ name: 'library' })}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.continueReading.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'reader',
                      slug: item.seriesSlug,
                      chapterNumber: item.chapterNumber,
                    })
                  }
                  className="group flex items-center gap-4 rounded-xl border border-white/[0.06] bg-[#19191f] p-3 text-left transition-colors hover:bg-[#202028]"
                >
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-[#101014]">
                    <CoverArtwork
                      src={item.coverUrl}
                      alt={item.seriesTitle}
                      title={item.seriesTitle}
                      artworkKey={item.artworkKey}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3 className="truncate font-display text-sm font-semibold text-[#f4f4f7] group-hover:text-[#a78bfa]">
                      {item.seriesTitle}
                    </h3>
                    <p className="truncate text-xs text-[#8f8fa3] tabular-nums">
                      Ch. {item.chapterNumber} · Page {item.pageNumber}
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#8b5cf6]"
                          style={{ width: `${Math.max(5, item.progressPercent)}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-[#8f8fa3] tabular-nums">
                        {item.progressPercent}%
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Trending Now */}
        <section>
          <SectionHeader
            title="Trending Now"
            subtitle="Most read Webtoons and Manhwa this week."
            actionLabel="View all"
            onAction={() => onNavigate({ name: 'discover', initialSort: 'trending' })}
          />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {data.trending.map((item) => (
              <SeriesCard
                key={item.id}
                series={item}
                onSelect={(slug) => onNavigate({ name: 'series', slug })}
              />
            ))}
          </div>
        </section>

        {/* Genre-based recommendations */}
        <section>
          <SectionHeader
            title="Recommended by Genre"
            subtitle="Curated picks tailored to what you love reading."
          />
          <div className="mb-5 flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedGenre('all')}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedGenre === 'all'
                  ? 'bg-[#8b5cf6] text-white'
                  : 'bg-[#19191f] text-[#a1a1b0] hover:bg-[#22222b] hover:text-white'
              }`}
            >
              For You
            </button>
            {data.genres.slice(0, 8).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGenre(g.slug)}
                className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedGenre === g.slug
                    ? 'bg-[#8b5cf6] text-white'
                    : 'bg-[#19191f] text-[#a1a1b0] hover:bg-[#22222b] hover:text-white'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
          {genreFiltered.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {genreFiltered.map((item) => (
                <SeriesCard
                  key={item.id}
                  series={item}
                  onSelect={(slug) => onNavigate({ name: 'series', slug })}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.06] bg-[#19191f]/50 px-6 py-10 text-center text-sm text-[#8f8fa3]">
              No titles in this highlight row yet. Explore the full catalog in Discover.
            </div>
          )}
        </section>

        {/* Recently Updated & Editor's Picks split */}
        <section className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SectionHeader
              title="Recently Updated"
              actionLabel="Latest"
              onAction={() => onNavigate({ name: 'discover', initialSort: 'latest' })}
            />
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#19191f]/70">
              {data.recentlyUpdated.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.latestChapterNumber
                      ? onNavigate({
                          name: 'reader',
                          slug: item.slug,
                          chapterNumber: item.latestChapterNumber,
                        })
                      : onNavigate({ name: 'series', slug: item.slug })
                  }
                  className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-[#101014]">
                    <CoverArtwork
                      src={item.coverUrl}
                      alt={item.title}
                      title={item.title}
                      artworkKey={item.artworkKey}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-semibold text-[#f4f4f7]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#8f8fa3] tabular-nums">
                      {item.latestChapterNumber
                        ? `Chapter ${item.latestChapterNumber}: ${item.latestChapterTitle}`
                        : 'New series'}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-[#717182] tabular-nums">
                    {item.latestChapterAt ? formatRelativeDate(item.latestChapterAt) : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <SectionHeader title="Editor's Picks" />
            <div className="grid grid-cols-2 gap-4">
              {data.editorsPicks.slice(0, 4).map((item) => (
                <SeriesCard
                  key={item.id}
                  series={item}
                  onSelect={(slug) => onNavigate({ name: 'series', slug })}
                />
              ))}
            </div>
          </div>
        </section>

        {/* New Releases */}
        <section>
          <SectionHeader
            title="New Releases"
            subtitle="Fresh debuts and original serialized editions."
            actionLabel="Browse Discover"
            onAction={() => onNavigate({ name: 'discover' })}
          />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {data.newReleases.map((item) => (
              <SeriesCard
                key={item.id}
                series={item}
                onSelect={(slug) => onNavigate({ name: 'series', slug })}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
