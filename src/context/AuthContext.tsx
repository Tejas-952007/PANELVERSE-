import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, logOut, signInWithGoogle } from '../lib/firebase.ts';
import { fetchMe, markAllNotificationsRead } from '../services/api.ts';
import type { NotificationItem, UserProfile } from '../types/domain.ts';

interface UserStats {
  totalBookmarks: number;
  chaptersRead: number;
  completedSeries: number;
  reviewsWritten: number;
  commentsPosted: number;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  stats: UserStats;
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  markNotificationsRead: () => Promise<void>;
}

const EMPTY_STATS: UserStats = {
  totalBookmarks: 0,
  chaptersRead: 0,
  completedSeries: 0,
  reviewsWritten: 0,
  commentsPosted: 0,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats>(EMPTY_STATS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setProfile(null);
      setStats(EMPTY_STATS);
      setNotifications([]);
      return;
    }
    try {
      const data = await fetchMe();
      setProfile(data.user);
      setStats(data.stats);
      setNotifications(data.notifications);
      setAuthError(null);
    } catch (err) {
      console.error('Failed to sync user profile:', err);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await refreshProfile();
      } else {
        setProfile(null);
        setStats(EMPTY_STATS);
        setNotifications([]);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [refreshProfile]);

  const signIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      await refreshProfile();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!message.toLowerCase().includes('popup-closed')) {
        setAuthError(message);
      }
    } finally {
      setSigningIn(false);
    }
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    await logOut();
    setProfile(null);
    setStats(EMPTY_STATS);
    setNotifications([]);
  }, []);

  const markRead = useCallback(async () => {
    if (!auth.currentUser) return;
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        stats,
        notifications,
        unreadCount,
        loading,
        signingIn,
        authError,
        signIn,
        signOut,
        refreshProfile,
        markNotificationsRead: markRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
