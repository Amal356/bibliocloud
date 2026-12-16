# auth-service

Microservice de gestion des utilisateurs et de l'authentification (JWT).

- **Techno :** Node.js 20 / Express
- **Base de données :** PostgreSQL (ou mémoire si `DATABASE_URL` est absent)
- **Port :** 3001

## Lancer en local

```bash
npm install
JWT_SECRET=dev-secret npm start
npm test
```

## Endpoints

| Méthode | Route | Accès |
|---|---|---|
| POST | `/register` | public (le 1er compte devient admin) |
| POST | `/login` | public → `{ token }` |
| GET | `/users/me` | JWT |
| GET | `/users` | admin |
| GET | `/health`, `/metrics` | supervision |

## Variables d'environnement

`PORT` (3001), `JWT_SECRET` (obligatoire), `DATABASE_URL` (ex. `postgres://user:pass@host:5432/auth_db`)
