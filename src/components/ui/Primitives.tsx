import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils.ts';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8b5cf6] disabled:pointer-events-none disabled:opacity-50',
        variant === 'primary' && 'bg-[#8b5cf6] text-white hover:bg-[#7c3aed]',
        variant === 'secondary' &&
          'bg-[#19191f] text-[#f4f4f7] ring-1 ring-white/10 hover:bg-[#22222b]',
        variant === 'ghost' && 'text-[#a1a1b0] hover:bg-white/5 hover:text-[#f4f4f7]',
        variant === 'danger' && 'bg-rose-600/20 text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-600/30',
        size === 'sm' && 'min-h-[36px] px-3 py-1.5 text-xs',
        size === 'md' && 'min-h-[40px] px-4 py-2 text-sm',
        size === 'lg' && 'min-h-[44px] px-6 py-2.5 text-sm',
        className,
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-[#19191f]', className)} />;
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight text-[#f4f4f7] sm:text-2xl">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-[#8f8fa3]">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-[#a78bfa] transition-colors hover:text-[#c4b5fd]"
        >
          {actionLabel}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-[#19191f]/60 px-6 py-16 text-center">
      <div className="mb-4 text-[#717182]">{icon}</div>
      <h3 className="font-display text-lg font-semibold text-[#f4f4f7]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#8f8fa3]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 sm:flex-row sm:items-center"
    >
      <span>{message}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
