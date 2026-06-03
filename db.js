const path = require('path');
const Database = require('better-sqlite3');

function createDb(filePath) {
  const resolved = filePath != null
    ? filePath
    : (process.env.DB_PATH || path.join(__dirname, 'data.db'));
  const db = new Database(resolved);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ratings (
      song_key TEXT NOT NULL,
      user_key TEXT NOT NULL,
      value INTEGER NOT NULL CHECK (value IN (1, -1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (song_key, user_key)
    );

    CREATE INDEX IF NOT EXISTS ratings_song_idx ON ratings(song_key);
  `);

  return db;
}

module.exports = createDb;
