// Stockage PostgreSQL : utilisé en Docker / Kubernetes (variable DATABASE_URL).
const { Pool } = require('pg');

function toUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    name: row.name,
    role: row.role,
    createdAt: row.created_at,
  };
}

function createPostgresStore(databaseUrl) {
  const pool = new Pool({ connectionString: databaseUrl });

  return {
    async init() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          name VARCHAR(255) NOT NULL,
          role VARCHAR(20) NOT NULL DEFAULT 'member',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`);
    },
    async createUser({ email, passwordHash, name, role }) {
      const { rows } = await pool.query(
        'INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4) RETURNING *',
        [email, passwordHash, name, role]
      );
      return toUser(rows[0]);
    },
    async findByEmail(email) {
      const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      return toUser(rows[0]);
    },
    async findById(id) {
      const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
      return toUser(rows[0]);
    },
    async listUsers() {
      const { rows } = await pool.query('SELECT * FROM users ORDER BY id');
      return rows.map(toUser);
    },
    async ping() {
      await pool.query('SELECT 1');
      return true;
    },
  };
}

module.exports = { createPostgresStore };
