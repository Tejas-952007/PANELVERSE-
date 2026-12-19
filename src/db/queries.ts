import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  bookmarks,
  chapters,
  comments,
  genres,
  notifications,
  pages,
  ratings,
  readingProgress,
  series,
  seriesGenres,
  users,
} from './schema.ts';
import { SEED_GENRES, SEED_SERIES } from './seedData.ts';
import { slugify } from '../lib/utils.ts';
import type {
  AdminDashboardStats,
  BookmarkStatus,
  ChapterSummary,
  CommentItem,
  GenreItem,
  HomePayload,
  NotificationItem,
  RatingItem,
  ReaderChapterPayload,
  ReadingHistoryItem,
  SeriesDetail,
  SeriesFormat,
  SeriesStatus,
  SeriesSummary,
} from '../types/domain.ts';

let seedPromise: Promise<void> | null = null;
let seededConfirmed = false;

const INITIAL_ADMIN_EMAIL = (process.env['INITIAL_ADMIN_EMAIL'] || 'tejasingle137@gmail.com')
  .trim()
  .toLowerCase();

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error [${context}]:`, error);
  throw new Error('Database operation failed. Please try again shortly.', { cause: error });
}

export async function ensureSeeded(): Promise<void> {
  if (seededConfirmed) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const existing = await db.select({ id: series.id }).from(series).limit(1);
      if (existing.length > 0) {
        seededConfirmed = true;
        return;
      }

      // Seed editorial curator user for community reviews & comments
      const [curator] = await db
        .insert(users)
        .values({
          uid: 'system-editorial-curator',
          email: 'editorial@panelverse.app',
          username: 'PANELVERSE Editorial',
          bio: 'Curators and comic editors highlighting original creator-owned Webtoons and Manhwa.',
          role: 'reader',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { username: 'PANELVERSE Editorial' },
        })
        .returning();

      // Seed a second community reviewer
      const [reviewer] = await db
        .insert(users)
        .values({
          uid: 'system-community-reader',
          email: 'mina.reader@panelverse.app',
          username: 'Mina Reads',
          bio: 'Late-night manhwa reader drawn to moody dark fantasy and sci-fi mysteries.',
          role: 'reader',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { username: 'Mina Reads' },
        })
        .returning();

      // Seed genres
      const genreIdBySlug = new Map<string, number>();
      for (const g of SEED_GENRES) {
        const [inserted] = await db
          .insert(genres)
          .values({
            name: g.name,
            slug: g.slug,
            description: g.description,
          })
          .onConflictDoUpdate({
            target: genres.slug,
            set: { name: g.name, description: g.description },
          })
          .returning();
        genreIdBySlug.set(inserted.slug, inserted.id);
      }

      // Seed series, genres links, chapters, pages, reviews, comments
      for (const s of SEED_SERIES) {
        const [insertedSeries] = await db
          .insert(series)
          .values({
            slug: s.slug,
            title: s.title,
            altTitles: s.altTitles,
            author: s.author,
            artist: s.artist,
            synopsis: s.synopsis,
            format: s.format,
            status: s.status,
            coverUrl: s.coverUrl,
            bannerUrl: s.bannerUrl,
            artworkKey: s.artworkKey,
            tags: s.tags,
            releaseYear: s.releaseYear,
            viewsCount: s.viewsCount,
            isFeatured: s.isFeatured,
            isEditorsPick: s.isEditorsPick,
            isTrending: s.isTrending,
            isNewRelease: s.isNewRelease,
            isPublished: true,
          })
          .onConflictDoNothing({ target: series.slug })
          .returning();

        const targetSeries =
          insertedSeries ??
          (await db.select().from(series).where(eq(series.slug, s.slug)).limit(1))[0];
        if (!targetSeries) continue;

        for (const gs of s.genreSlugs) {
          const gid = genreIdBySlug.get(gs);
          if (gid) {
            await db
              .insert(seriesGenres)
              .values({ seriesId: targetSeries.id, genreId: gid })
              .onConflictDoNothing();
          }
        }

        for (const ch of s.chapters) {
          const pubDate = new Date(Date.now() - ch.daysAgo * 86_400_000);
          const [insertedChapter] = await db
            .insert(chapters)
            .values({
              seriesId: targetSeries.id,
              chapterNumber: ch.chapterNumber,
              title: ch.title,
              notes: ch.notes,
              isPublished: true,
              publishedAt: pubDate,
            })
            .onConflictDoNothing()
            .returning();

          if (insertedChapter) {
            for (const p of ch.pages) {
              await db
                .insert(pages)
                .values({
                  chapterId: insertedChapter.id,
                  pageNumber: p.pageNumber,
                  imageUrl: p.imageUrl ?? '',
                  panelTitle: p.panelTitle,
                  caption: p.caption,
                  dialogue: p.dialogue,
                  sfx: p.sfx,
                  sceneTheme: p.sceneTheme,
                  layoutVariant: p.layoutVariant,
                })
                .onConflictDoNothing();
            }
          }
        }

        if (curator && s.seedReviews[0]) {
          await db
            .insert(ratings)
            .values({
              userId: curator.id,
              seriesId: targetSeries.id,
              score: s.seedReviews[0].score,
              review: s.seedReviews[0].review,
            })
            .onConflictDoNothing();
        }
        if (reviewer && s.seedReviews[1]) {
          await db
            .insert(ratings)
            .values({
              userId: reviewer.id,
              seriesId: targetSeries.id,
              score: s.seedReviews[1].score,
              review: s.seedReviews[1].review,
            })
            .onConflictDoNothing();
        }
        if (reviewer && s.seedComments.length > 0) {
          const existingComments = await db
            .select({ id: comments.id })
            .from(comments)
            .where(eq(comments.seriesId, targetSeries.id))
            .limit(1);
          if (existingComments.length === 0) {
            for (const body of s.seedComments) {
              await db.insert(comments).values({
                userId: reviewer.id,
                seriesId: targetSeries.id,
                body,
              });
            }
          }
        }
      }

      seededConfirmed = true;
    } catch (error) {
      seedPromise = null;
      wrapDbError('ensureSeeded', error);
    }
  })();

  return seedPromise;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName: string,
  avatarUrl: string,
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const isInitialAdmin =
      Boolean(INITIAL_ADMIN_EMAIL) && normalizedEmail === INITIAL_ADMIN_EMAIL;

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      const needsRoleUpgrade = isInitialAdmin && existing[0].role !== 'admin';
      const [updated] = await db
        .update(users)
        .set({
          email,
          avatarUrl: existing[0].avatarUrl || avatarUrl,
          role: needsRoleUpgrade ? 'admin' : existing[0].role,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        username: displayName || 'Reader',
        avatarUrl,
        role: isInitialAdmin ? 'admin' : 'reader',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    // Welcome notification for new user
    await db.insert(notifications).values({
      userId: created.id,
      title: 'Welcome to PANELVERSE',
      message: 'Bookmark series to receive instant updates when new chapters drop.',
    });

    return created;
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function updateUserProfile(
  userId: number,
  input: {
    username?: string;
    bio?: string;
    favouriteGenres?: string[];
    readerTheme?: string;
    readerMode?: string;
    readerWidth?: number;
  },
) {
  try {
    const patch: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.username !== undefined) patch.username = input.username.trim();
    if (input.bio !== undefined) patch.bio = input.bio.trim();
    if (input.favouriteGenres !== undefined) {
      patch.favouriteGenres = input.favouriteGenres.join(',');
    }
    if (input.readerTheme !== undefined) patch.readerTheme = input.readerTheme;
    if (input.readerMode !== undefined) patch.readerMode = input.readerMode;
    if (input.readerWidth !== undefined) patch.readerWidth = input.readerWidth;

    const [updated] = await db.update(users).set(patch).where(eq(users.id, userId)).returning();
    return updated;
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function listGenres(includeCounts = true): Promise<GenreItem[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(genres).orderBy(asc(genres.name));
    if (!includeCounts) {
      return rows.map((g) => ({ id: g.id, name: g.name, slug: g.slug, description: g.description }));
    }
    const counts = await db
      .select({
        genreId: seriesGenres.genreId,
        cnt: sql<number>`count(*)::int`,
      })
      .from(seriesGenres)
      .innerJoin(series, eq(series.id, seriesGenres.seriesId))
      .where(eq(series.isPublished, true))
      .groupBy(seriesGenres.genreId);

    const countMap = new Map<number, number>(counts.map((c) => [c.genreId, c.cnt]));
    return rows.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      seriesCount: countMap.get(g.id) ?? 0,
    }));
  } catch (error) {
    wrapDbError('listGenres', error);
  }
}

async function hydrateSeriesSummaries(
  rawSeries: Array<typeof series.$inferSelect>,
  userId?: number,
): Promise<SeriesSummary[]> {
  if (rawSeries.length === 0) return [];
  const ids = rawSeries.map((s) => s.id);

  const [genreLinks, chapterRows, ratingRows, bookmarkRows, userBookmarkRows, userProgressRows] =
    await Promise.all([
      db
        .select({
          seriesId: seriesGenres.seriesId,
          id: genres.id,
          name: genres.name,
          slug: genres.slug,
          description: genres.description,
        })
        .from(seriesGenres)
        .innerJoin(genres, eq(genres.id, seriesGenres.genreId))
        .where(inArray(seriesGenres.seriesId, ids)),
      db
        .select({
          id: chapters.id,
          seriesId: chapters.seriesId,
          chapterNumber: chapters.chapterNumber,
          title: chapters.title,
          publishedAt: chapters.publishedAt,
          isPublished: chapters.isPublished,
        })
        .from(chapters)
        .where(and(inArray(chapters.seriesId, ids), eq(chapters.isPublished, true)))
        .orderBy(desc(chapters.chapterNumber)),
      db
        .select({
          seriesId: ratings.seriesId,
          avgScore: sql<number>`coalesce(avg(${ratings.score}), 0)::float`,
          cnt: sql<number>`count(*)::int`,
        })
        .from(ratings)
        .where(inArray(ratings.seriesId, ids))
        .groupBy(ratings.seriesId),
      db
        .select({
          seriesId: bookmarks.seriesId,
          cnt: sql<number>`count(*)::int`,
        })
        .from(bookmarks)
        .where(inArray(bookmarks.seriesId, ids))
        .groupBy(bookmarks.seriesId),
      userId
        ? db
            .select()
            .from(bookmarks)
            .where(and(eq(bookmarks.userId, userId), inArray(bookmarks.seriesId, ids)))
        : Promise.resolve([]),
      userId
        ? db
            .select({
              seriesId: readingProgress.seriesId,
              chapterId: readingProgress.chapterId,
              chapterNumber: chapters.chapterNumber,
              pageNumber: readingProgress.pageNumber,
              progressPercent: readingProgress.progressPercent,
              completed: readingProgress.completed,
              updatedAt: readingProgress.updatedAt,
            })
            .from(readingProgress)
            .innerJoin(chapters, eq(chapters.id, readingProgress.chapterId))
            .where(and(eq(readingProgress.userId, userId), inArray(readingProgress.seriesId, ids)))
        : Promise.resolve([]),
    ]);

  const genresMap = new Map<number, GenreItem[]>();
  for (const gl of genreLinks) {
    const arr = genresMap.get(gl.seriesId) ?? [];
    arr.push({ id: gl.id, name: gl.name, slug: gl.slug, description: gl.description });
    genresMap.set(gl.seriesId, arr);
  }

  const chapterStatsMap = new Map<
    number,
    { count: number; latestNum: number | null; latestTitle: string | null; latestAt: string | null }
  >();
  for (const ch of chapterRows) {
    const cur = chapterStatsMap.get(ch.seriesId);
    if (!cur) {
      chapterStatsMap.set(ch.seriesId, {
        count: 1,
        latestNum: ch.chapterNumber,
        latestTitle: ch.title,
        latestAt: ch.publishedAt.toISOString(),
      });
    } else {
      cur.count += 1;
    }
  }

  const ratingMap = new Map<number, { avg: number; cnt: number }>(
    ratingRows.map((r) => [r.seriesId, { avg: Number(r.avgScore.toFixed(1)), cnt: r.cnt }]),
  );
  const bookmarkCountMap = new Map<number, number>(bookmarkRows.map((b) => [b.seriesId, b.cnt]));
  const userBookmarkMap = new Map<number, BookmarkStatus>(
    userBookmarkRows.map((b) => [b.seriesId, b.listStatus as BookmarkStatus]),
  );
  const userProgressMap = new Map(
    userProgressRows.map((p) => [
      p.seriesId,
      {
        chapterId: p.chapterId,
        chapterNumber: p.chapterNumber,
        pageNumber: p.pageNumber,
        progressPercent: p.progressPercent,
        completed: p.completed,
        updatedAt: p.updatedAt.toISOString(),
      },
    ]),
  );

  return rawSeries.map((s) => {
    const chStats = chapterStatsMap.get(s.id) ?? {
      count: 0,
      latestNum: null,
      latestTitle: null,
      latestAt: null,
    };
    const rStats = ratingMap.get(s.id) ?? { avg: 0, cnt: 0 };
    return {
      id: s.id,
      slug: s.slug,
      title: s.title,
      altTitles: s.altTitles,
      author: s.author,
      artist: s.artist,
      synopsis: s.synopsis,
      format: s.format as SeriesFormat,
      status: s.status as SeriesStatus,
      coverUrl: s.coverUrl,
      bannerUrl: s.bannerUrl,
      artworkKey: s.artworkKey,
      tags: s.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      releaseYear: s.releaseYear,
      viewsCount: s.viewsCount,
      isFeatured: s.isFeatured,
      isEditorsPick: s.isEditorsPick,
      isTrending: s.isTrending,
      isNewRelease: s.isNewRelease,
      isPublished: s.isPublished,
      genres: genresMap.get(s.id) ?? [],
      chapterCount: chStats.count,
      latestChapterNumber: chStats.latestNum,
      latestChapterTitle: chStats.latestTitle,
      latestChapterAt: chStats.latestAt,
      avgRating: rStats.avg,
      ratingCount: rStats.cnt,
      bookmarkCount: bookmarkCountMap.get(s.id) ?? 0,
      userBookmarkStatus: userBookmarkMap.get(s.id) ?? null,
      userProgress: userProgressMap.get(s.id) ?? null,
      updatedAt: s.updatedAt.toISOString(),
    };
  });
}

export async function getHomeData(userId?: number, favGenreSlugs: string[] = []): Promise<HomePayload> {
  try {
    await ensureSeeded();
    const allPublished = await db
      .select()
      .from(series)
      .where(eq(series.isPublished, true))
      .orderBy(desc(series.viewsCount));

    const hydrated = await hydrateSeriesSummaries(allPublished, userId);
    const featured = hydrated.find((s) => s.isFeatured) ?? hydrated[0] ?? null;
    const trending = hydrated.filter((s) => s.isTrending).slice(0, 6);
    const popularManhwa = hydrated.filter((s) => s.format === 'Manhwa').slice(0, 6);
    const recentlyUpdated = [...hydrated]
      .sort((a, b) => {
        const at = a.latestChapterAt ? new Date(a.latestChapterAt).getTime() : 0;
        const bt = b.latestChapterAt ? new Date(b.latestChapterAt).getTime() : 0;
        return bt - at;
      })
      .slice(0, 6);
    const newReleases = hydrated.filter((s) => s.isNewRelease).slice(0, 6);
    const editorsPicks = hydrated.filter((s) => s.isEditorsPick).slice(0, 6);

    const recommended =
      favGenreSlugs.length > 0
        ? [...hydrated].sort((a, b) => {
            const scoreA = a.genres.filter((g) => favGenreSlugs.includes(g.slug)).length;
            const scoreB = b.genres.filter((g) => favGenreSlugs.includes(g.slug)).length;
            if (scoreB !== scoreA) return scoreB - scoreA;
            return b.avgRating - a.avgRating;
          })
        : [...hydrated].sort((a, b) => b.avgRating - a.avgRating);

    const continueReading = userId ? await getUserReadingHistory(userId, 6) : [];
    const genreList = await listGenres(true);

    return {
      featured,
      trending,
      popularManhwa,
      recentlyUpdated,
      newReleases,
      editorsPicks,
      continueReading,
      recommended: recommended.slice(0, 6),
      genres: genreList,
    };
  } catch (error) {
    wrapDbError('getHomeData', error);
  }
}

export interface DiscoverParams {
  query?: string;
  genre?: string;
  format?: string;
  status?: string;
  sort?: 'trending' | 'popular' | 'latest' | 'rating' | 'title';
  page?: number;
  limit?: number;
  userId?: number;
  includeUnpublished?: boolean;
}

export async function discoverSeries(params: DiscoverParams): Promise<{
  items: SeriesSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  try {
    await ensureSeeded();
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(48, Math.max(1, params.limit ?? 12));

    const conditions = [];
    if (!params.includeUnpublished) {
      conditions.push(eq(series.isPublished, true));
    }
    if (params.format && params.format !== 'all') {
      conditions.push(eq(series.format, params.format));
    }
    if (params.status && params.status !== 'all') {
      conditions.push(eq(series.status, params.status));
    }
    if (params.query && params.query.trim()) {
      const q = `%${params.query.trim()}%`;
      conditions.push(
        or(
          ilike(series.title, q),
          ilike(series.altTitles, q),
          ilike(series.author, q),
          ilike(series.artist, q),
          ilike(series.tags, q),
        ),
      );
    }

    if (params.genre && params.genre !== 'all') {
      const genreMatches = await db
        .select({ seriesId: seriesGenres.seriesId })
        .from(seriesGenres)
        .innerJoin(genres, eq(genres.id, seriesGenres.genreId))
        .where(eq(genres.slug, params.genre));
      const matchedIds = genreMatches.map((m) => m.seriesId);
      if (matchedIds.length === 0) {
        return { items: [], total: 0, page, limit, totalPages: 1 };
      }
      conditions.push(inArray(series.id, matchedIds));
    }

    const rawRows =
      conditions.length > 0
        ? await db
            .select()
            .from(series)
            .where(and(...conditions))
            .orderBy(desc(series.viewsCount))
        : await db.select().from(series).orderBy(desc(series.viewsCount));

    let hydrated = await hydrateSeriesSummaries(rawRows, params.userId);

    switch (params.sort) {
      case 'trending':
        hydrated.sort((a, b) => Number(b.isTrending) - Number(a.isTrending) || b.viewsCount - a.viewsCount);
        break;
      case 'latest':
        hydrated.sort((a, b) => {
          const at = a.latestChapterAt ? new Date(a.latestChapterAt).getTime() : 0;
          const bt = b.latestChapterAt ? new Date(b.latestChapterAt).getTime() : 0;
          return bt - at;
        });
        break;
      case 'rating':
        hydrated.sort((a, b) => b.avgRating - a.avgRating || b.ratingCount - a.ratingCount);
        break;
      case 'title':
        hydrated.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'popular':
      default:
        hydrated.sort((a, b) => b.viewsCount - a.viewsCount);
        break;
    }

    const total = hydrated.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const items = hydrated.slice(offset, offset + limit);

    return { items, total, page, limit, totalPages };
  } catch (error) {
    wrapDbError('discoverSeries', error);
  }
}

export async function getSeriesDetailBySlug(
  slug: string,
  userId?: number,
): Promise<SeriesDetail | null> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(series).where(eq(series.slug, slug)).limit(1);
    const row = rows[0];
    if (!row || !row.isPublished) return null;

    const [summary] = await hydrateSeriesSummaries([row], userId);
    if (!summary) return null;

    const [chapterRows, reviewRows, commentRows] = await Promise.all([
      db
        .select({
          id: chapters.id,
          seriesId: chapters.seriesId,
          chapterNumber: chapters.chapterNumber,
          title: chapters.title,
          notes: chapters.notes,
          isPublished: chapters.isPublished,
          publishedAt: chapters.publishedAt,
          pageCount: sql<number>`(select count(*)::int from pages where pages.chapter_id = ${chapters.id})`,
        })
        .from(chapters)
        .where(and(eq(chapters.seriesId, row.id), eq(chapters.isPublished, true)))
        .orderBy(desc(chapters.chapterNumber)),
      db
        .select({
          id: ratings.id,
          userId: ratings.userId,
          username: users.username,
          avatarUrl: users.avatarUrl,
          score: ratings.score,
          review: ratings.review,
          createdAt: ratings.createdAt,
        })
        .from(ratings)
        .innerJoin(users, eq(users.id, ratings.userId))
        .where(eq(ratings.seriesId, row.id))
        .orderBy(desc(ratings.createdAt)),
      db
        .select({
          id: comments.id,
          userId: comments.userId,
          seriesId: comments.seriesId,
          chapterId: comments.chapterId,
          username: users.username,
          avatarUrl: users.avatarUrl,
          body: comments.body,
          isFlagged: comments.isFlagged,
          isHidden: comments.isHidden,
          createdAt: comments.createdAt,
        })
        .from(comments)
        .innerJoin(users, eq(users.id, comments.userId))
        .where(and(eq(comments.seriesId, row.id), eq(comments.isHidden, false)))
        .orderBy(desc(comments.createdAt)),
    ]);

    const userRatingRow = userId ? reviewRows.find((r) => r.userId === userId) : undefined;

    return {
      ...summary,
      chapters: chapterRows.map((c) => ({
        ...c,
        publishedAt: c.publishedAt.toISOString(),
      })),
      reviews: reviewRows.map((r) => ({
        id: r.id,
        userId: r.userId,
        username: r.username,
        avatarUrl: r.avatarUrl,
        score: r.score,
        review: r.review,
        createdAt: r.createdAt.toISOString(),
      })),
      userRating: userRatingRow
        ? { score: userRatingRow.score, review: userRatingRow.review }
        : null,
      comments: commentRows.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    wrapDbError('getSeriesDetailBySlug', error);
  }
}

export async function getReaderChapter(
  slug: string,
  chapterNumber: number,
  userId?: number,
): Promise<ReaderChapterPayload | null> {
  try {
    await ensureSeeded();
    const sRows = await db.select().from(series).where(eq(series.slug, slug)).limit(1);
    const sRow = sRows[0];
    if (!sRow || !sRow.isPublished) return null;

    const allChRows = await db
      .select({
        id: chapters.id,
        seriesId: chapters.seriesId,
        chapterNumber: chapters.chapterNumber,
        title: chapters.title,
        notes: chapters.notes,
        isPublished: chapters.isPublished,
        publishedAt: chapters.publishedAt,
        pageCount: sql<number>`(select count(*)::int from pages where pages.chapter_id = ${chapters.id})`,
      })
      .from(chapters)
      .where(and(eq(chapters.seriesId, sRow.id), eq(chapters.isPublished, true)))
      .orderBy(asc(chapters.chapterNumber));

    const currentIdx = allChRows.findIndex(
      (c) => Math.abs(c.chapterNumber - chapterNumber) < 0.001,
    );
    if (currentIdx === -1) return null;
    const ch = allChRows[currentIdx];

    // Increment series view count lazily
    await db
      .update(series)
      .set({ viewsCount: sql`${series.viewsCount} + 1` })
      .where(eq(series.id, sRow.id));

    const pageRows = await db
      .select()
      .from(pages)
      .where(eq(pages.chapterId, ch.id))
      .orderBy(asc(pages.pageNumber));

    let savedProgress: ReaderChapterPayload['savedProgress'] = null;
    if (userId) {
      const pRows = await db
        .select()
        .from(readingProgress)
        .where(
          and(
            eq(readingProgress.userId, userId),
            eq(readingProgress.seriesId, sRow.id),
            eq(readingProgress.chapterId, ch.id),
          ),
        )
        .limit(1);
      if (pRows[0]) {
        savedProgress = {
          pageNumber: pRows[0].pageNumber,
          progressPercent: pRows[0].progressPercent,
          completed: pRows[0].completed,
        };
      }
    }

    const prev = currentIdx > 0 ? allChRows[currentIdx - 1] : null;
    const next = currentIdx < allChRows.length - 1 ? allChRows[currentIdx + 1] : null;

    return {
      series: {
        id: sRow.id,
        slug: sRow.slug,
        title: sRow.title,
        author: sRow.author,
        artist: sRow.artist,
        format: sRow.format as SeriesFormat,
        coverUrl: sRow.coverUrl,
        artworkKey: sRow.artworkKey,
      },
      chapter: {
        ...ch,
        publishedAt: ch.publishedAt.toISOString(),
      },
      pages: pageRows.map((p) => ({
        id: p.id,
        chapterId: p.chapterId,
        pageNumber: p.pageNumber,
        imageUrl: p.imageUrl,
        panelTitle: p.panelTitle,
        caption: p.caption,
        dialogue: p.dialogue,
        sfx: p.sfx,
        sceneTheme: p.sceneTheme,
        layoutVariant: p.layoutVariant,
      })),
      allChapters: allChRows.map((c) => ({
        ...c,
        publishedAt: c.publishedAt.toISOString(),
      })),
      prevChapter: prev ? { id: prev.id, chapterNumber: prev.chapterNumber, title: prev.title } : null,
      nextChapter: next ? { id: next.id, chapterNumber: next.chapterNumber, title: next.title } : null,
      savedProgress,
    };
  } catch (error) {
    wrapDbError('getReaderChapter', error);
  }
}

export async function getUserLibrary(userId: number): Promise<{
  bookmarks: SeriesSummary[];
  history: ReadingHistoryItem[];
}> {
  try {
    await ensureSeeded();
    const bmRows = await db
      .select({ seriesId: bookmarks.seriesId })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .orderBy(desc(bookmarks.updatedAt));

    let bookmarkedSeries: SeriesSummary[] = [];
    if (bmRows.length > 0) {
      const sRows = await db
        .select()
        .from(series)
        .where(inArray(series.id, bmRows.map((b) => b.seriesId)));
      bookmarkedSeries = await hydrateSeriesSummaries(sRows, userId);
    }

    const history = await getUserReadingHistory(userId, 24);
    return { bookmarks: bookmarkedSeries, history };
  } catch (error) {
    wrapDbError('getUserLibrary', error);
  }
}

export async function getUserReadingHistory(
  userId: number,
  limit = 12,
): Promise<ReadingHistoryItem[]> {
  try {
    const rows = await db
      .select({
        id: readingProgress.id,
        seriesId: readingProgress.seriesId,
        seriesSlug: series.slug,
        seriesTitle: series.title,
        coverUrl: series.coverUrl,
        artworkKey: series.artworkKey,
        format: series.format,
        chapterId: readingProgress.chapterId,
        chapterNumber: chapters.chapterNumber,
        chapterTitle: chapters.title,
        pageNumber: readingProgress.pageNumber,
        progressPercent: readingProgress.progressPercent,
        completed: readingProgress.completed,
        updatedAt: readingProgress.updatedAt,
      })
      .from(readingProgress)
      .innerJoin(series, eq(series.id, readingProgress.seriesId))
      .innerJoin(chapters, eq(chapters.id, readingProgress.chapterId))
      .where(eq(readingProgress.userId, userId))
      .orderBy(desc(readingProgress.updatedAt))
      .limit(limit);

    return rows.map((r) => ({
      ...r,
      format: r.format as SeriesFormat,
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('getUserReadingHistory', error);
  }
}

export async function upsertBookmark(userId: number, seriesId: number, listStatus: BookmarkStatus) {
  try {
    const [row] = await db
      .insert(bookmarks)
      .values({ userId, seriesId, listStatus, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [bookmarks.userId, bookmarks.seriesId],
        set: { listStatus, updatedAt: new Date() },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('upsertBookmark', error);
  }
}

export async function removeBookmark(userId: number, seriesId: number) {
  try {
    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.seriesId, seriesId)));
  } catch (error) {
    wrapDbError('removeBookmark', error);
  }
}

export async function saveReadingProgress(
  userId: number,
  seriesId: number,
  chapterId: number,
  pageNumber: number,
  progressPercent: number,
  completed: boolean,
) {
  try {
    const [row] = await db
      .insert(readingProgress)
      .values({
        userId,
        seriesId,
        chapterId,
        pageNumber,
        progressPercent: Math.max(0, Math.min(100, Math.round(progressPercent))),
        completed,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [readingProgress.userId, readingProgress.seriesId],
        set: {
          chapterId,
          pageNumber,
          progressPercent: Math.max(0, Math.min(100, Math.round(progressPercent))),
          completed,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('saveReadingProgress', error);
  }
}

export async function upsertRating(
  userId: number,
  seriesId: number,
  score: number,
  review: string,
): Promise<RatingItem> {
  try {
    const [saved] = await db
      .insert(ratings)
      .values({ userId, seriesId, score, review: review.trim(), updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [ratings.userId, ratings.seriesId],
        set: { score, review: review.trim(), updatedAt: new Date() },
      })
      .returning();

    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return {
      id: saved.id,
      userId: saved.userId,
      username: u?.username ?? 'Reader',
      avatarUrl: u?.avatarUrl ?? '',
      score: saved.score,
      review: saved.review,
      createdAt: saved.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('upsertRating', error);
  }
}

export async function createComment(
  userId: number,
  seriesId: number,
  body: string,
  chapterId?: number | null,
): Promise<CommentItem> {
  try {
    const [inserted] = await db
      .insert(comments)
      .values({
        userId,
        seriesId,
        chapterId: chapterId ?? null,
        body: body.trim(),
      })
      .returning();

    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return {
      id: inserted.id,
      userId: inserted.userId,
      seriesId: inserted.seriesId,
      chapterId: inserted.chapterId,
      username: u?.username ?? 'Reader',
      avatarUrl: u?.avatarUrl ?? '',
      body: inserted.body,
      isFlagged: inserted.isFlagged,
      isHidden: inserted.isHidden,
      createdAt: inserted.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createComment', error);
  }
}

export async function getUserNotifications(userId: number): Promise<NotificationItem[]> {
  try {
    const rows = await db
      .select({
        id: notifications.id,
        seriesId: notifications.seriesId,
        seriesSlug: series.slug,
        chapterId: notifications.chapterId,
        title: notifications.title,
        message: notifications.message,
        isRead: notifications.isRead,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .leftJoin(series, eq(series.id, notifications.seriesId))
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(20);

    return rows.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('getUserNotifications', error);
  }
}

export async function markNotificationsRead(userId: number) {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  } catch (error) {
    wrapDbError('markNotificationsRead', error);
  }
}

export async function getUserStats(userId: number) {
  try {
    const [bmCount, progCount, completedCount, ratingCount, commentCount] = await Promise.all([
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(bookmarks)
        .where(eq(bookmarks.userId, userId)),
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(readingProgress)
        .where(eq(readingProgress.userId, userId)),
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, userId), eq(bookmarks.listStatus, 'completed'))),
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(ratings)
        .where(eq(ratings.userId, userId)),
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(comments)
        .where(eq(comments.userId, userId)),
    ]);

    return {
      totalBookmarks: bmCount[0]?.cnt ?? 0,
      chaptersRead: progCount[0]?.cnt ?? 0,
      completedSeries: completedCount[0]?.cnt ?? 0,
      reviewsWritten: ratingCount[0]?.cnt ?? 0,
      commentsPosted: commentCount[0]?.cnt ?? 0,
    };
  } catch (error) {
    wrapDbError('getUserStats', error);
  }
}

// ==========================================
// ADMIN QUERIES
// ==========================================

export async function getAdminStats(): Promise<AdminDashboardStats> {
  try {
    await ensureSeeded();
    const [sTotal, sPub, cTotal, pTotal, uTotal, cmTotal, cmFlagged, bTotal] = await Promise.all([
      db.select({ cnt: sql<number>`count(*)::int` }).from(series),
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(series)
        .where(eq(series.isPublished, true)),
      db.select({ cnt: sql<number>`count(*)::int` }).from(chapters),
      db.select({ cnt: sql<number>`count(*)::int` }).from(pages),
      db.select({ cnt: sql<number>`count(*)::int` }).from(users),
      db.select({ cnt: sql<number>`count(*)::int` }).from(comments),
      db
        .select({ cnt: sql<number>`count(*)::int` })
        .from(comments)
        .where(eq(comments.isFlagged, true)),
      db.select({ cnt: sql<number>`count(*)::int` }).from(bookmarks),
    ]);

    return {
      totalSeries: sTotal[0]?.cnt ?? 0,
      publishedSeries: sPub[0]?.cnt ?? 0,
      totalChapters: cTotal[0]?.cnt ?? 0,
      totalPages: pTotal[0]?.cnt ?? 0,
      totalUsers: uTotal[0]?.cnt ?? 0,
      totalComments: cmTotal[0]?.cnt ?? 0,
      flaggedComments: cmFlagged[0]?.cnt ?? 0,
      totalBookmarks: bTotal[0]?.cnt ?? 0,
    };
  } catch (error) {
    wrapDbError('getAdminStats', error);
  }
}

export async function adminCreateSeries(input: {
  title: string;
  altTitles?: string;
  author: string;
  artist: string;
  synopsis: string;
  format: SeriesFormat;
  status: SeriesStatus;
  coverUrl?: string;
  bannerUrl?: string;
  artworkKey?: string;
  tags?: string;
  releaseYear?: number;
  isFeatured?: boolean;
  isEditorsPick?: boolean;
  isTrending?: boolean;
  isNewRelease?: boolean;
  isPublished?: boolean;
  genreIds?: number[];
}) {
  try {
    const baseSlug = slugify(input.title) || `series-${Date.now()}`;
    const existing = await db.select({ id: series.id }).from(series).where(eq(series.slug, baseSlug));
    const slug = existing.length > 0 ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const [created] = await db
      .insert(series)
      .values({
        slug,
        title: input.title.trim(),
        altTitles: input.altTitles?.trim() ?? '',
        author: input.author.trim(),
        artist: input.artist.trim(),
        synopsis: input.synopsis.trim(),
        format: input.format,
        status: input.status,
        coverUrl: input.coverUrl?.trim() ?? '',
        bannerUrl: input.bannerUrl?.trim() ?? '',
        artworkKey: input.artworkKey ?? 'eclipse',
        tags: input.tags?.trim() ?? '',
        releaseYear: input.releaseYear ?? 2026,
        isFeatured: input.isFeatured ?? false,
        isEditorsPick: input.isEditorsPick ?? false,
        isTrending: input.isTrending ?? false,
        isNewRelease: input.isNewRelease ?? true,
        isPublished: input.isPublished ?? true,
      })
      .returning();

    if (input.genreIds && input.genreIds.length > 0) {
      for (const gid of input.genreIds) {
        await db.insert(seriesGenres).values({ seriesId: created.id, genreId: gid }).onConflictDoNothing();
      }
    }

    const [hydrated] = await hydrateSeriesSummaries([created]);
    return hydrated;
  } catch (error) {
    wrapDbError('adminCreateSeries', error);
  }
}

export async function adminUpdateSeries(
  seriesId: number,
  input: {
    title?: string;
    altTitles?: string;
    author?: string;
    artist?: string;
    synopsis?: string;
    format?: SeriesFormat;
    status?: SeriesStatus;
    coverUrl?: string;
    bannerUrl?: string;
    tags?: string;
    isPublished?: boolean;
    isTrending?: boolean;
    isEditorsPick?: boolean;
    isFeatured?: boolean;
    genreIds?: number[];
  },
) {
  try {
    const patch: Partial<typeof series.$inferInsert> = { updatedAt: new Date() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.altTitles !== undefined) patch.altTitles = input.altTitles.trim();
    if (input.author !== undefined) patch.author = input.author.trim();
    if (input.artist !== undefined) patch.artist = input.artist.trim();
    if (input.synopsis !== undefined) patch.synopsis = input.synopsis.trim();
    if (input.format !== undefined) patch.format = input.format;
    if (input.status !== undefined) patch.status = input.status;
    if (input.coverUrl !== undefined) patch.coverUrl = input.coverUrl.trim();
    if (input.bannerUrl !== undefined) patch.bannerUrl = input.bannerUrl.trim();
    if (input.tags !== undefined) patch.tags = input.tags.trim();
    if (input.isPublished !== undefined) patch.isPublished = input.isPublished;
    if (input.isTrending !== undefined) patch.isTrending = input.isTrending;
    if (input.isEditorsPick !== undefined) patch.isEditorsPick = input.isEditorsPick;
    if (input.isFeatured !== undefined) patch.isFeatured = input.isFeatured;

    const [updated] = await db.update(series).set(patch).where(eq(series.id, seriesId)).returning();
    if (!updated) return null;

    if (input.genreIds) {
      await db.delete(seriesGenres).where(eq(seriesGenres.seriesId, seriesId));
      for (const gid of input.genreIds) {
        await db.insert(seriesGenres).values({ seriesId, genreId: gid }).onConflictDoNothing();
      }
    }

    const [hydrated] = await hydrateSeriesSummaries([updated]);
    return hydrated;
  } catch (error) {
    wrapDbError('adminUpdateSeries', error);
  }
}

export async function adminDeleteSeries(seriesId: number) {
  try {
    await db.delete(series).where(eq(series.id, seriesId));
  } catch (error) {
    wrapDbError('adminDeleteSeries', error);
  }
}

export async function adminListChaptersForSeries(seriesId: number): Promise<ChapterSummary[]> {
  try {
    const rows = await db
      .select({
        id: chapters.id,
        seriesId: chapters.seriesId,
        chapterNumber: chapters.chapterNumber,
        title: chapters.title,
        notes: chapters.notes,
        isPublished: chapters.isPublished,
        publishedAt: chapters.publishedAt,
        pageCount: sql<number>`(select count(*)::int from pages where pages.chapter_id = ${chapters.id})`,
      })
      .from(chapters)
      .where(eq(chapters.seriesId, seriesId))
      .orderBy(desc(chapters.chapterNumber));

    return rows.map((c) => ({ ...c, publishedAt: c.publishedAt.toISOString() }));
  } catch (error) {
    wrapDbError('adminListChaptersForSeries', error);
  }
}

export async function adminCreateChapter(input: {
  seriesId: number;
  chapterNumber: number;
  title: string;
  notes?: string;
  isPublished?: boolean;
}) {
  try {
    const [created] = await db
      .insert(chapters)
      .values({
        seriesId: input.seriesId,
        chapterNumber: input.chapterNumber,
        title: input.title.trim(),
        notes: input.notes?.trim() ?? '',
        isPublished: input.isPublished ?? true,
        publishedAt: new Date(),
      })
      .returning();

    // Update parent series updatedAt
    await db.update(series).set({ updatedAt: new Date() }).where(eq(series.id, input.seriesId));

    // Notify bookmarked readers when a published chapter drops
    if (created.isPublished) {
      const [sRow] = await db.select().from(series).where(eq(series.id, input.seriesId)).limit(1);
      const subscribers = await db
        .select({ userId: bookmarks.userId })
        .from(bookmarks)
        .where(eq(bookmarks.seriesId, input.seriesId));
      for (const sub of subscribers) {
        await db.insert(notifications).values({
          userId: sub.userId,
          seriesId: input.seriesId,
          chapterId: created.id,
          title: `New chapter: ${sRow?.title ?? 'Series'}`,
          message: `Chapter ${created.chapterNumber} — ${created.title} is now live.`,
        });
      }
    }

    return created;
  } catch (error) {
    wrapDbError('adminCreateChapter', error);
  }
}

export async function adminAddPage(input: {
  chapterId: number;
  pageNumber: number;
  imageUrl?: string;
  panelTitle?: string;
  caption?: string;
  dialogue?: string;
  sfx?: string;
  sceneTheme?: string;
  layoutVariant?: string;
}) {
  try {
    const [created] = await db
      .insert(pages)
      .values({
        chapterId: input.chapterId,
        pageNumber: input.pageNumber,
        imageUrl: input.imageUrl?.trim() ?? '',
        panelTitle: input.panelTitle?.trim() ?? '',
        caption: input.caption?.trim() ?? '',
        dialogue: input.dialogue?.trim() ?? '',
        sfx: input.sfx?.trim() ?? '',
        sceneTheme: input.sceneTheme ?? 'eclipse',
        layoutVariant: input.layoutVariant ?? 'full',
      })
      .returning();
    return created;
  } catch (error) {
    wrapDbError('adminAddPage', error);
  }
}

export async function adminCreateGenre(name: string, description: string) {
  try {
    const slug = slugify(name);
    const [created] = await db
      .insert(genres)
      .values({ name: name.trim(), slug, description: description.trim() })
      .returning();
    return created;
  } catch (error) {
    wrapDbError('adminCreateGenre', error);
  }
}

export async function adminDeleteGenre(genreId: number) {
  try {
    await db.delete(genres).where(eq(genres.id, genreId));
  } catch (error) {
    wrapDbError('adminDeleteGenre', error);
  }
}

export async function adminListUsers() {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt)).limit(100);
    return rows.map((u) => ({
      id: u.id,
      uid: u.uid,
      email: u.email,
      username: u.username,
      role: u.role,
      createdAt: u.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('adminListUsers', error);
  }
}

export async function adminUpdateUserRole(userId: number, role: 'reader' | 'admin') {
  try {
    const [updated] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    wrapDbError('adminUpdateUserRole', error);
  }
}

export async function adminListComments(): Promise<CommentItem[]> {
  try {
    const rows = await db
      .select({
        id: comments.id,
        userId: comments.userId,
        seriesId: comments.seriesId,
        seriesTitle: series.title,
        chapterId: comments.chapterId,
        username: users.username,
        avatarUrl: users.avatarUrl,
        body: comments.body,
        isFlagged: comments.isFlagged,
        isHidden: comments.isHidden,
        createdAt: comments.createdAt,
      })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.userId))
      .innerJoin(series, eq(series.id, comments.seriesId))
      .orderBy(desc(comments.createdAt))
      .limit(100);

    return rows.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
  } catch (error) {
    wrapDbError('adminListComments', error);
  }
}

export async function adminModerateComment(
  commentId: number,
  action: 'hide' | 'restore' | 'delete' | 'unflag',
) {
  try {
    if (action === 'delete') {
      await db.delete(comments).where(eq(comments.id, commentId));
      return;
    }
    const patch: Partial<typeof comments.$inferInsert> = {};
    if (action === 'hide') patch.isHidden = true;
    if (action === 'restore') patch.isHidden = false;
    if (action === 'unflag') patch.isFlagged = false;
    await db.update(comments).set(patch).where(eq(comments.id, commentId));
  } catch (error) {
    wrapDbError('adminModerateComment', error);
  }
}

export async function flagComment(commentId: number) {
  try {
    await db.update(comments).set({ isFlagged: true }).where(eq(comments.id, commentId));
  } catch (error) {
    wrapDbError('flagComment', error);
  }
}
