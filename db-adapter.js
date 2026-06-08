/**
 * Wraps a better-sqlite3 database instance in the async adapter interface
 * used by app.js, so the same application code works with both SQLite and
 * PostgreSQL (via db-pg.js).
 */
function createSqliteAdapter(sqliteDb) {
  return {
    get(sql, ...params) {
      return Promise.resolve(sqliteDb.prepare(sql).get(...params));
    },
    all(sql, ...params) {
      return Promise.resolve(sqliteDb.prepare(sql).all(...params));
    },
    run(sql, ...params) {
      const result = sqliteDb.prepare(sql).run(...params);
      return Promise.resolve({
        changes: result.changes,
        lastInsertRowid: Number(result.lastInsertRowid),
      });
    },
    close() {
      sqliteDb.close();
    },
  };
}

module.exports = { createSqliteAdapter };
