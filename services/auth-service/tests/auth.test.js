const request = require('supertest');
const { createApp } = require('../src/app');
const { createMemoryStore } = require('../src/store/memory');

const SECRET = 'test-secret';
let app;

beforeEach(() => {
  app = createApp({ store: createMemoryStore(), jwtSecret: SECRET });
});

async function registerAndLogin(email = 'amal@test.tn', password = 'motdepasse1') {
  await request(app).post('/register').send({ email, password, name: 'Test' });
  const res = await request(app).post('/login').send({ email, password });
  return res.body.token;
}

describe('POST /register', () => {
  test('crée un utilisateur et le premier devient admin', async () => {
    const res = await request(app)
      .post('/register')
      .send({ email: 'amal@test.tn', password: 'motdepasse1', name: 'Amal' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('admin');
    expect(res.body.passwordHash).toBeUndefined();
  });

  test('le deuxième utilisateur est membre', async () => {
    await request(app).post('/register').send({ email: 'a@test.tn', password: 'motdepasse1', name: 'A' });
    const res = await request(app).post('/register').send({ email: 'b@test.tn', password: 'motdepasse1', name: 'B' });
    expect(res.body.role).toBe('member');
  });

  test('refuse un email déjà utilisé', async () => {
    await request(app).post('/register').send({ email: 'a@test.tn', password: 'motdepasse1', name: 'A' });
    const res = await request(app).post('/register').send({ email: 'a@test.tn', password: 'motdepasse1', name: 'A' });
    expect(res.status).toBe(409);
  });

  test('refuse un mot de passe trop court', async () => {
    const res = await request(app).post('/register').send({ email: 'a@test.tn', password: '123', name: 'A' });
    expect(res.status).toBe(400);
  });
});

describe('POST /login', () => {
  test('renvoie un token JWT', async () => {
    const token = await registerAndLogin();
    expect(token).toBeDefined();
  });

  test('refuse un mauvais mot de passe', async () => {
    await request(app).post('/register').send({ email: 'a@test.tn', password: 'motdepasse1', name: 'A' });
    const res = await request(app).post('/login').send({ email: 'a@test.tn', password: 'faux' });
    expect(res.status).toBe(401);
  });
});

describe('GET /users/me', () => {
  test('renvoie le profil avec un token valide', async () => {
    const token = await registerAndLogin();
    const res = await request(app).get('/users/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('amal@test.tn');
  });

  test('refuse sans token', async () => {
    const res = await request(app).get('/users/me');
    expect(res.status).toBe(401);
  });
});

describe('Supervision', () => {
  test('GET /health renvoie UP', async () => {
    const res = await request(app).get('/health');
    expect(res.body.status).toBe('UP');
  });

  test('GET /metrics expose les métriques Prometheus', async () => {
    await request(app).get('/health');
    const res = await request(app).get('/metrics');
    expect(res.text).toContain('http_requests_total');
  });
});
