import { useEffect, useState, type ReactNode } from 'react';
import {
  Bell,
  BookOpen,
  Compass,
  Home,
  LayoutDashboard,
  Library,
  Search,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { GlobalSearchModal } from './GlobalSearchModal.tsx';
import { cn, formatRelativeDate } from '../lib/utils.ts';

export type RouteView =
  | { name: 'home' }
  | { name: 'discover'; initialGenre?: string; initialQuery?: string; initialSort?: string }
  | { name: 'series'; slug: string }
  | { name: 'reader'; slug: string; chapterNumber: number }
  | { name: 'library' }
  | { name: 'profile' }
  | { name: 'admin' };

interface AppShellProps {
  route: RouteView;
  onNavigate: (next: RouteView) => void;
  children: ReactNode;
}

export function AppShell({ route, onNavigate, children }: AppShellProps) {
  const { profile, notifications, unreadCount, signIn, signingIn, markNotificationsRead } =
    useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Reader renders full-bleed without app chrome
  if (route.name === 'reader') {
    return <>{children}</>;
  }

  const navItems: Array<{ label: string; active: boolean; onClick: () => void }> = [
    {
      label: 'Home',
      active: route.name === 'home',
      onClick: () => onNavigate({ name: 'home' }),
    },
    {
      label: 'Discover',
      active: route.name === 'discover',
      onClick: () => onNavigate({ name: 'discover' }),
    },
    {
      label: 'Library',
      active: route.name === 'library',
      onClick: () => onNavigate({ name: 'library' }),
    },
    {
      label: 'Search',
      active: false,
      onClick: () => setSearchOpen(true),
    },
  ];

  if (profile?.role === 'admin') {
    navItems.push({
      label: 'Studio',
      active: route.name === 'admin',
      onClick: () => onNavigate({ name: 'admin' }),
    });
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#101014] text-[#f4f4f7]">
      {/* Strict 3-zone single-line top navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#101014]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="whitespace-nowrap shrink-0 font-display text-lg font-bold tracking-tight text-[#f4f4f7] transition-colors hover:text-[#a78bfa]"
          >
            PANELVERSE
          </button>

          {/* Zone 2: Clean single-line text links */}
          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={cn(
                  'relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors',
                  item.active
                    ? 'text-[#f4f4f7]'
                    : 'text-[#8f8fa3] hover:text-[#f4f4f7]',
                )}
              >
                {item.label}
                {item.active && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#8b5cf6]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary action / account */}
          <div className="flex shrink-0 items-center gap-2">
            {profile ? (
              <div className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    if (!notifOpen && unreadCount > 0) {
                      void markNotificationsRead();
                    }
                  }}
                  aria-label="Chapter notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[#a1a1b0] transition-colors hover:bg-white/5 hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#8b5cf6]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'profile' })}
                  className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#19191f] px-3 text-sm font-medium text-[#f4f4f7] ring-1 ring-white/10 transition-colors hover:bg-[#22222b]"
                >
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-4 w-4 text-[#a78bfa]" />
                  )}
                  <span className="hidden max-w-[110px] truncate sm:inline">{profile.username}</span>
                </button>

                {notifOpen && (
                  <div
                    className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-xl border border-white/10 bg-[#19191f] shadow-2xl"
                    role="region"
                    aria-label="Notifications"
                  >
                    <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
                      <span className="text-sm font-semibold text-[#f4f4f7]">Updates</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[#8f8fa3] hover:text-white"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.05]">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-xs text-[#8f8fa3]">
                          No chapter notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.seriesSlug) {
                                onNavigate({ name: 'series', slug: n.seriesSlug });
                              }
                            }}
                            className="block w-full px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                          >
                            <p className="text-sm font-medium text-[#f4f4f7]">{n.title}</p>
                            <p className="mt-0.5 text-xs text-[#8f8fa3]">{n.message}</p>
                            <p className="mt-1 text-[11px] text-[#717182]">
                              {formatRelativeDate(n.createdAt)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                disabled={signingIn}
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#8b5cf6] px-4 text-sm font-medium text-white transition-colors hover:bg-[#7c3aed] disabled:opacity-60"
              >
                {signingIn ? 'Signing in...' : 'Sign In'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main page content */}
      <main className="flex-1 pb-20 md:pb-12">{children}</main>

      {/* Quiet editorial footer */}
      <footer className="hidden border-t border-white/[0.06] bg-[#101014] md:block">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-8 py-8 text-xs text-[#717182] sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-semibold text-[#f4f4f7]">PANELVERSE</span>
            <span aria-hidden="true">·</span>
            <span>Original Webtoons, Manhwa, Manga &amp; Manhua</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="hover:text-[#f4f4f7]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'discover' })}
              className="hover:text-[#f4f4f7]"
            >
              Discover
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'library' })}
              className="hover:text-[#f4f4f7]"
            >
              My Library
            </button>
            <span>© 2026 PANELVERSE</span>
          </div>
        </div>
      </footer>

      {/* Mobile bottom tab bar (compact, under 15% viewport height) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-white/[0.08] bg-[#101014]/96 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <MobileTab
          icon={<Home className="h-5 w-5" />}
          label="Home"
          active={route.name === 'home'}
          onClick={() => onNavigate({ name: 'home' })}
        />
        <MobileTab
          icon={<Compass className="h-5 w-5" />}
          label="Discover"
          active={route.name === 'discover'}
          onClick={() => onNavigate({ name: 'discover' })}
        />
        <MobileTab
          icon={<Search className="h-5 w-5" />}
          label="Search"
          active={searchOpen}
          onClick={() => setSearchOpen(true)}
        />
        <MobileTab
          icon={<Library className="h-5 w-5" />}
          label="Library"
          active={route.name === 'library'}
          onClick={() => onNavigate({ name: 'library' })}
        />
        {profile?.role === 'admin' ? (
          <MobileTab
            icon={<LayoutDashboard className="h-5 w-5" />}
            label="Studio"
            active={route.name === 'admin'}
            onClick={() => onNavigate({ name: 'admin' })}
          />
        ) : (
          <MobileTab
            icon={<BookOpen className="h-5 w-5" />}
            label="Profile"
            active={route.name === 'profile'}
            onClick={() => onNavigate({ name: 'profile' })}
          />
        )}
      </nav>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectSeries={(slug) => onNavigate({ name: 'series', slug })}
      />
    </div>
  );
}

function MobileTab({
  icon,
  label,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
        active ? 'text-[#a78bfa]' : 'text-[#8f8fa3]',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
