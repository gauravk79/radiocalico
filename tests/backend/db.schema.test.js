const createDb = require('../../db');

let db;

beforeEach(() => {
  db = createDb(':memory:');
});

afterEach(() => {
  db.close();
});

describe('ratings table constraints', () => {
  test('accepts value 1', () => {
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u', 1)
    ).not.toThrow();
  });

  test('accepts value -1', () => {
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u2', -1)
    ).not.toThrow();
  });

  test('rejects value 0', () => {
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u', 0)
    ).toThrow();
  });

  test('rejects value 2', () => {
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u', 2)
    ).toThrow();
  });

  test('enforces composite PK — duplicate (song_key, user_key) throws without ON CONFLICT', () => {
    db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u', 1);
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u', -1)
    ).toThrow();
  });

  test('allows same user to vote on different songs', () => {
    db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('song-a', 'u', 1);
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('song-b', 'u', 1)
    ).not.toThrow();
  });

  test('allows different users to vote on the same song', () => {
    db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'user-1', 1);
    expect(() =>
      db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'user-2', -1)
    ).not.toThrow();
  });

  test('ON CONFLICT upsert flips vote without throwing', () => {
    db.prepare('INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)').run('s', 'u', 1);
    expect(() =>
      db.prepare(
        `INSERT INTO ratings (song_key, user_key, value) VALUES (?, ?, ?)
         ON CONFLICT(song_key, user_key) DO UPDATE SET value = excluded.value`
      ).run('s', 'u', -1)
    ).not.toThrow();
    const row = db.prepare('SELECT value FROM ratings WHERE song_key = ? AND user_key = ?').get('s', 'u');
    expect(row.value).toBe(-1);
  });
});
