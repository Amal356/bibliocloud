const { createApp } = require('./app');
const { createMemoryStore } = require('./store/memory');
const { createPostgresStore } = require('./store/postgres');

const PORT = process.env.PORT || 3001;
const { DATABASE_URL, JWT_SECRET } = process.env;

async function main() {
  const store = DATABASE_URL ? createPostgresStore(DATABASE_URL) : createMemoryStore();
  await store.init();
  const app = createApp({ store, jwtSecret: JWT_SECRET });
  app.listen(PORT, () => {
    console.log(`auth-service démarré sur le port ${PORT} (stockage : ${DATABASE_URL ? 'PostgreSQL' : 'mémoire'})`);
  });
}

main().catch((err) => {
  console.error('Échec du démarrage :', err);
  process.exit(1);
});
