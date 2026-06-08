# Radio Calico

Local prototype of a lossless web radio player. Stack: Express.js + SQLite + a vanilla-JS frontend. Runs natively on macOS or in a Podman/Docker container.

## Frontend (`public/`)

Static assets served by Express:

- `index.html` — markup only (player layout, header, recent-tracks section). Loads `utils.js` and `rating.js` before `app.js`.
- `styles.css` — all styles. Follows `RadioCalico_Style_Guide.txt` (palette, typography, layout).
- `app.js` — all client logic: HLS playback via [hls.js](https://github.com/video-dev/hls.js) (with Safari native HLS fallback), metadata polling, "previous tracks" rendering. Delegates rating state to `RCRating` and pure utilities to `RCUtils`.
- `utils.js` — UMD module (`window.RCUtils` in browser, `require`-able in Node/Jest). Pure functions: `songKeyFrom`, `escapeHtml`, `formatElapsed`, `formatSourceQuality`, `streamQualityLabel`.
- `rating.js` — UMD module (`window.RCRating` in browser). Exports `createRatingUI(elements, userKey, fetchFn)` — a factory that wires thumbs-up/down buttons, manages vote state, and calls `/api/ratings`. `fetchFn` is injected so tests can mock it without patching globals.
- `RadioCalicoLogoTM.png` — brand mark used in the site nav.

The stream and metadata come from `https://d3d4yli4hf5bmh.cloudfront.net/`:
- HLS manifest: `/hls/live.m3u8`
- Now-playing JSON: `/metadatav2.json` (polled every 20s; gives `artist`, `title`, `album`, `date`, `bit_depth`, `sample_rate`, and `prev_artist_1..5` / `prev_title_1..5` for recent history)
- Album art: `/cover.jpg` (cache-busted only when the track changes)

`prev_artist_*` on the upstream lags the current `artist`/`title` flip slightly. `app.js` masks this by remembering the just-finished track locally and prepending it to the displayed list until the server's `prev_*` catches up.

## Backend (`app.js` + `server.js` + `db.js` + `db-adapter.js` + `db-pg.js`)

The Express app lives in `app.js` and is exported as `createApp(db)` — a factory that accepts a database adapter object with async methods (`get`, `all`, `run`, `close`). All route handlers are `async` and `await` every DB call, so the same `app.js` works with both SQLite and PostgreSQL.

`server.js` is the entry point. It checks `DB_TYPE`:
- **`DB_TYPE=pg`** → creates a PostgreSQL adapter via `db-pg.js` (`createPgAdapter`).
- **Otherwise** → creates a SQLite adapter by wrapping `better-sqlite3` via `db-adapter.js` (`createSqliteAdapter`).

This split allows tests to spin up the app against an in-memory SQLite adapter without binding a port or needing PostgreSQL.

Express serves `public/` and exposes a small JSON API:

- `GET  /api/health` — health probe.
- `GET  /api/items`, `POST /api/items`, `DELETE /api/items/:id` — scratch items list (legacy demo endpoints).
- `GET  /api/ratings?song_key=…&user_key=…` — thumbs-up/down counts plus this user's vote.
- `POST /api/ratings` `{ song_key, user_key, value: 1|-1 }` — upserts a vote (`INSERT … ON CONFLICT DO UPDATE`), so a user can flip their rating.
- `DELETE /api/ratings` `{ song_key, user_key }` — clears the user's vote.

`song_key` is normalized server-side (trim, lowercase, collapse whitespace) so minor metadata variations don't split the tally. `user_key` is a UUID generated in the browser and persisted to `localStorage` — anonymous and clearable, no auth.

## Database

The app supports two database backends via an adapter pattern:

### SQLite (dev / test)

The DB file (`data.db`) lives at the project root and is created automatically on first boot by `db.js`. `db.js` exports a `createDb(filePath)` factory — pass `':memory:'` in tests for a fully isolated, throwaway DB. Connection uses `better-sqlite3` with WAL journaling and foreign keys enabled. `db-adapter.js` wraps it in the async adapter interface.

### PostgreSQL (production)

`db-pg.js` exports `createPgAdapter(config)` — creates a `pg.Pool`, runs the schema migration, and returns the same adapter interface. Connection config is read from standard `PG*` environment variables (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`). SQL dialect differences (`?` → `$N`, `datetime('now')` → `NOW()`) are handled transparently by the adapter.

Tables:

- `items(id, name, created_at)` — scratch demo table.
- `ratings(song_key, user_key, value CHECK (value IN (1,-1)), created_at)` — composite primary key on `(song_key, user_key)` enforces one vote per user per song at the DB layer.

## Dev server

The default webserver for development and testing is **Express.js**. Start it with:

```
npm run dev
```

This runs `server.js` via nodemon (auto-restart on file changes) and listens on http://localhost:3000.

## Testing

**Stack:** Jest (backend: `node` env, frontend: `jsdom` env) + supertest for HTTP assertions.

Run all tests:

```
npm test
```

Watch mode:

```
npm run test:watch
```

**Test layout:**

```
tests/
  backend/
    normalizeSongKey.test.js   — pure normalization function
    ratings.api.test.js        — all three /api/ratings endpoints via supertest
    db.schema.test.js          — SQLite CHECK constraint + composite PK enforcement
  frontend/
    utils.test.js              — all five pure functions in utils.js
    renderRating.test.js       — aria-pressed state and count rendering
    changeVote.test.js         — POST/DELETE dispatch, toggle-off, fetch-failure fallback
```

Each backend test creates a fresh `createDb(':memory:')` instance and a `createApp(db)` — no ports bound, no `data.db` touched. Each frontend test uses jsdom with a minimal HTML fixture; `fetchFn` is injected as a `jest.fn()` mock so no real network calls are made.

## Containers

A multi-stage `Dockerfile` produces three runnable targets:

- **`dev`** — full source bind-mounted, runs via `nodemon` with SQLite, hot-reload on save.
- **`prod`** — minimal `node:22-alpine` API server, non-root user `rcuser`. Designed to run behind nginx with PostgreSQL.
- **`nginx`** — `nginx:alpine` image serving static files from `public/` and reverse-proxying `/api/` requests to the `api` container.

`compose.yaml` declares services under separate `profiles` (`dev` / `prod`):

- **`dev` profile** — single Express container with SQLite (unchanged workflow).
- **`prod` profile** — three containers: `postgres` (PostgreSQL 17), `api` (Node.js + `DB_TYPE=pg`), and `nginx` (static files + reverse proxy on port 80).

`nginx.conf` defines an `upstream api` block pointing at `api:3000` and routes `/api/` to it while serving everything else from `/usr/share/nginx/html`.

```
# Run dev container (SQLite + Express)
podman compose --profile dev up

# Run prod containers (PostgreSQL + Node API + nginx)
podman compose --profile prod up
```
