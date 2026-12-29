const express = require('express');
const jwt = require('jsonwebtoken');
const { createMetrics } = require('./metrics');

const TYPES = ['LOAN_CONFIRMED', 'RETURN_CONFIRMED', 'RETURN_REMINDER', 'LOAN_OVERDUE'];

function createApp({ store, jwtSecret, internalToken }) {
  if (!jwtSecret) throw new Error('JWT_SECRET est obligatoire');

  const app = express();
  const metrics = createMetrics('notification-service');
  app.use(express.json());
  app.use(metrics.middleware);

  // Appels service-à-service (catalog-service → notification-service)
  function requireInternal(req, res, next) {
    if (internalToken && req.headers['x-internal-token'] !== internalToken) {
      return res.status(401).json({ error: 'Appel interne non autorisé' });
    }
    return next();
  }

  // Appels utilisateurs : même JWT que celui émis par auth-service
  function requireAuth(req, res, next) {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Token manquant' });
    try {
      req.user = jwt.verify(token, jwtSecret);
      return next();
    } catch {
      return res.status(401).json({ error: 'Token invalide ou expiré' });
    }
  }

  function canAccess(req, userId) {
    return req.user.role === 'admin' || String(req.user.sub) === String(userId);
  }

  app.post('/notifications', requireInternal, async (req, res, next) => {
    try {
      const { userId, type, message, loanId } = req.body || {};
      if (!userId) return res.status(400).json({ error: 'userId est obligatoire' });
      if (!TYPES.includes(type)) return res.status(400).json({ error: `type doit être parmi : ${TYPES.join(', ')}` });
      if (!message) return res.status(400).json({ error: 'message est obligatoire' });
      const notification = await store.create({ userId, type, message, loanId });
      console.log(`[notification] ${type} → utilisateur ${userId} : ${message}`);
      return res.status(201).json(notification);
    } catch (err) {
      return next(err);
    }
  });

  app.get('/notifications/:userId', requireAuth, async (req, res, next) => {
    try {
      if (!canAccess(req, req.params.userId)) return res.status(403).json({ error: 'Accès refusé' });
      return res.json(await store.listByUser(req.params.userId));
    } catch (err) {
      return next(err);
    }
  });

  app.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
    try {
      const existing = await store.findById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Notification introuvable' });
      if (!canAccess(req, existing.userId)) return res.status(403).json({ error: 'Accès refusé' });
      return res.json(await store.markRead(req.params.id));
    } catch (err) {
      return next(err);
    }
  });

  app.get('/health', async (req, res) => {
    try {
      await store.ping();
      res.json({ status: 'UP', service: 'notification-service' });
    } catch {
      res.status(503).json({ status: 'DOWN', service: 'notification-service' });
    }
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', metrics.register.contentType);
    res.end(await metrics.register.metrics());
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Erreur interne' });
  });

  return app;
}

module.exports = { createApp, TYPES };
