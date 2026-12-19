import { useEffect, useState, type FormEvent } from 'react';
import { LayoutDashboard, LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { fetchGenres, updateMe } from '../services/api.ts';
import { Button, EmptyState, Skeleton } from '../components/ui/Primitives.tsx';
import type { GenreItem, ReaderMode, ReaderTheme } from '../types/domain.ts';
import type { RouteView } from '../components/AppShell.tsx';

interface ProfilePageProps {
  onNavigate: (next: RouteView) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { profile, stats, loading, signIn, signOut, refreshProfile } = useAuth();
  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [favGenres, setFavGenres] = useState<string[]>([]);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('dark');
  const [readerMode, setReaderMode] = useState<ReaderMode>('vertical');
  const [readerWidth, setReaderWidth] = useState<number>(780);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Profile — PANELVERSE';
    fetchGenres()
      .then(setGenres)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!profile) return;
    setUsername(profile.username);
    setBio(profile.bio);
    setFavGenres(profile.favouriteGenres);
    setReaderTheme(profile.readerTheme);
    setReaderMode(profile.readerMode);
    setReaderWidth(profile.readerWidth);
  }, [profile]);

  const toggleGenre = (slug: string) => {
    setFavGenres((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await updateMe({
        username: username.trim(),
        bio: bio.trim(),
        favouriteGenres: favGenres,
        readerTheme,
        readerMode,
        readerWidth,
      });
      await refreshProfile();
      setNotice('Account settings saved.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          icon={<User className="h-10 w-10" />}
          title="Your Reader Profile"
          description="Sign in to track reading statistics, favorite genres, and personalized recommendations."
          action={<Button onClick={() => void signIn()}>Sign in with Google</Button>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header card */}
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-white/[0.06] bg-[#19191f] p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.username}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-full object-cover ring-2 ring-[#8b5cf6]/40"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#22222b] text-[#a78bfa]">
              <User className="h-7 w-7" />
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f4f4f7]">{profile.username}</h1>
            <p className="text-sm text-[#8f8fa3]">
              {profile.email} · {profile.role === 'admin' ? 'Administrator' : 'Member'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profile.role === 'admin' && (
            <Button variant="secondary" onClick={() => onNavigate({ name: 'admin' })}>
              <LayoutDashboard className="h-4 w-4" />
              Open Studio
            </Button>
          )}
          <Button variant="ghost" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </div>

      {/* Reading Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Bookmarks', value: stats.totalBookmarks },
          { label: 'Series Read', value: stats.chaptersRead },
          { label: 'Completed', value: stats.completedSeries },
          { label: 'Reviews', value: stats.reviewsWritten },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-white/[0.06] bg-[#19191f]/70 px-4 py-4"
          >
            <p className="font-display text-2xl font-bold text-[#f4f4f7] tabular-nums">{s.value}</p>
            <p className="mt-0.5 text-xs text-[#8f8fa3]">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Settings Form */}
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-white/[0.06] bg-[#19191f]/70 p-6"
      >
        <h2 className="font-display text-xl font-semibold text-[#f4f4f7]">Account &amp; Reader Settings</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium text-[#a1a1b0]">
            <span>Username</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
              required
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#a1a1b0]">
            <span>Default Reader Mode</span>
            <select
              value={readerMode}
              onChange={(e) => setReaderMode(e.target.value as ReaderMode)}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
            >
              <option value="vertical">Vertical Continuous Scroll</option>
              <option value="single">Single Page</option>
              <option value="double">Double Page Spread</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1.5 text-xs font-medium text-[#a1a1b0]">
          <span>Bio</span>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell fellow readers what genres you enjoy..."
            className="w-full resize-none rounded-lg border border-white/10 bg-[#101014] px-3 py-2 text-sm text-[#f4f4f7] placeholder-[#717182] focus:border-[#8b5cf6] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium text-[#a1a1b0]">
            <span>Default Reader Theme</span>
            <select
              value={readerTheme}
              onChange={(e) => setReaderTheme(e.target.value as ReaderTheme)}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#101014] px-3 text-sm text-[#f4f4f7] focus:border-[#8b5cf6] focus:outline-none"
            >
              <option value="dark">Dark Slate</option>
              <option value="light">Paper Light</option>
            </select>
          </label>
          <div className="space-y-1.5 text-xs font-medium text-[#a1a1b0]">
            <div className="flex items-center justify-between">
              <span>Default Reading Width</span>
              <span className="font-mono text-[#c4b5fd] tabular-nums">{readerWidth}px</span>
            </div>
            <input
              type="range"
              min={520}
              max={1200}
              step={20}
              value={readerWidth}
              onChange={(e) => setReaderWidth(Number(e.target.value))}
              className="mt-2 w-full accent-[#8b5cf6]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[#a1a1b0]">
            Favourite Genres (used to personalize Home recommendations)
          </p>
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => {
              const active = favGenres.includes(g.slug);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleGenre(g.slug)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#8b5cf6] text-white'
                      : 'bg-[#101014] text-[#a1a1b0] hover:text-white'
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4 pt-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
          {notice && <span className="text-xs text-[#a78bfa]">{notice}</span>}
        </div>
      </form>
    </div>
  );
}
