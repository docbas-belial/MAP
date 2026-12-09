<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# MAP (Mighty Olifant) — agent notes

Next.js 16 (App Router) + React 19 JS app in `MAP/`. Repo root also contains `_archive_legacy/` and `.agents/skills/` (not app runtime).

## Commands (run from `MAP/`)
- `npm install`
- `npm run dev` — local dev server (`http://localhost:3000`)
- `npm run build` / `npm run start`
- `npm run lint` — ESLint (`eslint-config-next/core-web-vitals`)
- No test framework configured.

## Env / secrets
- Requires `MAP/.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (optional `JWT_SECRET` used by `lib/supabase.js`). `.env*` is gitignored; never commit secrets.

## Architecture (non-obvious)
- `app/page.js` reads `app/body_markup.html` at request/render time (`fs.readFileSync`) and injects it via `dangerouslySetInnerHTML`, then loads global scripts from `public/js/**` in order: `core/*` -> `features/*` -> `auth/auth.js` -> `core/init.js`. `app/layout.js` loads CDN scripts (Chart.js, html2canvas), all `public/css/*.css`, and `public/js/auth/session-check.js` (pre-render login gate). UI behavior is mostly DOM + globals, not React components.
- Shared client state/globals live in `public/js/core/config.js` (`players`, `currentSeasonId`, `MONTHS`, `TEAMS`, etc.). Script load order and DOM IDs in `app/body_markup.html` are part of the contract.
- Auth/session: custom HMAC token in `lib/supabase.js` (`createToken`/`verifyToken`, 12h expiry), stored client-side as `sessionStorage.mo_token`. API routes generally require `Authorization: Bearer <token>` (some accept token query/body). Roles: `admin`, `pelatih`, `guru`, `pemain`.

## Data / API contracts
- `app/api/players` is the main read/write path. GET builds player objects (months, attendance) scoped by role/team/school/KU and season; it appends a sentinel `{ __absSessions: [...] }` to the players array. POST expects that sentinel and strips it (`__absSessions`) before saving; it upserts players/months/attendance for the selected season. Preserve this sentinel/shape when changing sync logic.
- `public/js/core/sync.js` owns load/save (`loadPlayers`/`savePlayers`) against `/api/players?season_id=...`; it filters out `__absSessions`/graduated players for UI state.
- Seasons (`app/api/seasons`): GET filters visible seasons for player role by registration/data. POST (admin) snapshots `player_months.grade` for active season(s) when column exists, archives active season(s), creates new active season, then promotes/graduates players. DELETE (admin) removes season and re-activates latest remaining season if needed.
- Competition stats: `lib/stats-token.js` normalizes statsyour token/URL and fetches `https://statsyour.vercel.app/api/player-report` (30s timeout). `app/api/competition-stats` caches report in `players.stats_*` fields; admin can save token, others sync/read scoped data.

## DB / scripts
- SQL migrations in `MAP/scripts/` are manual (not auto-run): `migration_player_months_grade.sql`, `migration_competition_stats.sql`.
- `MAP/scripts/migrate.js` is a one-off legacy import (expects `../migration_backup/*.json` and service-role env); not a normal dev/build step.
- Supabase access goes through `lib/supabase.js` (`supabaseAdmin` for API routes). Some routes defensively handle missing DB columns (e.g. `player_months.grade`).
