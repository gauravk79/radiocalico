# Radio Calico

Local prototype of a lossless web radio player. Stack: Express.js + SQLite + a vanilla-JS frontend. Runs natively on macOS or inside a Podman/Docker container.

---

## Project structure

```
app.js                        — Express app factory: createApp(db)
server.js                     — Entry point: wires real DB, calls app.listen
db.js                         — DB factory: createDb(filePath); honours DB_PATH env var
jest.config.js                — Jest dual-project config (node + jsdom)
package.json
Dockerfile                    — Multi-stage build: base / deps / dev / prod-deps / prod
compose.yaml                  — Compose services: dev (hot-reload) + prod (minimal)
.dockerignore
data.db                       — SQLite file, created on first boot (git-ignored)

public/
  index.html                  — Markup: player layout, header, recent-tracks section
  styles.css                  — All styles (see RadioCalico_Style_Guide.txt)
  utils.js                    — Pure utility functions (UMD — browser + Node)
  rating.js                   — Rating UI factory (UMD — browser + Node)
  app.js                      — Main client logic: HLS playback, metadata polling
  RadioCalicoLogoTM.png

tests/
  backend/
    normalizeSongKey.test.js  — Pure normalization function
    ratings.api.test.js       — All three /api/ratings endpoints via supertest
    db.schema.test.js         — SQLite CHECK constraint + composite PK
  frontend/
    utils.test.js             — All five pure functions in utils.js
    renderRating.test.js      — aria-pressed state and count rendering
    changeVote.test.js        — POST/DELETE dispatch, toggle-off, fetch-failure fallback
```

---

## Dev server

```
npm run dev
```

Starts `server.js` via nodemon on **http://localhost:3000**. Restarts automatically on file changes.

---

## Containers

The project ships a multi-stage `Dockerfile` with two runnable targets: `dev` (hot-reload) and `prod` (minimal, non-root).

### Dockerfile stages

| Stage | Purpose |
|-------|---------|
| `base` | `node:22-alpine` + `python3 make g++` for native addon compilation |
| `deps` | `npm ci` — compiles `better-sqlite3` native addon |
| `dev` | Full source + devDeps, runs `nodemon` |
| `prod-deps` | `npm ci --omit=dev` — production deps only |
| `prod` | Minimal Alpine + `libstdc++`, non-root user `rcuser`, DB at `/app/data/data.db` |

### Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP listen port |
| `NODE_ENV` | `production` (prod stage) | Node environment |
| `DB_PATH` | `/app/data/data.db` (prod stage) | Path to the SQLite file |

### Quick start with Compose

```bash
# Development — live source reload, DB persisted in a named volume
podman compose --profile dev up

# Production — self-contained, non-root, DB persisted in a named volume
podman compose --profile prod up
```

### Build and run directly

```bash
# Build production image
podman build --target prod -t radiocalico:prod .

# Run (DB stored in a named volume)
podman run -p 3000:3000 -v rc-data:/app/data radiocalico:prod

# Health check
curl http://localhost:3000/api/health
# → {"status":"ok","db":true}
```

---

## API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Health probe |
| `GET` | `/api/ratings?song_key=…&user_key=…` | Thumbs-up/down counts + this user's vote |
| `POST` | `/api/ratings` `{ song_key, user_key, value: 1\|-1 }` | Upsert a vote (flip-safe) |
| `DELETE` | `/api/ratings` `{ song_key, user_key }` | Clear the user's vote |

`song_key` is normalized server-side (trim → lowercase → collapse whitespace).  
`user_key` is a UUID generated in the browser and stored in `localStorage` — anonymous, no auth.

---

## Testing

**Stack:** Jest + supertest (HTTP assertions) + jest-environment-jsdom (frontend DOM tests).

```
npm test            # run all suites once
npm run test:watch  # watch mode
```

### How isolation works

- **Backend tests** — each test file calls `createDb(':memory:')` and `createApp(db)`. No port is bound and `data.db` is never touched.
- **Frontend tests** — jsdom provides a minimal DOM; `fetchFn` is passed as a `jest.fn()` into `createRatingUI`, so no real network calls are made.

### Test coverage

| Suite | What's covered |
|-------|----------------|
| `normalizeSongKey.test.js` | Trim, lowercase, whitespace collapse, null/undefined |
| `ratings.api.test.js` | GET/POST/DELETE validation, vote upsert, flip, multi-user counts, normalization |
| `db.schema.test.js` | `CHECK (value IN (1,-1))`, composite PK, upsert via `ON CONFLICT` |
| `utils.test.js` | `songKeyFrom`, `escapeHtml`, `formatElapsed`, `formatSourceQuality`, `streamQualityLabel` |
| `renderRating.test.js` | Count text, `aria-pressed` states for all vote states |
| `changeVote.test.js` | POST on new vote, DELETE on toggle-off, fallback to `loadRating` on failure |

---

## Frontend modules

### `public/utils.js` — `RCUtils`

UMD module exposing five pure functions. Available as `window.RCUtils` in the browser and `require`-able in Node/Jest.

| Function | Description |
|----------|-------------|
| `songKeyFrom(meta)` | Builds a normalized `artist::title` key from a metadata object |
| `escapeHtml(s)` | Escapes `& < > " '` for safe HTML insertion |
| `formatElapsed(ms)` | Formats milliseconds as `h:mm:ss` |
| `formatSourceQuality(meta)` | Formats `bit_depth` + `sample_rate` into a human string |
| `streamQualityLabel(level)` | Infers a quality label from an hls.js level object |

### `public/rating.js` — `RCRating`

UMD module exposing `createRatingUI(elements, userKey, fetchFn)`.

- Wires click handlers on the thumbs-up/down buttons.
- Manages `currentSongKey` and `currentUserVote` state internally.
- `fetchFn` is injected — pass `fetch` in the browser, a `jest.fn()` in tests.
- Returns `{ renderRating, loadRating, changeVote, resetForSong }`.

---

## Database

SQLite via `better-sqlite3`, WAL mode, foreign keys on.

| Table | Schema |
|-------|--------|
| `items(id, name, created_at)` | Scratch demo table |
| `ratings(song_key, user_key, value, created_at)` | Composite PK `(song_key, user_key)`; `value CHECK (value IN (1,-1))` |
