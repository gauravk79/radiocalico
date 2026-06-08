const { Pool, types } = require('pg');

// Parse INT8 (bigint) as JavaScript number so SUM / COUNT come back as numbers.
types.setTypeParser(20, val => parseInt(val, 10));

/**
 * Convert SQLite-style SQL to PostgreSQL:
 *  - `?` placeholders → `$1, $2, …`
 *  - `datetime('now')` → `NOW()`
 */
function convertSql(sql) {
  let i = 0;
  return sql
    .replace(/\?/g, () => `$${++i}`)
    .replace(/datetime\('now'\)/gi, 'NOW()');
}

/**
 * Creates a PostgreSQL adapter that exposes the same async interface as
 * createSqliteAdapter (get / all / run / close).
 *
 * @param {object} [config] – passed straight to `new Pool(config)`.
 *   When omitted the pg driver reads PGHOST, PGPORT, etc. from the environment.
 */
async function createPgAdapter(config) {
  const pool = new Pool(config);

  // ── schema migration ────────────────────────────────────────────────────
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ratings (
      song_key TEXT NOT NULL,
      user_key TEXT NOT NULL,
      value INTEGER NOT NULL CHECK (value IN (1, -1)),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (song_key, user_key)
    )
  `);

  await pool.query(
    'CREATE INDEX IF NOT EXISTS ratings_song_idx ON ratings(song_key)'
  );

  // ── adapter methods ─────────────────────────────────────────────────────
  return {
    async get(sql, ...params) {
      const result = await pool.query(convertSql(sql), params);
      return result.rows[0];
    },

    async all(sql, ...params) {
      const result = await pool.query(convertSql(sql), params);
      return result.rows;
    },

    async run(sql, ...params) {
      const pgSql = convertSql(sql);
      const isInsert = /^\s*INSERT/i.test(pgSql);
      let finalSql = pgSql;
      if (isInsert && !/RETURNING/i.test(pgSql)) {
        finalSql = pgSql + ' RETURNING *';
      }
      const result = await pool.query(finalSql, params);
      return {
        changes: result.rowCount,
        lastInsertRowid:
          isInsert && result.rows.length > 0 && result.rows[0].id != null
            ? result.rows[0].id
            : 0,
      };
    },

    async close() {
      await pool.end();
    },
  };
}

module.exports = { createPgAdapter, convertSql };
