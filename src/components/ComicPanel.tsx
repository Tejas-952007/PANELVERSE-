import { cn } from '../lib/utils.ts';
import type { ComicPage, ReaderTheme } from '../types/domain.ts';

interface ComicPanelProps {
  page: ComicPage;
  theme: ReaderTheme;
  compact?: boolean;
}

const PANEL_GRADIENTS: Record<string, string> = {
  eclipse: 'from-[#1d1736] via-[#12101e] to-[#0b0a12]',
  lotus: 'from-[#2e151a] via-[#1a1216] to-[#0d0c10]',
  neon: 'from-[#142238] via-[#111521] to-[#0a0b12]',
  alchemist: 'from-[#163029] via-[#121d1d] to-[#0c1012]',
  saltwater: 'from-[#13292c] via-[#10181d] to-[#090d11]',
  orchard: 'from-[#1d302a] via-[#151e1e] to-[#0c1113]',
  meridian: 'from-[#2e1d20] via-[#1c141a] to-[#0e0b11]',
  conductor: 'from-[#1a1d32] via-[#12141e] to-[#090b10]',
  jade: 'from-[#30161c] via-[#1b1115] to-[#0e090c]',
  cinder: 'from-[#172838] via-[#121721] to-[#090b10]',
};

const PANEL_ACCENTS: Record<string, string> = {
  eclipse: '#8b5cf6',
  lotus: '#f59e0b',
  neon: '#38bdf8',
  alchemist: '#e2b24f',
  saltwater: '#5eead4',
  orchard: '#9fd8cb',
  meridian: '#f59e0b',
  conductor: '#a78bfa',
  jade: '#fb7185',
  cinder: '#93c5fd',
};

export function ComicPanel({ page, theme, compact = false }: ComicPanelProps) {
  const isLight = theme === 'light';
  const gradient = PANEL_GRADIENTS[page.sceneTheme] ?? PANEL_GRADIENTS.eclipse;
  const accent = PANEL_ACCENTS[page.sceneTheme] ?? '#8b5cf6';

  const dialogueLines = page.dialogue
    ? page.dialogue.split('\n').map((l) => l.trim()).filter(Boolean)
    : [];

  return (
    <article
      className={cn(
        'relative overflow-hidden transition-colors duration-200',
        isLight
          ? 'border border-neutral-300 bg-white shadow-sm'
          : 'border border-white/10 bg-[#14141a]',
        compact ? 'rounded-md' : 'rounded-sm',
      )}
    >
      {/* Visual artwork frame */}
      <div
        className={cn(
          'relative w-full overflow-hidden',
          page.imageUrl
            ? page.layoutVariant === 'wide'
              ? 'aspect-[16/10]'
              : 'aspect-[4/5] sm:aspect-[3/3.4]'
            : page.layoutVariant === 'wide'
              ? 'aspect-[16/9]'
              : 'aspect-[4/3]',
        )}
      >
        {page.imageUrl ? (
          <>
            <img
              src={page.imageUrl}
              alt={page.panelTitle || `Page ${page.pageNumber}`}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35" />
          </>
        ) : (
          <div className={cn('relative h-full w-full bg-gradient-to-br', gradient)}>
            <svg
              viewBox="0 0 800 500"
              className="absolute inset-0 h-full w-full"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id={`pg-glow-${page.id}`} cx="52%" cy="38%" r="55%">
                  <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={accent} stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="800" height="500" fill={`url(#pg-glow-${page.id})`} />
              {/* Comic speed / perspective lines */}
              <g stroke={accent} strokeOpacity="0.16" strokeWidth="1.5">
                <line x1="0" y1="0" x2="260" y2="230" />
                <line x1="800" y1="0" x2="540" y2="230" />
                <line x1="0" y1="500" x2="280" y2="270" />
                <line x1="800" y1="500" x2="520" y2="270" />
                <line x1="400" y1="0" x2="400" y2="160" />
              </g>
              {/* Atmospheric silhouette horizon */}
              <path
                d="M0 370 L120 290 L240 340 L390 250 L530 325 L670 265 L800 355 L800 500 L0 500 Z"
                fill="#09090d"
                opacity="0.72"
              />
              <circle cx="410" cy="195" r="76" fill={accent} fillOpacity="0.12" stroke={accent} strokeOpacity="0.35" strokeWidth="1.5" />
              <circle cx="410" cy="195" r="46" fill={accent} fillOpacity="0.1" />
            </svg>
          </div>
        )}

        {/* Narration caption box (top left) */}
        {page.caption && (
          <div className="absolute left-4 right-4 top-4 sm:left-6 sm:right-auto sm:max-w-md">
            <div
              className={cn(
                'rounded-sm border px-3.5 py-2.5 text-sm leading-relaxed shadow-lg',
                isLight
                  ? 'border-neutral-900 bg-[#fffdf5] text-neutral-900'
                  : 'border-white/25 bg-[#0e0e13]/92 text-[#f4f4f7]',
              )}
            >
              {page.panelTitle && (
                <p
                  className={cn(
                    'mb-1 text-[11px] font-semibold tracking-wider uppercase',
                    isLight ? 'text-violet-700' : 'text-[#a78bfa]',
                  )}
                >
                  {page.panelTitle}
                </p>
              )}
              <p>{page.caption}</p>
            </div>
          </div>
        )}

        {/* Dramatic SFX lettering */}
        {page.sfx && (
          <div
            className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 -rotate-6 select-none font-display text-2xl font-bold tracking-tight sm:text-4xl"
            style={{
              color: accent,
              textShadow: '0 2px 16px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,1)',
            }}
            aria-hidden="true"
          >
            {page.sfx}
          </div>
        )}

        {/* Speech bubbles (bottom area) */}
        {dialogueLines.length > 0 && (
          <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2 sm:inset-x-6 sm:bottom-5">
            {dialogueLines.map((line, idx) => (
              <div
                key={idx}
                className={cn(
                  'max-w-lg rounded-2xl border px-4 py-2.5 text-sm font-medium leading-snug shadow-lg',
                  idx % 2 === 1 ? 'self-end' : 'self-start',
                  isLight
                    ? 'border-neutral-900 bg-white text-neutral-950'
                    : 'border-white/20 bg-white text-[#121218]',
                )}
              >
                {line}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quiet page footer gutter */}
      <div
        className={cn(
          'flex items-center justify-between px-4 py-2 text-xs tabular-nums',
          isLight ? 'bg-neutral-50 text-neutral-500' : 'bg-[#111116] text-[#717182]',
        )}
      >
        <span>{page.panelTitle || 'Panel'}</span>
        <span>Page {page.pageNumber}</span>
      </div>
    </article>
  );
}
