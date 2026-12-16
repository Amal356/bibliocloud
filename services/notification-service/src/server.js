const { createApp } = require('./app');
const { createMemoryStore } = require('./store/memory');
const { createMongoStore } = require('./store/mongo');

const PORT = process.env.PORT || 3003;
const { MONGO_URL, JWT_SECRET, INTERNAL_TOKEN } = process.env;

async function main() {
  const store = MONGO_URL ? createMongoStore(MONGO_URL) : createMemoryStore();
  await store.init();
  const app = createApp({ store, jwtSecret: JWT_SECRET, internalToken: INTERNAL_TOKEN });
  app.listen(PORT, () => {
    console.log(`notification-service démarré sur le port ${PORT} (stockage : ${MONGO_URL ? 'MongoDB' : 'mémoire'})`);
  });
}

main().catch((err) => {
  console.error('Échec du démarrage :', err);
  process.exit(1);
});
