import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { fetchSeriesCatalog } from '../services/api.ts';
import { CoverArtwork } from './CoverArtwork.tsx';
import type { SeriesSummary } from '../types/domain.ts';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectSeries: (slug: string) => void;
}

export function GlobalSearchModal({ open, onClose, onSelectSeries }: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SeriesSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchSeriesCatalog({
          q: query.trim() || undefined,
          sort: 'popular',
          limit: 8,
        });
        if (active) setResults(res.items);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#19191f] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-[#8f8fa3]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, authors, artists, or tags..."
            className="w-full bg-transparent text-sm text-[#f4f4f7] placeholder-[#717182] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1.5 text-[#8f8fa3] transition-colors hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto p-2">
          {loading ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 animate-pulse rounded-xl bg-white/[0.04]" />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-[#8f8fa3]">
              No series matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSeries(item.slug);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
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
                      <p className="mt-0.5 truncate text-xs text-[#8f8fa3]">
                        {item.author} · {item.format} · {item.status}
                        {item.latestChapterNumber ? ` · Ch. ${item.latestChapterNumber}` : ''}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
