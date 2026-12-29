const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { createMemoryStore } = require('../src/store/memory');

const SECRET = 'test-secret';
const INTERNAL = 'interne-123';
const tokenFor = (sub, role = 'member') => jwt.sign({ sub: String(sub), role }, SECRET);

let app;
beforeEach(() => {
  app = createApp({ store: createMemoryStore(), jwtSecret: SECRET, internalToken: INTERNAL });
});

function createNotif(body) {
  return request(app).post('/notifications').set('X-Internal-Token', INTERNAL).send(body);
}

describe('POST /notifications (appel interne)', () => {
  test('crée une notification', async () => {
    const res = await createNotif({ userId: 2, type: 'LOAN_CONFIRMED', message: 'Emprunt confirmé' });
    expect(res.status).toBe(201);
    expect(res.body.read).toBe(false);
  });

  test('refuse sans token interne', async () => {
    const res = await request(app).post('/notifications').send({ userId: 2, type: 'LOAN_CONFIRMED', message: 'x' });
    expect(res.status).toBe(401);
  });

  test('refuse un type inconnu', async () => {
    const res = await createNotif({ userId: 2, type: 'AUTRE', message: 'x' });
    expect(res.status).toBe(400);
  });
});

describe('GET /notifications/:userId', () => {
  test("l'utilisateur voit ses notifications", async () => {
    await createNotif({ userId: 2, type: 'LOAN_CONFIRMED', message: 'A' });
    await createNotif({ userId: 3, type: 'LOAN_CONFIRMED', message: 'B' });
    const res = await request(app).get('/notifications/2').set('Authorization', `Bearer ${tokenFor(2)}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  test("un membre ne voit pas les notifications d'un autre", async () => {
    const res = await request(app).get('/notifications/3').set('Authorization', `Bearer ${tokenFor(2)}`);
    expect(res.status).toBe(403);
  });

  test("l'admin voit tout", async () => {
    const res = await request(app).get('/notifications/3').set('Authorization', `Bearer ${tokenFor(1, 'admin')}`);
    expect(res.status).toBe(200);
  });
});

describe('PATCH /notifications/:id/read', () => {
  test('marque comme lue', async () => {
    const created = await createNotif({ userId: 2, type: 'LOAN_OVERDUE', message: 'Retard' });
    const res = await request(app)
      .patch(`/notifications/${created.body.id}/read`)
      .set('Authorization', `Bearer ${tokenFor(2)}`);
    expect(res.body.read).toBe(true);
  });
});

describe('Supervision', () => {
  test('GET /health renvoie UP', async () => {
    expect((await request(app).get('/health')).body.status).toBe('UP');
  });
  test('GET /metrics', async () => {
    await request(app).get('/health');
    expect((await request(app).get('/metrics')).text).toContain('http_requests_total');
  });
});
