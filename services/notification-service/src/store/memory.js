// Stockage en mémoire : utilisé pour les tests et le développement sans MongoDB.
function createMemoryStore() {
  const notifications = [];
  let nextId = 1;

  return {
    async init() {},
    async create({ userId, type, message, loanId }) {
      const n = { id: String(nextId++), userId: String(userId), type, message, loanId: loanId ?? null, read: false, createdAt: new Date().toISOString() };
      notifications.push(n);
      return n;
    },
    async listByUser(userId) {
      return notifications.filter((n) => n.userId === String(userId)).reverse();
    },
    async findById(id) {
      return notifications.find((n) => n.id === String(id)) || null;
    },
    async markRead(id) {
      const n = notifications.find((x) => x.id === String(id));
      if (n) n.read = true;
      return n || null;
    },
    async ping() {
      return true;
    },
  };
}

module.exports = { createMemoryStore };
