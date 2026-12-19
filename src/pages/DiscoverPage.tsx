import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Search, X } from 'lucide-react';
import { fetchGenres, fetchSeriesCatalog } from '../services/api.ts';
import { SeriesCard } from '../components/SeriesCard.tsx';
import { Button, EmptyState, ErrorBanner, Skeleton } from '../components/ui/Primitives.tsx';
import type { GenreItem, SeriesSummary } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface DiscoverPageProps {
  initialGenre?: string;
  initialQuery?: string;
  initialSort?: string;
  onNavigate: (next: RouteView) => void;
}

const FORMATS = ['all', 'Webtoon', 'Manhwa', 'Manga', 'Manhua'];
const STATUSES = ['all', 'Ongoing', 'Completed', 'Hiatus'];
const SORTS: Array<{ value: 'trending' | 'popular' | 'latest' | 'rating' | 'title'; label: string }> = [
  { value: 'trending', label: 'Trending' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'latest', label: 'Latest Update' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'title', label: 'A–Z' },
];

export function DiscoverPage({
  initialGenre,
  initialQuery,
  initialSort,
  onNavigate,
}: DiscoverPageProps) {
  const [query, setQuery] = useState(initialQuery ?? '');
  const [genre, setGenre] = useState(initialGenre ?? 'all');
  const [format, setFormat] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState<'trending' | 'popular' | 'latest' | 'rating' | 'title'>(
    initialSort === 'trending' || initialSort === 'latest' || initialSort === 'rating' || initialSort === 'title'
      ? initialSort
      : 'popular',
  );
  const [page, setPage] = useState(1);
  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [items, setItems] = useState<SeriesSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Discover — PANELVERSE';
    fetchGenres()
      .then(setGenres)
      .catch(() => {});
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSeriesCatalog({
        q: query.trim() || undefined,
        genre,
        format,
        status,
        sort,
        page,
        limit: 12,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setLoading(false);
    }
  }, [query, genre, format, status, sort, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCatalog();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadCatalog]);

  const resetFilters = () => {
    setQuery('');
    setGenre('all');
    setFormat('all');
    setStatus('all');
    setSort('popular');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4f4f7]">
          Discover Series
        </h1>
        <p className="text-sm text-[#8f8fa3]">
          Search and filter original Webtoons, Manhwa, Manga, and Manhua.
        </p>
      </header>

      {/* Search & Filter Toolbar */}
      <div className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#19191f]/80 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#717182]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, author, artist, or tag..."
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] pl-10 pr-9 text-sm text-[#f4f4f7] placeholder-[#717182] focus:border-[#8b5cf6] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#717182] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by format"
            value={format}
            onChange={(e) => {
              setFormat(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none md:col-span-2"
          >
            {FORMATS.map((f) => (
              <option key={f} value={f}>
                {f === 'all' ? 'All formats' : f}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none md:col-span-2"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'all' ? 'All statuses' : s}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort results"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as typeof sort);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none md:col-span-3"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                Sort: {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Genre interactive buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setGenre('all');
              setPage(1);
            }}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              genre === 'all'
                ? 'bg-[#8b5cf6] text-white'
                : 'bg-[#101014] text-[#a1a1b0] hover:text-white'
            }`}
          >
            All Genres
          </button>
          {genres.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setGenre(g.slug);
                setPage(1);
              }}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                genre === g.slug
                  ? 'bg-[#8b5cf6] text-white'
                  : 'bg-[#101014] text-[#a1a1b0] hover:text-white'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      {/* Results count */}
      {!loading && !error && (
        <div className="flex items-center justify-between text-xs text-[#8f8fa3] tabular-nums">
          <span>
            Showing {items.length} of {total} titles
          </span>
          {(query || genre !== 'all' || format !== 'all' || status !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-[#a78bfa] hover:text-[#c4b5fd]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Results grid */}
      {error ? (
        <ErrorBanner message={error} onRetry={() => void loadCatalog()} />
      ) : loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="aspect-[3/4] w-full rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-10 w-10" />}
          title="No matching titles"
          description="Try broadening your search terms or clearing active genre and format filters."
          action={
            <Button variant="secondary" onClick={resetFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => (
              <SeriesCard
                key={item.id}
                series={item}
                onSelect={(slug) => onNavigate({ name: 'series', slug })}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-6">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="text-xs text-[#a1a1b0] tabular-nums">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
