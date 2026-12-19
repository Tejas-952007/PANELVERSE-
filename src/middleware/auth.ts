import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/queries.ts';

export interface AppUserRecord {
  id: number;
  uid: string;
  email: string;
  username: string;
  bio: string;
  avatarUrl: string;
  favouriteGenres: string;
  role: string;
  readerTheme: string;
  readerMode: string;
  readerWidth: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  appUser?: AppUserRecord;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Please sign in.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const email = decoded.email ?? '';
    const displayName =
      typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : email.split('@')[0] || 'Reader';
    const picture = typeof decoded.picture === 'string' ? decoded.picture : '';
    req.appUser = await getOrCreateUser(decoded.uid, email, displayName, picture);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Session expired or invalid.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const email = decoded.email ?? '';
    const displayName =
      typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : email.split('@')[0] || 'Reader';
    const picture = typeof decoded.picture === 'string' ? decoded.picture : '';
    req.appUser = await getOrCreateUser(decoded.uid, email, displayName, picture);
  } catch {
    // Continue unauthenticated for optional routes
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.appUser) {
    res.status(401).json({ error: 'Unauthorized: Please sign in.' });
    return;
  }
  if (req.appUser.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Administrator access required.' });
    return;
  }
  next();
};
