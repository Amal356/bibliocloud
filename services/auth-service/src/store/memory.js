// Stockage en mémoire : utilisé pour les tests et le développement sans base de données.
function createMemoryStore() {
  const users = [];
  let nextId = 1;

  return {
    async init() {},
    async createUser({ email, passwordHash, name, role }) {
      const user = { id: nextId++, email, passwordHash, name, role, createdAt: new Date().toISOString() };
      users.push(user);
      return user;
    },
    async findByEmail(email) {
      return users.find((u) => u.email === email) || null;
    },
    async findById(id) {
      return users.find((u) => u.id === Number(id)) || null;
    },
    async listUsers() {
      return users;
    },
    async ping() {
      return true;
    },
  };
}

module.exports = { createMemoryStore };
