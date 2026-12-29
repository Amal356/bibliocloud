# catalog-service

Microservice métier : catalogue de livres, recherche, emprunts, retours et retards.

- **Techno :** Python 3.12 / FastAPI
- **Base de données :** PostgreSQL (ou SQLite si `DATABASE_URL` est absent)
- **Port :** 3002

## Lancer en local

```bash
python -m venv .venv
source .venv/bin/activate        # Windows : .venv\Scripts\activate
pip install -r requirements-dev.txt
JWT_SECRET=dev-secret uvicorn app.main:app --port 3002 --reload
pytest
```

Documentation Swagger : http://localhost:3002/docs

## Endpoints

| Méthode | Route | Accès |
|---|---|---|
| GET | `/books?search=` , `/books/{id}` | public |
| POST / DELETE | `/books` , `/books/{id}` | admin |
| POST | `/loans` | JWT |
| POST | `/loans/{id}/return` | propriétaire ou admin |
| GET | `/loans/me` | JWT |
| POST | `/loans/check-overdue` | admin (appelé par un CronJob) |
| GET | `/health`, `/metrics` | supervision |

## Variables d'environnement

`JWT_SECRET` (obligatoire), `DATABASE_URL` (ex. `postgresql+psycopg2://user:pass@host:5432/catalog_db`),
`NOTIFICATION_URL` (http://localhost:3003), `INTERNAL_TOKEN`, `LOAN_DAYS` (14)
