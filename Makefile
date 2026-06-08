.PHONY: dev dev-container dev-down prod prod-down prod-logs test test-watch install clean

# ── Local dev (no containers) ────────────────────────────────────────────────
dev:
	npm run dev

install:
	npm install

# ── Containerised dev (SQLite + Express, hot-reload) ─────────────────────────
dev-container:
	podman compose --profile dev up --build

dev-down:
	podman compose --profile dev down

# ── Production (PostgreSQL + Express API + nginx) ────────────────────────────
prod:
	podman compose --profile prod up --build -d

prod-down:
	podman compose --profile prod down

prod-logs:
	podman compose --profile prod logs -f

# ── Tests ────────────────────────────────────────────────────────────────────
test:
	npm test

test-watch:
	npm run test:watch

# ── Cleanup ──────────────────────────────────────────────────────────────────
clean:
	podman compose --profile dev down -v 2>/dev/null || true
	podman compose --profile prod down -v 2>/dev/null || true
