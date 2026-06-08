const path = require('path');
const express = require('express');

function normalizeSongKey(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', async (req, res) => {
    const row = await db.get('SELECT 1 AS ok');
    res.json({ status: 'ok', db: row.ok === 1 });
  });

  app.get('/api/items', async (req, res) => {
    const rows = await db.all('SELECT * FROM items ORDER BY id DESC');
    res.json(rows);
  });

  app.post('/api/items', async (req, res) => {
    const { name } = req.body;
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name is required' });
    }
    const info = await db.run('INSERT INTO items (name) VALUES (?)', name);
    const row = await db.get('SELECT * FROM items WHERE id = ?', info.lastInsertRowid);
    res.status(201).json(row);
  });

  app.delete('/api/items/:id', async (req, res) => {
    const info = await db.run('DELETE FROM items WHERE id = ?', req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });

  async function getCounts(songKey) {
    const row = await db.get(
      `SELECT
         COALESCE(SUM(CASE WHEN value =  1 THEN 1 ELSE 0 END), 0) AS up,
         COALESCE(SUM(CASE WHEN value = -1 THEN 1 ELSE 0 END), 0) AS down
       FROM ratings WHERE song_key = ?`,
      songKey
    );
    return { up: row.up, down: row.down };
  }

  async function getUserVote(songKey, userKey) {
    if (!userKey) return 0;
    const row = await db.get(
      'SELECT value FROM ratings WHERE song_key = ? AND user_key = ?',
      songKey,
      userKey
    );
    return row ? row.value : 0;
  }

  app.get('/api/ratings', async (req, res) => {
    const songKey = normalizeSongKey(req.query.song_key);
    const userKey = req.query.user_key ? String(req.query.user_key) : '';
    if (!songKey) return res.status(400).json({ error: 'song_key is required' });
    res.json({ song_key: songKey, ...await getCounts(songKey), user_vote: await getUserVote(songKey, userKey) });
  });

  app.post('/api/ratings', async (req, res) => {
    const songKey = normalizeSongKey(req.body && req.body.song_key);
    const userKey = req.body && typeof req.body.user_key === 'string' ? req.body.user_key.trim() : '';
    const value = Number(req.body && req.body.value);
    if (!songKey) return res.status(400).json({ error: 'song_key is required' });
    if (!userKey) return res.status(400).json({ error: 'user_key is required' });
    if (value !== 1 && value !== -1) return res.status(400).json({ error: 'value must be 1 or -1' });

    await db.run(
      `INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)
       ON CONFLICT(song_key, user_key) DO UPDATE SET
         value = excluded.value,
         created_at = datetime('now')`,
      songKey,
      userKey,
      value
    );

    res.json({
      song_key: songKey,
      ...await getCounts(songKey),
      user_vote: await getUserVote(songKey, userKey),
    });
  });

  app.delete('/api/ratings', async (req, res) => {
    const songKey = normalizeSongKey(req.body && req.body.song_key);
    const userKey = req.body && typeof req.body.user_key === 'string' ? req.body.user_key.trim() : '';
    if (!songKey) return res.status(400).json({ error: 'song_key is required' });
    if (!userKey) return res.status(400).json({ error: 'user_key is required' });

    await db.run('DELETE FROM ratings WHERE song_key = ? AND user_key = ?', songKey, userKey);

    res.json({
      song_key: songKey,
      ...await getCounts(songKey),
      user_vote: 0,
    });
  });

  return app;
}

module.exports = { createApp, normalizeSongKey };
