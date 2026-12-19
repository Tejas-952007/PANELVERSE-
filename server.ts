import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  adminAddPage,
  adminCreateChapter,
  adminCreateGenre,
  adminCreateSeries,
  adminDeleteGenre,
  adminDeleteSeries,
  adminListChaptersForSeries,
  adminListComments,
  adminListUsers,
  adminModerateComment,
  adminUpdateSeries,
  adminUpdateUserRole,
  createComment,
  discoverSeries,
  flagComment,
  getAdminStats,
  getHomeData,
  getReaderChapter,
  getSeriesDetailBySlug,
  getUserLibrary,
  getUserNotifications,
  getUserStats,
  listGenres,
  markNotificationsRead,
  removeBookmark,
  saveReadingProgress,
  updateUserProfile,
  upsertBookmark,
  upsertRating,
} from './src/db/queries.ts';
import { optionalAuth, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { isSafeUrl } from './src/lib/utils.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const safeUrlSchema = z
  .string()
  .optional()
  .default('')
  .refine((v) => !v || isSafeUrl(v), { message: 'Only http(s) or local relative URLs are allowed' });

function parsePositiveInt(val: unknown): number | null {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

// Health check (no DB probe on boot)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Public catalog routes
app.get('/api/home', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const favGenres = req.appUser?.favouriteGenres
      ? req.appUser.favouriteGenres.split(',').filter(Boolean)
      : [];
    const data = await getHomeData(req.appUser?.id, favGenres);
    res.json(data);
  } catch (error) {
    console.error('GET /api/home error:', error);
    res.status(500).json({ error: 'Unable to load home feed.' });
  }
});

app.get('/api/genres', async (_req: Request, res: Response) => {
  try {
    const items = await listGenres(true);
    res.json({ genres: items });
  } catch (error) {
    console.error('GET /api/genres error:', error);
    res.status(500).json({ error: 'Unable to load genres.' });
  }
});

app.get('/api/series', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const sortParam = String(req.query['sort'] ?? 'popular');
    const validSort = ['trending', 'popular', 'latest', 'rating', 'title'].includes(sortParam)
      ? (sortParam as 'trending' | 'popular' | 'latest' | 'rating' | 'title')
      : 'popular';

    const result = await discoverSeries({
      query: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
      genre: typeof req.query['genre'] === 'string' ? req.query['genre'] : undefined,
      format: typeof req.query['format'] === 'string' ? req.query['format'] : undefined,
      status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
      sort: validSort,
      page: Number(req.query['page']) || 1,
      limit: Number(req.query['limit']) || 12,
      userId: req.appUser?.id,
    });
    res.json(result);
  } catch (error) {
    console.error('GET /api/series error:', error);
    res.status(500).json({ error: 'Unable to load catalog.' });
  }
});

app.get('/api/series/:slug', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const slug = String(req.params['slug'] ?? '').trim();
    if (!slug) {
      res.status(400).json({ error: 'Invalid series identifier.' });
      return;
    }
    const detail = await getSeriesDetailBySlug(slug, req.appUser?.id);
    if (!detail) {
      res.status(404).json({ error: 'Series not found.' });
      return;
    }
    res.json({ series: detail });
  } catch (error) {
    console.error('GET /api/series/:slug error:', error);
    res.status(500).json({ error: 'Unable to load series details.' });
  }
});

app.get('/api/reader/:slug/:chapterNumber', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const slug = String(req.params['slug'] ?? '').trim();
    const chNum = Number(req.params['chapterNumber']);
    if (!slug || Number.isNaN(chNum)) {
      res.status(400).json({ error: 'Invalid chapter request.' });
      return;
    }
    const payload = await getReaderChapter(slug, chNum, req.appUser?.id);
    if (!payload) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }
    res.json(payload);
  } catch (error) {
    console.error('GET /api/reader error:', error);
    res.status(500).json({ error: 'Unable to load chapter.' });
  }
});

// Authenticated user routes
app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const u = req.appUser!;
    const [stats, notifs] = await Promise.all([
      getUserStats(u.id),
      getUserNotifications(u.id),
    ]);
    res.json({
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        username: u.username,
        bio: u.bio,
        avatarUrl: u.avatarUrl,
        favouriteGenres: u.favouriteGenres ? u.favouriteGenres.split(',').filter(Boolean) : [],
        role: u.role,
        readerTheme: u.readerTheme,
        readerMode: u.readerMode,
        readerWidth: u.readerWidth,
        createdAt: u.createdAt.toISOString(),
      },
      stats,
      notifications: notifs,
    });
  } catch (error) {
    console.error('GET /api/me error:', error);
    res.status(500).json({ error: 'Unable to load account.' });
  }
});

const updateProfileSchema = z.object({
  username: z.string().min(2).max(40).optional(),
  bio: z.string().max(300).optional(),
  favouriteGenres: z.array(z.string().max(40)).max(12).optional(),
  readerTheme: z.enum(['dark', 'light']).optional(),
  readerMode: z.enum(['vertical', 'single', 'double']).optional(),
  readerWidth: z.number().int().min(520).max(1280).optional(),
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile settings.', issues: parsed.error.issues });
      return;
    }
    const updated = await updateUserProfile(req.appUser!.id, parsed.data);
    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        username: updated.username,
        bio: updated.bio,
        avatarUrl: updated.avatarUrl,
        favouriteGenres: updated.favouriteGenres
          ? updated.favouriteGenres.split(',').filter(Boolean)
          : [],
        role: updated.role,
        readerTheme: updated.readerTheme,
        readerMode: updated.readerMode,
        readerWidth: updated.readerWidth,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('PATCH /api/me error:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.get('/api/library', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const library = await getUserLibrary(req.appUser!.id);
    res.json(library);
  } catch (error) {
    console.error('GET /api/library error:', error);
    res.status(500).json({ error: 'Unable to load library.' });
  }
});

const bookmarkSchema = z.object({
  seriesId: z.number().int().positive(),
  listStatus: z.enum(['reading', 'completed', 'plan_to_read', 'on_hold']),
});

app.put('/api/bookmarks', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = bookmarkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bookmark request.' });
      return;
    }
    const row = await upsertBookmark(req.appUser!.id, parsed.data.seriesId, parsed.data.listStatus);
    res.json({ bookmark: row });
  } catch (error) {
    console.error('PUT /api/bookmarks error:', error);
    res.status(500).json({ error: 'Unable to save bookmark.' });
  }
});

app.delete('/api/bookmarks/:seriesId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const seriesId = parsePositiveInt(req.params['seriesId']);
    if (!seriesId) {
      res.status(400).json({ error: 'Invalid series ID.' });
      return;
    }
    await removeBookmark(req.appUser!.id, seriesId);
    res.json({ removed: true });
  } catch (error) {
    console.error('DELETE /api/bookmarks error:', error);
    res.status(500).json({ error: 'Unable to remove bookmark.' });
  }
});

const progressSchema = z.object({
  seriesId: z.number().int().positive(),
  chapterId: z.number().int().positive(),
  pageNumber: z.number().int().min(1).max(2000),
  progressPercent: z.number().min(0).max(100),
  completed: z.boolean().optional().default(false),
});

app.put('/api/progress', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reading progress payload.' });
      return;
    }
    const row = await saveReadingProgress(
      req.appUser!.id,
      parsed.data.seriesId,
      parsed.data.chapterId,
      parsed.data.pageNumber,
      parsed.data.progressPercent,
      parsed.data.completed,
    );
    res.json({ progress: row });
  } catch (error) {
    console.error('PUT /api/progress error:', error);
    res.status(500).json({ error: 'Unable to save reading progress.' });
  }
});

const ratingSchema = z.object({
  seriesId: z.number().int().positive(),
  score: z.number().int().min(1).max(10),
  review: z.string().max(1200).optional().default(''),
});

app.put('/api/ratings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = ratingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Score must be between 1 and 10.' });
      return;
    }
    const rating = await upsertRating(
      req.appUser!.id,
      parsed.data.seriesId,
      parsed.data.score,
      parsed.data.review,
    );
    res.json({ rating });
  } catch (error) {
    console.error('PUT /api/ratings error:', error);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

const commentSchema = z.object({
  seriesId: z.number().int().positive(),
  chapterId: z.number().int().positive().nullable().optional(),
  body: z.string().min(2).max(1000),
});

app.post('/api/comments', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = commentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Comment must be between 2 and 1000 characters.' });
      return;
    }
    const comment = await createComment(
      req.appUser!.id,
      parsed.data.seriesId,
      parsed.data.body,
      parsed.data.chapterId,
    );
    res.status(201).json({ comment });
  } catch (error) {
    console.error('POST /api/comments error:', error);
    res.status(500).json({ error: 'Unable to post comment.' });
  }
});

app.post('/api/comments/:id/flag', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid comment ID.' });
      return;
    }
    await flagComment(id);
    res.json({ flagged: true });
  } catch (error) {
    console.error('POST /api/comments/:id/flag error:', error);
    res.status(500).json({ error: 'Unable to report comment.' });
  }
});

app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await markNotificationsRead(req.appUser!.id);
    res.json({ ok: true });
  } catch (error) {
    console.error('POST /api/notifications/read error:', error);
    res.status(500).json({ error: 'Unable to mark notifications read.' });
  }
});

// Admin Studio routes
app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [stats, allSeries, genreList, usersList, commentsList] = await Promise.all([
      getAdminStats(),
      discoverSeries({ includeUnpublished: true, limit: 48, sort: 'latest' }),
      listGenres(true),
      adminListUsers(),
      adminListComments(),
    ]);
    res.json({
      stats,
      series: allSeries.items,
      genres: genreList,
      users: usersList,
      comments: commentsList,
    });
  } catch (error) {
    console.error('GET /api/admin/overview error:', error);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

const createSeriesSchema = z.object({
  title: z.string().min(2).max(120),
  altTitles: z.string().max(160).optional(),
  author: z.string().min(2).max(80),
  artist: z.string().min(2).max(80),
  synopsis: z.string().min(10).max(2000),
  format: z.enum(['Webtoon', 'Manhwa', 'Manga', 'Manhua']),
  status: z.enum(['Ongoing', 'Completed', 'Hiatus']),
  coverUrl: safeUrlSchema,
  bannerUrl: safeUrlSchema,
  artworkKey: z.string().max(40).optional(),
  tags: z.string().max(300).optional(),
  releaseYear: z.number().int().min(1980).max(2035).optional(),
  isFeatured: z.boolean().optional(),
  isEditorsPick: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  isNewRelease: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  genreIds: z.array(z.number().int().positive()).optional(),
});

app.post('/api/admin/series', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createSeriesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid series data.', issues: parsed.error.issues });
      return;
    }
    const created = await adminCreateSeries(parsed.data);
    res.status(201).json({ series: created });
  } catch (error) {
    console.error('POST /api/admin/series error:', error);
    res.status(500).json({ error: 'Unable to create series.' });
  }
});

const updateSeriesSchema = createSeriesSchema.partial();

app.patch('/api/admin/series/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid series ID.' });
      return;
    }
    const parsed = updateSeriesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload.' });
      return;
    }
    const updated = await adminUpdateSeries(id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Series not found.' });
      return;
    }
    res.json({ series: updated });
  } catch (error) {
    console.error('PATCH /api/admin/series/:id error:', error);
    res.status(500).json({ error: 'Unable to update series.' });
  }
});

app.delete('/api/admin/series/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid series ID.' });
      return;
    }
    await adminDeleteSeries(id);
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/admin/series/:id error:', error);
    res.status(500).json({ error: 'Unable to delete series.' });
  }
});

app.get(
  '/api/admin/series/:id/chapters',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params['id']);
      if (!id) {
        res.status(400).json({ error: 'Invalid series ID.' });
        return;
      }
      const list = await adminListChaptersForSeries(id);
      res.json({ chapters: list });
    } catch (error) {
      console.error('GET /api/admin/series/:id/chapters error:', error);
      res.status(500).json({ error: 'Unable to load chapters.' });
    }
  },
);

const createChapterSchema = z.object({
  seriesId: z.number().int().positive(),
  chapterNumber: z.number().positive().max(9999),
  title: z.string().min(1).max(160),
  notes: z.string().max(400).optional(),
  isPublished: z.boolean().optional(),
});

app.post('/api/admin/chapters', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createChapterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chapter payload.' });
      return;
    }
    const created = await adminCreateChapter(parsed.data);
    res.status(201).json({ chapter: created });
  } catch (error) {
    console.error('POST /api/admin/chapters error:', error);
    res.status(500).json({ error: 'Unable to create chapter. Ensure chapter number is unique.' });
  }
});

const addPageSchema = z.object({
  chapterId: z.number().int().positive(),
  pageNumber: z.number().int().min(1).max(1000),
  imageUrl: safeUrlSchema,
  panelTitle: z.string().max(120).optional(),
  caption: z.string().max(600).optional(),
  dialogue: z.string().max(600).optional(),
  sfx: z.string().max(40).optional(),
  sceneTheme: z.string().max(40).optional(),
  layoutVariant: z.enum(['full', 'split', 'wide', 'dramatic']).optional(),
});

app.post('/api/admin/pages', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = addPageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid page payload.' });
      return;
    }
    const created = await adminAddPage(parsed.data);
    res.status(201).json({ page: created });
  } catch (error) {
    console.error('POST /api/admin/pages error:', error);
    res.status(500).json({ error: 'Unable to add comic page. Ensure page number is unique.' });
  }
});

const createGenreSchema = z.object({
  name: z.string().min(2).max(40),
  description: z.string().max(200).optional().default(''),
});

app.post('/api/admin/genres', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createGenreSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid genre data.' });
      return;
    }
    const genre = await adminCreateGenre(parsed.data.name, parsed.data.description);
    res.status(201).json({ genre });
  } catch (error) {
    console.error('POST /api/admin/genres error:', error);
    res.status(500).json({ error: 'Unable to create genre.' });
  }
});

app.delete('/api/admin/genres/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid genre ID.' });
      return;
    }
    await adminDeleteGenre(id);
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/admin/genres/:id error:', error);
    res.status(500).json({ error: 'Unable to delete genre.' });
  }
});

const updateRoleSchema = z.object({
  role: z.enum(['reader', 'admin']),
});

app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params['id']);
    if (!id) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const parsed = updateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    const updated = await adminUpdateUserRole(id, parsed.data.role);
    res.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/admin/users/:id/role error:', error);
    res.status(500).json({ error: 'Unable to update user role.' });
  }
});

const modCommentSchema = z.object({
  action: z.enum(['hide', 'restore', 'delete', 'unflag']),
});

app.patch(
  '/api/admin/comments/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params['id']);
      if (!id) {
        res.status(400).json({ error: 'Invalid comment ID.' });
        return;
      }
      const parsed = modCommentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid moderation action.' });
        return;
      }
      await adminModerateComment(id, parsed.data.action);
      res.json({ ok: true });
    } catch (error) {
      console.error('PATCH /api/admin/comments/:id error:', error);
      res.status(500).json({ error: 'Unable to moderate comment.' });
    }
  },
);

const PORT = Number(process.env['PORT'] ?? 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PANELVERSE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
