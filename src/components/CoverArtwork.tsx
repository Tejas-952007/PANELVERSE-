import { useState } from 'react';
import { cn } from '../lib/utils.ts';

interface CoverArtworkProps {
  src?: string;
  alt: string;
  title: string;
  artworkKey: string;
  className?: string;
  priority?: boolean;
}

const THEME_PALETTES: Record<
  string,
  { bg: string; accent: string; secondary: string; motif: 'moon' | 'peaks' | 'grid' | 'arch' | 'waves' }
> = {
  eclipse: {
    bg: 'from-[#18142c] via-[#12101d] to-[#0a0a0f]',
    accent: '#8b5cf6',
    secondary: '#4c1d95',
    motif: 'moon',
  },
  lotus: {
    bg: 'from-[#261419] via-[#181216] to-[#0d0c10]',
    accent: '#e11d48',
    secondary: '#f59e0b',
    motif: 'peaks',
  },
  neon: {
    bg: 'from-[#121b2b] via-[#121420] to-[#0b0b12]',
    accent: '#38bdf8',
    secondary: '#8b5cf6',
    motif: 'grid',
  },
  alchemist: {
    bg: 'from-[#122620] via-[#11191a] to-[#0b0e10]',
    accent: '#d9a441',
    secondary: '#2dd4bf',
    motif: 'arch',
  },
  saltwater: {
    bg: 'from-[#112224] via-[#10161b] to-[#0a0d11]',
    accent: '#5eead4',
    secondary: '#64748b',
    motif: 'waves',
  },
  orchard: {
    bg: 'from-[#1a2926] via-[#151a1c] to-[#0d1012]',
    accent: '#a7d7c5',
    secondary: '#f2c17d',
    motif: 'arch',
  },
  meridian: {
    bg: 'from-[#2a1a1d] via-[#1b141a] to-[#0f0c12]',
    accent: '#f59e0b',
    secondary: '#a78bfa',
    motif: 'moon',
  },
  conductor: {
    bg: 'from-[#171929] via-[#12131c] to-[#0a0b10]',
    accent: '#a78bfa',
    secondary: '#e2e8f0',
    motif: 'grid',
  },
  jade: {
    bg: 'from-[#291418] via-[#191114] to-[#0e0a0c]',
    accent: '#fb7185',
    secondary: '#34d399',
    motif: 'peaks',
  },
  cinder: {
    bg: 'from-[#152230] via-[#12151f] to-[#0a0b10]',
    accent: '#93c5fd',
    secondary: '#f59e0b',
    motif: 'waves',
  },
};

function IllustratedCover({ title, artworkKey }: { title: string; artworkKey: string }) {
  const palette = THEME_PALETTES[artworkKey] ?? THEME_PALETTES.eclipse;

  return (
    <div
      className={cn(
        'relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b p-4',
        palette.bg,
      )}
    >
      {/* Bespoke geometric illustration motif */}
      <svg
        viewBox="0 0 300 400"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
        aria-hidden="true"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id={`glow-${artworkKey}`} cx="50%" cy="32%" r="55%">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.32" />
            <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="300" height="400" fill={`url(#glow-${artworkKey})`} />

        {palette.motif === 'moon' && (
          <>
            <circle cx="150" cy="130" r="68" fill="none" stroke={palette.accent} strokeWidth="1.5" opacity="0.6" />
            <circle cx="150" cy="130" r="52" fill={palette.accent} fillOpacity="0.12" />
            <path d="M0 320 L75 230 L140 278 L215 190 L300 285 L300 400 L0 400 Z" fill="#09090d" opacity="0.88" />
            <line x1="150" y1="40" x2="150" y2="235" stroke={palette.secondary} strokeWidth="1" opacity="0.5" />
          </>
        )}
        {palette.motif === 'peaks' && (
          <>
            <circle cx="215" cy="96" r="34" fill={palette.accent} fillOpacity="0.22" />
            <path d="M-10 310 L70 190 L135 265 L205 155 L310 295 L310 400 L-10 400 Z" fill="#0b090d" opacity="0.82" />
            <path d="M-10 340 L95 250 L175 305 L245 225 L310 330 L310 400 L-10 400 Z" fill="#050508" opacity="0.95" />
            <path d="M35 215 Q155 155 265 185" fill="none" stroke={palette.secondary} strokeWidth="2" opacity="0.55" />
          </>
        )}
        {palette.motif === 'grid' && (
          <>
            <g stroke={palette.accent} strokeOpacity="0.24" strokeWidth="1">
              <line x1="0" y1="240" x2="300" y2="240" />
              <line x1="0" y1="280" x2="300" y2="280" />
              <line x1="0" y1="330" x2="300" y2="330" />
              <line x1="150" y1="150" x2="0" y2="400" />
              <line x1="150" y1="150" x2="300" y2="400" />
              <line x1="150" y1="150" x2="75" y2="400" />
              <line x1="150" y1="150" x2="225" y2="400" />
            </g>
            <rect x="44" y="90" width="28" height="150" fill="#0d1018" />
            <rect x="82" y="128" width="38" height="112" fill="#090b12" />
            <rect x="196" y="74" width="34" height="166" fill="#0d1018" />
            <rect x="238" y="118" width="26" height="122" fill="#090b12" />
            <circle cx="150" cy="145" r="22" fill={palette.secondary} fillOpacity="0.28" />
          </>
        )}
        {palette.motif === 'arch' && (
          <>
            <path d="M55 400 L55 170 A95 95 0 0 1 245 170 L245 400" fill="none" stroke={palette.accent} strokeWidth="1.5" opacity="0.55" />
            <path d="M85 400 L85 180 A65 65 0 0 1 215 180 L215 400" fill={palette.secondary} fillOpacity="0.08" />
            <circle cx="150" cy="150" r="18" fill={palette.accent} fillOpacity="0.35" />
            <line x1="150" y1="75" x2="150" y2="255" stroke={palette.accent} strokeWidth="1" opacity="0.35" />
            <line x1="90" y1="150" x2="210" y2="150" stroke={palette.accent} strokeWidth="1" opacity="0.35" />
          </>
        )}
        {palette.motif === 'waves' && (
          <>
            <circle cx="150" cy="115" r="40" fill={palette.accent} fillOpacity="0.18" />
            <path d="M0 245 Q75 215 150 245 T300 245 L300 400 L0 400 Z" fill="#0c151c" opacity="0.82" />
            <path d="M0 285 Q75 255 150 285 T300 285 L300 400 L0 400 Z" fill="#080e14" opacity="0.92" />
            <path d="M0 328 Q75 308 150 328 T300 328 L300 400 L0 400 Z" fill="#05080c" />
            <line x1="40" y1="180" x2="260" y2="180" stroke={palette.accent} strokeWidth="1" opacity="0.3" />
          </>
        )}
      </svg>

      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium tracking-wide text-white/60">
        <span>Original Edition</span>
      </div>
      <div className="relative z-10">
        <p className="font-display text-xl font-semibold leading-tight tracking-tight text-white drop-shadow-sm">
          {title}
        </p>
      </div>
    </div>
  );
}

export function CoverArtwork({
  src,
  alt,
  title,
  artworkKey,
  className,
  priority = false,
}: CoverArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={cn('relative h-full w-full overflow-hidden bg-[#19191f]', className)}>
        <IllustratedCover title={title} artworkKey={artworkKey} />
      </div>
    );
  }

  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-[#19191f]', className)}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
        className="h-full w-full object-cover object-center transition-transform duration-300 ease-out"
      />
    </div>
  );
}
