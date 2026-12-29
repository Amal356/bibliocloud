# notification-service

Microservice de notifications (confirmation d'emprunt, retour, alerte de retard).

- **Techno :** Node.js 20 / Express
- **Base de données :** MongoDB (ou mémoire si `MONGO_URL` est absent)
- **Port :** 3003

## Lancer en local

```bash
npm install
JWT_SECRET=dev-secret INTERNAL_TOKEN=dev-internal npm start
npm test
```

## Endpoints

| Méthode | Route | Accès |
|---|---|---|
| POST | `/notifications` | interne, en-tête `X-Internal-Token` |
| GET | `/notifications/:userId` | JWT (l'utilisateur lui-même ou admin) |
| PATCH | `/notifications/:id/read` | JWT |
| GET | `/health`, `/metrics` | supervision |

Types : `LOAN_CONFIRMED`, `RETURN_CONFIRMED`, `RETURN_REMINDER`, `LOAN_OVERDUE`

## Variables d'environnement

`PORT` (3003), `JWT_SECRET`, `INTERNAL_TOKEN`, `MONGO_URL` (ex. `mongodb://host:27017`)
