# Architecture — BiblioCloud

> Livrable de la **semaine 2 (Conception)** — Projet semestriel Master DevOps & Cloud, ISET Tozeur.
> Binôme : Amal Jemli · Soulayma Hablani

## 1. Découpage en microservices

L'application est découpée selon les **domaines métier** (un service = une responsabilité = une base de données) :

| Service | Responsabilité | Techno | Base de données | Port |
|---|---|---|---|---|
| `auth-service` | Comptes, rôles (admin / membre), émission des tokens JWT | Node.js 20 / Express | PostgreSQL (`auth_db`) | 3001 |
| `catalog-service` | Catalogue de livres, recherche, emprunts, retours, détection des retards | Python 3.12 / FastAPI | PostgreSQL (`catalog_db`) | 3002 |
| `notification-service` | Enregistrement et consultation des notifications (confirmation, retour, retard) | Node.js 20 / Express | MongoDB (`notifications`) | 3003 |

**Pourquoi ce découpage ?**
- Chaque service peut être **modifié, testé, construit et déployé seul** (exigence de l'énoncé).
- *Database per service* : aucun service ne lit la base d'un autre ; ils communiquent uniquement par API.
- Deux langages (Node.js et Python) montrent que la chaîne DevOps est **indépendante de la techno** : même pipeline, même Docker, même Kubernetes.
- MongoDB pour les notifications : données simples, sans relations, écrites souvent → une base document est adaptée.

## 2. Vue d'ensemble

```mermaid
flowchart TB
    U[Utilisateur / Client HTTP] --> I[Ingress NGINX<br/>bibliocloud.local]
    I -->|/api/auth| A[auth-service<br/>Node.js]
    I -->|/api/catalog| C[catalog-service<br/>FastAPI]
    I -->|/api/notifications| N[notification-service<br/>Node.js]
    A --> PA[(PostgreSQL<br/>auth_db)]
    C --> PC[(PostgreSQL<br/>catalog_db)]
    N --> M[(MongoDB)]
    C -.->|REST interne<br/>X-Internal-Token| N
    C -.->|vérifie le JWT<br/>secret partagé| A
    P[Prometheus] -.->|scrape /metrics| A & C & N
    G[Grafana] --> P
```

## 3. Communication inter-services

| De → Vers | Moyen | Sécurité |
|---|---|---|
| Client → tous les services | HTTP via Ingress | JWT `Authorization: Bearer <token>` |
| `catalog-service` → `notification-service` | REST synchrone `POST /notifications` | En-tête `X-Internal-Token` (Secret Kubernetes) |
| `catalog-service` / `notification-service` ← JWT de `auth-service` | Vérification locale du token (HS256, secret partagé `JWT_SECRET`) | Pas d'appel réseau à chaque requête |

**Tolérance aux pannes** : si `notification-service` est en panne, l'emprunt est quand même enregistré ; l'échec est journalisé et compté dans la métrique `notification_send_failures_total` (visible dans Grafana).

### Scénario : emprunt d'un livre

```mermaid
sequenceDiagram
    actor M as Membre
    participant A as auth-service
    participant C as catalog-service
    participant N as notification-service
    M->>A: POST /login (email, mot de passe)
    A-->>M: token JWT
    M->>C: POST /loans {book_id} + JWT
    C->>C: vérifie JWT, stock disponible
    C->>C: crée l'emprunt (échéance J+14), stock -1
    C->>N: POST /notifications LOAN_CONFIRMED
    N-->>C: 201
    C-->>M: 201 emprunt créé
    M->>N: GET /notifications/{userId} + JWT
    N-->>M: liste des notifications
```

**Retards** : le CronJob Kubernetes `rappels-retard` (`k8s/retards-cronjob.yaml`) appelle chaque jour à 8 h `POST /loans/check-overdue` ; chaque emprunt dépassé déclenche une notification `LOAN_OVERDUE` (une seule fois).

## 4. API

### auth-service (3001)
| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/register` | public | Créer un compte (le 1er compte devient admin) |
| POST | `/login` | public | Retourne un JWT (2 h) |
| GET | `/users/me` | connecté | Profil de l'utilisateur |
| GET | `/users` | admin | Liste des utilisateurs |

### catalog-service (3002)
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/books?search=` | public | Liste / recherche par titre ou auteur |
| GET | `/books/{id}` | public | Détail d'un livre |
| POST | `/books` | admin | Ajouter un livre |
| DELETE | `/books/{id}` | admin | Supprimer (si aucun exemplaire emprunté) |
| POST | `/loans` | connecté | Emprunter un livre |
| POST | `/loans/{id}/return` | propriétaire / admin | Rendre un livre |
| GET | `/loans/me` | connecté | Mes emprunts |
| POST | `/loans/check-overdue` | admin | Détecter les retards et notifier |

Documentation interactive automatique : `http://localhost:3002/docs` (Swagger généré par FastAPI).

### notification-service (3003)
| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/notifications` | interne (`X-Internal-Token`) | Créer une notification |
| GET | `/notifications/{userId}` | l'utilisateur / admin | Lister ses notifications |
| PATCH | `/notifications/{id}/read` | l'utilisateur / admin | Marquer comme lue |

### Commun aux 3 services
| Route | Utilisation |
|---|---|
| `GET /health` | Sondes Kubernetes `livenessProbe` / `readinessProbe` (vérifie aussi la base) |
| `GET /metrics` | Scrapé par Prometheus : `http_requests_total`, `http_request_duration_seconds` + métriques métier (`loans_created_total`, `active_loans`…) |

## 5. Modèle de données

```mermaid
erDiagram
    USERS {
        int id PK
        string email UK
        string password_hash
        string name
        string role
        datetime created_at
    }
    BOOKS {
        int id PK
        string title
        string author
        string isbn UK
        string category
        int total_copies
        int available_copies
    }
    LOANS {
        int id PK
        int book_id FK
        string user_id
        datetime borrowed_at
        datetime due_date
        datetime returned_at
    }
    NOTIFICATIONS {
        ObjectId _id PK
        string userId
        string type
        string message
        int loanId
        bool read
    }
    BOOKS ||--o{ LOANS : "est emprunté"
```

`USERS` est dans `auth_db`, `BOOKS`/`LOANS` dans `catalog_db`, `NOTIFICATIONS` dans MongoDB. `LOANS.user_id` et `NOTIFICATIONS.userId` référencent un utilisateur **par son identifiant seulement** (pas de clé étrangère entre bases : c'est le principe *database per service*).

## 6. Configuration (12-factor)

Toute la configuration passe par des **variables d'environnement** → ConfigMap / Secret Kubernetes en semaine 7.

| Variable | Service(s) | Type K8s |
|---|---|---|
| `JWT_SECRET` | les 3 | Secret |
| `INTERNAL_TOKEN` | catalog, notification | Secret |
| `DATABASE_URL` | auth, catalog | Secret |
| `MONGO_URL` | notification | Secret |
| `NOTIFICATION_URL` | catalog | ConfigMap |
| `LOAN_DAYS` | catalog | ConfigMap |
| `PORT` | auth, notification | ConfigMap |

Sans `DATABASE_URL` / `MONGO_URL`, les services Node démarrent avec un stockage **en mémoire** et catalog-service avec **SQLite** : pratique pour développer et pour les tests du pipeline CI.

## 7. Chaîne DevOps

```mermaid
flowchart LR
    J[Jira<br/>user story BIB-n] --> G[GitHub<br/>feature/BIB-n → PR → develop → main]
    G -->|push / PR| CI[GitHub Actions<br/>tests]
    CI --> D[docker build]
    D --> T{Trivy<br/>CRITICAL ?}
    T -->|oui| X[❌ pipeline en échec]
    T -->|non| R[push image GHCR<br/>tag = SHA du commit]
    R --> K[mise à jour du tag<br/>dans k8s/]
    K --> AR[ArgoCD<br/>auto-sync]
    AR --> KS[Kubernetes]
    KS --> PR[Prometheus] --> GR[Grafana<br/>dashboards + alertes]
```

| Étape | Semaine | Dossier |
|---|---|---|
| Tests unitaires (Jest, Pytest) | S3–S4 ✅ | `services/*/tests` |
| Dockerfiles + docker-compose | S5 | `services/*/Dockerfile`, `docker-compose.yml` |
| Pipeline CI + Trivy | S6 | `.github/workflows/` |
| Manifests Kubernetes | S7 | `k8s/` |
| ArgoCD | S8 | `argocd/` |
| Prometheus / Grafana | S9 | `monitoring/` |
