# Conteneurisation — BiblioCloud (semaine 5)

## Images Docker

| Service | Image de base | Port | Utilisateur |
|---|---|---|---|
| auth-service | `node:20-alpine` | 3001 | `node` (non-root) |
| notification-service | `node:20-alpine` | 3003 | `node` (non-root) |
| catalog-service | `python:3.12-slim` | 3002 | `appuser` (non-root) |

## Bonnes pratiques appliquées

- **Multi-stage build** : les dépendances sont installées dans une première étape, l'image finale ne contient que le nécessaire.
- **Images légères** : `alpine` / `slim`.
- **Dépendances de production uniquement** : `npm ci --omit=dev` (pas de Jest dans l'image).
- **Utilisateur non-root** : limite les dégâts en cas de compromission du conteneur.
- **`.dockerignore`** : les tests, `node_modules`, `.venv` et les fichiers `.env` ne sont jamais copiés dans l'image.
- **HEALTHCHECK** : Docker vérifie `/health` toutes les 15 s.
- **Aucun secret dans les images** : tout passe par des variables d'environnement (`.env`, puis Secrets Kubernetes en semaine 7).

## docker-compose (tests locaux)

6 conteneurs : 3 microservices + 3 bases (PostgreSQL ×2, MongoDB).
Les services attendent que leur base soit prête (`depends_on: condition: service_healthy`).

```bash
cp .env.example .env
docker compose up --build -d
docker compose ps          # tout doit être "healthy" / "running"
```

Arrêt : `docker compose down` (ajouter `-v` pour effacer aussi les données).
