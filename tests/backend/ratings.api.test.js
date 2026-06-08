const request = require('supertest');
const createDb = require('../../db');
const { createSqliteAdapter } = require('../../db-adapter');
const { createApp } = require('../../app');

let db, app;

beforeEach(() => {
  db = createSqliteAdapter(createDb(':memory:'));
  app = createApp(db);
});

afterEach(() => {
  db.close();
});

const SONG = 'artist a::song one';
const USER = 'user-uuid-1';

describe('GET /api/ratings', () => {
  test('400 when song_key is missing', async () => {
    const res = await request(app).get('/api/ratings');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/song_key/);
  });

  test('returns zero counts and user_vote for unknown song', async () => {
    const res = await request(app).get(`/api/ratings?song_key=${SONG}&user_key=${USER}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ up: 0, down: 0, user_vote: 0 });
  });

  test('normalizes song_key in response', async () => {
    const res = await request(app).get(`/api/ratings?song_key=Artist A::Song One&user_key=${USER}`);
    expect(res.status).toBe(200);
    expect(res.body.song_key).toBe(SONG);
  });

  test('user_vote is 0 when user_key is absent', async () => {
    const res = await request(app).get(`/api/ratings?song_key=${SONG}`);
    expect(res.body.user_vote).toBe(0);
  });
});

describe('POST /api/ratings', () => {
  test('400 when song_key is missing', async () => {
    const res = await request(app).post('/api/ratings').send({ user_key: USER, value: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/song_key/);
  });

  test('400 when user_key is missing', async () => {
    const res = await request(app).post('/api/ratings').send({ song_key: SONG, value: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/user_key/);
  });

  test('400 when value is 0', async () => {
    const res = await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/value/);
  });

  test('400 when value is 2', async () => {
    const res = await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: 2 });
    expect(res.status).toBe(400);
  });

  test('records thumbs-up and returns updated counts', async () => {
    const res = await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: 1 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ up: 1, down: 0, user_vote: 1 });
  });

  test('records thumbs-down and returns updated counts', async () => {
    const res = await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: -1 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ up: 0, down: 1, user_vote: -1 });
  });

  test('flips vote from thumbs-up to thumbs-down', async () => {
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: 1 });
    const res = await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: -1 });
    expect(res.body).toMatchObject({ up: 0, down: 1, user_vote: -1 });
  });

  test('multiple users accumulate counts independently', async () => {
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: 'u1', value: 1 });
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: 'u2', value: 1 });
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: 'u3', value: -1 });
    const res = await request(app).get(`/api/ratings?song_key=${SONG}`);
    expect(res.body).toMatchObject({ up: 2, down: 1 });
  });

  test('normalizes song_key before storing', async () => {
    await request(app).post('/api/ratings').send({ song_key: '  ARTIST A::SONG ONE  ', user_key: USER, value: 1 });
    const res = await request(app).get(`/api/ratings?song_key=${SONG}&user_key=${USER}`);
    expect(res.body).toMatchObject({ up: 1, user_vote: 1 });
  });
});

describe('DELETE /api/ratings', () => {
  test('400 when song_key is missing', async () => {
    const res = await request(app).delete('/api/ratings').send({ user_key: USER });
    expect(res.status).toBe(400);
  });

  test('400 when user_key is missing', async () => {
    const res = await request(app).delete('/api/ratings').send({ song_key: SONG });
    expect(res.status).toBe(400);
  });

  test('removes vote and returns updated counts', async () => {
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: USER, value: 1 });
    const res = await request(app).delete('/api/ratings').send({ song_key: SONG, user_key: USER });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ up: 0, down: 0, user_vote: 0 });
  });

  test('is idempotent when no vote exists', async () => {
    const res = await request(app).delete('/api/ratings').send({ song_key: SONG, user_key: USER });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ up: 0, down: 0, user_vote: 0 });
  });

  test('only removes the requesting user\'s vote', async () => {
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: 'u1', value: 1 });
    await request(app).post('/api/ratings').send({ song_key: SONG, user_key: 'u2', value: 1 });
    await request(app).delete('/api/ratings').send({ song_key: SONG, user_key: 'u1' });
    const res = await request(app).get(`/api/ratings?song_key=${SONG}`);
    expect(res.body).toMatchObject({ up: 1, down: 0 });
  });
});
