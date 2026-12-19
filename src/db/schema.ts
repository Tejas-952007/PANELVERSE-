import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  username: text('username').notNull(),
  bio: text('bio').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  favouriteGenres: text('favourite_genres').notNull().default(''), // comma-separated genre slugs
  role: text('role').notNull().default('reader'), // 'reader' | 'admin'
  readerTheme: text('reader_theme').notNull().default('dark'), // 'dark' | 'light'
  readerMode: text('reader_mode').notNull().default('vertical'), // 'vertical' | 'single' | 'double'
  readerWidth: integer('reader_width').notNull().default(780),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genres = pgTable('genres', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const series = pgTable(
  'series',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    altTitles: text('alt_titles').notNull().default(''),
    author: text('author').notNull(),
    artist: text('artist').notNull(),
    synopsis: text('synopsis').notNull(),
    format: text('format').notNull().default('Webtoon'), // 'Webtoon' | 'Manhwa' | 'Manga' | 'Manhua'
    status: text('status').notNull().default('Ongoing'), // 'Ongoing' | 'Completed' | 'Hiatus'
    coverUrl: text('cover_url').notNull().default(''),
    bannerUrl: text('banner_url').notNull().default(''),
    artworkKey: text('artwork_key').notNull().default('eclipse'), // fallback thematic cover palette/illustration
    tags: text('tags').notNull().default(''), // comma-separated tags
    releaseYear: integer('release_year').notNull().default(2026),
    viewsCount: integer('views_count').notNull().default(0),
    isFeatured: boolean('is_featured').notNull().default(false),
    isEditorsPick: boolean('is_editors_pick').notNull().default(false),
    isTrending: boolean('is_trending').notNull().default(false),
    isNewRelease: boolean('is_new_release').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('series_slug_idx').on(table.slug),
    index('series_published_idx').on(table.isPublished),
  ],
);

export const seriesGenres = pgTable(
  'series_genres',
  {
    seriesId: integer('series_id')
      .references(() => series.id, { onDelete: 'cascade' })
      .notNull(),
    genreId: integer('genre_id')
      .references(() => genres.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.seriesId, table.genreId] })],
);

export const chapters = pgTable(
  'chapters',
  {
    id: serial('id').primaryKey(),
    seriesId: integer('series_id')
      .references(() => series.id, { onDelete: 'cascade' })
      .notNull(),
    chapterNumber: real('chapter_number').notNull(),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    isPublished: boolean('is_published').notNull().default(true),
    publishedAt: timestamp('published_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('chapters_series_idx').on(table.seriesId),
    uniqueIndex('chapters_series_num_idx').on(table.seriesId, table.chapterNumber),
  ],
);

export const pages = pgTable(
  'pages',
  {
    id: serial('id').primaryKey(),
    chapterId: integer('chapter_id')
      .references(() => chapters.id, { onDelete: 'cascade' })
      .notNull(),
    pageNumber: integer('page_number').notNull(),
    imageUrl: text('image_url').notNull().default(''),
    panelTitle: text('panel_title').notNull().default(''),
    caption: text('caption').notNull().default(''),
    dialogue: text('dialogue').notNull().default(''),
    sfx: text('sfx').notNull().default(''),
    sceneTheme: text('scene_theme').notNull().default('eclipse'),
    layoutVariant: text('layout_variant').notNull().default('full'), // 'full' | 'split' | 'wide' | 'dramatic'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('pages_chapter_idx').on(table.chapterId),
    uniqueIndex('pages_chapter_num_idx').on(table.chapterId, table.pageNumber),
  ],
);

export const bookmarks = pgTable(
  'bookmarks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    seriesId: integer('series_id')
      .references(() => series.id, { onDelete: 'cascade' })
      .notNull(),
    listStatus: text('list_status').notNull().default('reading'), // 'reading' | 'completed' | 'plan_to_read' | 'on_hold'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('bookmarks_user_series_idx').on(table.userId, table.seriesId)],
);

export const readingProgress = pgTable(
  'reading_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    seriesId: integer('series_id')
      .references(() => series.id, { onDelete: 'cascade' })
      .notNull(),
    chapterId: integer('chapter_id')
      .references(() => chapters.id, { onDelete: 'cascade' })
      .notNull(),
    pageNumber: integer('page_number').notNull().default(1),
    progressPercent: integer('progress_percent').notNull().default(0),
    completed: boolean('completed').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('progress_user_series_idx').on(table.userId, table.seriesId)],
);

export const ratings = pgTable(
  'ratings',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    seriesId: integer('series_id')
      .references(() => series.id, { onDelete: 'cascade' })
      .notNull(),
    score: integer('score').notNull(), // 1-10
    review: text('review').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('ratings_user_series_idx').on(table.userId, table.seriesId)],
);

export const comments = pgTable(
  'comments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    seriesId: integer('series_id')
      .references(() => series.id, { onDelete: 'cascade' })
      .notNull(),
    chapterId: integer('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    isFlagged: boolean('is_flagged').notNull().default(false),
    isHidden: boolean('is_hidden').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('comments_series_idx').on(table.seriesId)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    seriesId: integer('series_id').references(() => series.id, { onDelete: 'cascade' }),
    chapterId: integer('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_user_idx').on(table.userId)],
);

export const usersRelations = relations(users, ({ many }) => ({
  bookmarks: many(bookmarks),
  readingProgress: many(readingProgress),
  ratings: many(ratings),
  comments: many(comments),
  notifications: many(notifications),
}));

export const seriesRelations = relations(series, ({ many }) => ({
  genres: many(seriesGenres),
  chapters: many(chapters),
  bookmarks: many(bookmarks),
  ratings: many(ratings),
  comments: many(comments),
}));

export const genresRelations = relations(genres, ({ many }) => ({
  series: many(seriesGenres),
}));

export const seriesGenresRelations = relations(seriesGenres, ({ one }) => ({
  series: one(series, {
    fields: [seriesGenres.seriesId],
    references: [series.id],
  }),
  genre: one(genres, {
    fields: [seriesGenres.genreId],
    references: [genres.id],
  }),
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  series: one(series, {
    fields: [chapters.seriesId],
    references: [series.id],
  }),
  pages: many(pages),
  comments: many(comments),
}));

export const pagesRelations = relations(pages, ({ one }) => ({
  chapter: one(chapters, {
    fields: [pages.chapterId],
    references: [chapters.id],
  }),
}));
