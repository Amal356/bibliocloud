const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createMetrics } = require('./metrics');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

function createApp({ store, jwtSecret, jwtExpiresIn = '2h' }) {
  if (!jwtSecret) throw new Error('JWT_SECRET est obligatoire');

  const app = express();
  const metrics = createMetrics('auth-service');
  app.use(express.json());
  app.use(metrics.middleware);

  // Vérifie le header "Authorization: Bearer <token>"
  function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Token manquant' });
    }
    try {
      req.user = jwt.verify(token, jwtSecret);
      return next();
    } catch {
      return res.status(401).json({ error: 'Token invalide ou expiré' });
    }
  }

  function requireAdmin(req, res, next) {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Réservé aux administrateurs' });
    return next();
  }

  app.post('/register', async (req, res, next) => {
    try {
      const { email, password, name } = req.body || {};
      if (!email || !EMAIL_REGEX.test(email)) return res.status(400).json({ error: 'Email invalide' });
      if (!password || password.length < 8) {
        return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caractères' });
      }
      if (!name) return res.status(400).json({ error: 'Le nom est obligatoire' });
      if (await store.findByEmail(email)) return res.status(409).json({ error: 'Email déjà utilisé' });

      // Le premier compte créé devient administrateur (bibliothécaire)
      const role = (await store.listUsers()).length === 0 ? 'admin' : 'member';
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await store.createUser({ email, passwordHash, name, role });
      return res.status(201).json(publicUser(user));
    } catch (err) {
      return next(err);
    }
  });

  app.post('/login', async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      const user = email ? await store.findByEmail(email) : null;
      if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
        return res.status(401).json({ error: 'Identifiants incorrects' });
      }
      const token = jwt.sign(
        { sub: String(user.id), email: user.email, name: user.name, role: user.role },
        jwtSecret,
        { expiresIn: jwtExpiresIn }
      );
      return res.json({ token, user: publicUser(user) });
    } catch (err) {
      return next(err);
    }
  });

  app.get('/users/me', requireAuth, async (req, res, next) => {
    try {
      const user = await store.findById(req.user.sub);
      if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
      return res.json(publicUser(user));
    } catch (err) {
      return next(err);
    }
  });

  app.get('/users', requireAuth, requireAdmin, async (req, res, next) => {
    try {
      return res.json((await store.listUsers()).map(publicUser));
    } catch (err) {
      return next(err);
    }
  });

  // Sonde Kubernetes (liveness / readiness)
  app.get('/health', async (req, res) => {
    try {
      await store.ping();
      res.json({ status: 'UP', service: 'auth-service' });
    } catch {
      res.status(503).json({ status: 'DOWN', service: 'auth-service' });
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

module.exports = { createApp };
