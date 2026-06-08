const { createApp } = require('./app');

async function start() {
  let db;

  if (process.env.DB_TYPE === 'pg') {
    const { createPgAdapter } = require('./db-pg');
    db = await createPgAdapter();
    console.log('Using PostgreSQL');
  } else {
    const createDb = require('./db');
    const { createSqliteAdapter } = require('./db-adapter');
    db = createSqliteAdapter(createDb());
    console.log('Using SQLite');
  }

  const app = createApp(db);

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Listening on http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
