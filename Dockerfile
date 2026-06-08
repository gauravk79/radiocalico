# syntax=docker/dockerfile:1

# ── base: Alpine Node + native build tools (needed for better-sqlite3) ────────
FROM node:22-alpine AS base
RUN apk add --no-cache python3 make g++
WORKDIR /app

# ── deps: install ALL dependencies (compiles better-sqlite3 native addon) ─────
FROM base AS deps
COPY package*.json ./
RUN npm ci

# ── dev: full source + all devDeps, runs via nodemon ──────────────────────────
FROM deps AS dev
COPY . .
ENV NODE_ENV=development
EXPOSE 3000
CMD ["npm", "run", "dev"]

# ── prod-deps: production-only dependencies ───────────────────────────────────
FROM base AS prod-deps
COPY package*.json ./
RUN npm ci --omit=dev

# ── prod: minimal runtime image, non-root user ────────────────────────────────
FROM node:22-alpine AS prod

# libstdc++ is required at runtime by the better-sqlite3 native addon
RUN apk add --no-cache libstdc++

WORKDIR /app

# Copy production node_modules (with compiled native addon)
COPY --from=prod-deps /app/node_modules ./node_modules

# Copy only the files needed to run the server
COPY app.js db.js db-adapter.js db-pg.js server.js ./
COPY public/ ./public/

# Create a non-root user and the data directory it will own
RUN addgroup -S rcgroup \
 && adduser -S rcuser -G rcgroup \
 && mkdir -p /app/data \
 && chown rcuser:rcgroup /app/data

USER rcuser

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.js"]

# ── nginx: static file server + API reverse proxy ─────────────────────────────
FROM nginx:alpine AS nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
EXPOSE 80
