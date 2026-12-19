# PANELVERSE — Webtoon & Manhwa Reading Platform

PANELVERSE is a dark-first digital comic platform built with React, TypeScript, Tailwind CSS, Express, Drizzle ORM, PostgreSQL (Cloud SQL), and Firebase Authentication.

## Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Vite SPA styled with Tailwind CSS v4 (`#101014` canvas, `#19191F` surfaces, `#8B5CF6` electric violet accent, `Bricolage Grotesque` display font, `Plus Jakarta Sans` UI body, `JetBrains Mono` tabular figures).
  - `HomePage` — Featured hero, Continue Reading, Trending, Recommended by Genre, Recently Updated, Editor's Picks, New Releases.
  - `DiscoverPage` — Live search, genre tabs, format & status filters, sorting, and pagination.
  - `SeriesDetailPage` — Cover/banner, creators, synopsis, dynamic SEO metadata, chapter list, bookmarks, ratings, and moderated reader comments.
  - `ReaderPage` — Distraction-free reader with vertical continuous scroll, single-page, and double-page spread modes, light/dark themes, adjustable width, fullscreen, keyboard shortcuts, and automatic progress syncing (PostgreSQL for signed-in readers, `localStorage` for guests).
  - `LibraryPage` — Organized shelves (`Reading`, `Plan to Read`, `On Hold`, `Completed`), synced history, and guest device progress.
  - `ProfilePage` — User stats, bio, favourite genres, and default reader preferences.
  - `AdminPage` — Role-protected Creator Studio for managing series, chapters, comic panels, genres, user roles, and comment moderation.
- **Backend (`server.ts`)**: Express REST API mounting Vite middlewares in development and serving static production builds from `dist/`.
- **Database (`src/db/`)**: PostgreSQL accessed via Drizzle ORM (`schema.ts`, `index.ts`, `queries.ts`, `seedData.ts`). Idempotently seeds 10 original series, 12 genres, chapters, multi-panel comic scripts, reviews, and comments on first request.

## Database Schema

- `users` — Firebase Auth UID, email, username, bio, avatar, favourite genres, role (`reader`/`admin`), reader preferences.
- `genres` & `series_genres` — Normalized genre catalog and many-to-many join.
- `series` — Titles, alternative titles, creators, synopsis, format, status, cover/banner artwork, tags, flags, publish state.
- `chapters` — Ordered chapters per series with publication state.
- `pages` — Ordered comic panels with artwork URL, panel title, caption, dialogue, SFX, scene theme, and layout variant.
- `bookmarks` — User shelf organization (`reading`, `completed`, `plan_to_read`, `on_hold`).
- `reading_progress` — Synced per-user, per-series chapter/page/percentage progress.
- `ratings` — 1–10 ratings and reader reviews.
- `comments` — Series/chapter comments with flagging and admin moderation controls.
- `notifications` — Automatic alerts when bookmarked series publish new chapters.

## API Overview

- Public: `GET /api/health`, `GET /api/home`, `GET /api/genres`, `GET /api/series`, `GET /api/series/:slug`, `GET /api/reader/:slug/:chapterNumber`
- Authenticated (`Authorization: Bearer <Firebase ID token>`): `GET/PATCH /api/me`, `GET /api/library`, `PUT/DELETE /api/bookmarks`, `PUT /api/progress`, `PUT /api/ratings`, `POST /api/comments`, `POST /api/comments/:id/flag`, `POST /api/notifications/read`
- Admin (`role === 'admin'`): `GET /api/admin/overview`, `POST/PATCH/DELETE /api/admin/series`, `GET/POST /api/admin/chapters`, `POST /api/admin/pages`, `POST/DELETE /api/admin/genres`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/comments/:id`

## Local Setup

1. Configure PostgreSQL environment variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`) and optional `INITIAL_ADMIN_EMAIL`.
2. Push schema: `npx drizzle-kit push --config=src/db/drizzle.config.ts --force`
3. Start development server: `npm run dev`
4. Type-check and build: `npm run lint && npm run build`
