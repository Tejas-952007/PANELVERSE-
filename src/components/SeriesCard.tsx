import { Star } from 'lucide-react';
import { CoverArtwork } from './CoverArtwork.tsx';
import { cn } from '../lib/utils.ts';
import type { SeriesSummary } from '../types/domain.ts';

interface SeriesCardProps {
  series: SeriesSummary;
  onSelect: (slug: string) => void;
  className?: string;
}

export function SeriesCard({ series, onSelect, className }: SeriesCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(series.slug)}
      className={cn(
        'group flex w-full flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8b5cf6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101014] rounded-xl',
        className,
      )}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#19191f] ring-1 ring-white/[0.06] transition-transform duration-200 ease-out group-hover:-translate-y-1">
        <CoverArtwork
          src={series.coverUrl}
          alt={`${series.title} cover`}
          title={series.title}
          artworkKey={series.artworkKey}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
        {series.userProgress && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/60">
            <div
              className="h-full bg-[#8b5cf6] transition-all duration-300"
              style={{ width: `${Math.max(8, series.userProgress.progressPercent)}%` }}
            />
          </div>
        )}
      </div>

      <div className="mt-2.5 space-y-0.5 px-0.5">
        <h3 className="truncate font-display text-[15px] font-semibold tracking-tight text-[#f4f4f7] transition-colors group-hover:text-[#a78bfa]">
          {series.title}
        </h3>
        <p className="flex items-center gap-1.5 truncate text-xs text-[#8f8fa3] tabular-nums">
          <span>{series.format}</span>
          <span aria-hidden="true">·</span>
          <span>
            {series.latestChapterNumber ? `Ch. ${series.latestChapterNumber}` : series.status}
          </span>
          {series.avgRating > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 text-[#c4b5fd]">
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                {series.avgRating.toFixed(1)}
              </span>
            </>
          )}
        </p>
      </div>
    </button>
  );
}
