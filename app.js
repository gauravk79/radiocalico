const path = require('path');
const express = require('express');

function normalizeSongKey(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (req, res) => {
    const row = db.prepare('SELECT 1 AS ok').get();
    res.json({ status: 'ok', db: row.ok === 1 });
  });

  app.get('/api/items', (req, res) => {
    const rows = db.prepare('SELECT * FROM items ORDER BY id DESC').all();
    res.json(rows);
  });

  app.post('/api/items', (req, res) => {
    const { name } = req.body;
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name is required' });
    }
    const info = db.prepare('INSERT INTO items (name) VALUES (?)').run(name);
    const row = db.prepare('SELECT * FROM items WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(row);
  });

  app.delete('/api/items/:id', (req, res) => {
    const info = db.prepare('DELETE FROM items WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });

  function getCounts(songKey) {
    const row = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN value =  1 THEN 1 ELSE 0 END), 0) AS up,
           COALESCE(SUM(CASE WHEN value = -1 THEN 1 ELSE 0 END), 0) AS down
         FROM ratings WHERE song_key = ?`
      )
      .get(songKey);
    return { up: row.up, down: row.down };
  }

  function getUserVote(songKey, userKey) {
    if (!userKey) return 0;
    const row = db
      .prepare('SELECT value FROM ratings WHERE song_key = ? AND user_key = ?')
      .get(songKey, userKey);
    return row ? row.value : 0;
  }

  app.get('/api/ratings', (req, res) => {
    const songKey = normalizeSongKey(req.query.song_key);
    const userKey = req.query.user_key ? String(req.query.user_key) : '';
    if (!songKey) return res.status(400).json({ error: 'song_key is required' });
    res.json({ song_key: songKey, ...getCounts(songKey), user_vote: getUserVote(songKey, userKey) });
  });

  app.post('/api/ratings', (req, res) => {
    const songKey = normalizeSongKey(req.body && req.body.song_key);
    const userKey = req.body && typeof req.body.user_key === 'string' ? req.body.user_key.trim() : '';
    const value = Number(req.body && req.body.value);
    if (!songKey) return res.status(400).json({ error: 'song_key is required' });
    if (!userKey) return res.status(400).json({ error: 'user_key is required' });
    if (value !== 1 && value !== -1) return res.status(400).json({ error: 'value must be 1 or -1' });

    db.prepare(
      `INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)
       ON CONFLICT(song_key, user_key) DO UPDATE SET
         value = excluded.value,
         created_at = datetime('now')`
    ).run(songKey, userKey, value);

    res.json({
      song_key: songKey,
      ...getCounts(songKey),
      user_vote: getUserVote(songKey, userKey),
    });
  });

  app.delete('/api/ratings', (req, res) => {
    const songKey = normalizeSongKey(req.body && req.body.song_key);
    const userKey = req.body && typeof req.body.user_key === 'string' ? req.body.user_key.trim() : '';
    if (!songKey) return res.status(400).json({ error: 'song_key is required' });
    if (!userKey) return res.status(400).json({ error: 'user_key is required' });

    db.prepare('DELETE FROM ratings WHERE song_key = ? AND user_key = ?').run(songKey, userKey);

    res.json({
      song_key: songKey,
      ...getCounts(songKey),
      user_vote: 0,
    });
  });

  return app;
}

module.exports = { createApp, normalizeSongKey };
