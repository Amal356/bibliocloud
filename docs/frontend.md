# Interface web (frontend)

Tickets Jira : BIB-53 (epic), BIB-54, BIB-55, BIB-56 (pages), BIB-57 (image + CI), BIB-58 (Kubernetes).

## Rôle

L'interface web permet d'utiliser BiblioCloud depuis un navigateur, sans `curl` :

| Page | Pour qui | Ce qu'elle fait | Service appelé |
|---|---|---|---|
| Connexion / inscription | tout le monde | crée un compte, se connecte, garde le jeton JWT | auth-service |
| Catalogue | lecteur | liste et recherche les livres, emprunte un livre disponible | catalog-service |
| Mes emprunts | lecteur | emprunts en cours (jours restants, retard), retour d'un livre, historique | catalog-service |
| Notifications | lecteur | confirmations d'emprunt et de retour, rappels de retard | notification-service |
| Ajouter un livre | bibliothécaire (admin) | ajoute un livre au catalogue | catalog-service |

## Technologies

- **React 19 + Vite** : application monopage (SPA), compilée en fichiers statiques (`dist/`).
- **Vitest + Testing Library** : 12 tests (client API, connexion, catalogue, ajout de livre).
- **nginx** (image `nginx/nginx-unprivileged`) : sert les fichiers statiques en production.

## Comment le navigateur parle aux microservices

```
Navigateur ──► http://bibliocloud.local ──► Ingress Traefik
                 /                      ──► frontend:8080            (pages, JS, CSS)
                 /api/auth/...          ──► auth-service:3001
                 /api/catalog/...       ──► catalog-service:3002
                 /api/notifications/... ──► notification-service:3003
```

Les pages et l'API sont **à la même adresse** : le navigateur n'a pas besoin de CORS.
Les chemins `/api/...` sont plus longs que `/` : Kubernetes les choisit en priorité.

Après la connexion, le jeton JWT est gardé dans `sessionStorage` (effacé à la fermeture
de l'onglet) et envoyé dans l'en-tête `Authorization: Bearer ...` à chaque appel.
Le lien « Ajouter un livre » n'apparaît que pour le rôle `admin` ; c'est le catalog-service
qui vérifie vraiment le rôle (le frontend ne fait que masquer le lien).

## Image Docker (BIB-57)

`services/frontend/Dockerfile` est en deux étapes :

1. `node:22-alpine` : `npm ci` puis `npm run build` produisent `dist/`.
2. `nginx/nginx-unprivileged:stable-alpine` : on garde seulement nginx et `dist/`
   (pas de Node.js ni de `node_modules` dans l'image finale).

Sécurité : utilisateur 101 (non-root), port 8080, `apk upgrade` pour les correctifs Alpine,
en-têtes `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, et `/health` pour
les sondes Kubernetes (`nginx.conf`).

## Intégration continue

Le frontend suit la même chaîne que les microservices (`.github/workflows/ci.yml`) :
tests Vitest (Node 22) → build de l'image → scan Trivy → publication sur GHCR → PR de déploiement.

Deux problèmes ont été détectés par la CI avant la fusion (PR #27) :

| Problème | Détecté par | Correction |
|---|---|---|
| Tests en échec sous Node 20 (Vite 8 et jsdom demandent Node 22) | job « Tests frontend » | Node 22 pour le frontend, Node 20 gardé pour les microservices |
| Failles CRITICAL dans l'image de base (`brotli-libs`, `nginx 1.30.6`) | Trivy, image non publiée | image maintenue `nginx/nginx-unprivileged` + `apk upgrade` |

## Déploiement Kubernetes (BIB-58)

`k8s/frontend.yaml` :

- Deployment `frontend` : 2 réplicas répartis sur les nœuds, mise à jour progressive sans coupure
  (`maxUnavailable: 0`), utilisateur 101, système de fichiers en lecture seule
  (nginx écrit seulement dans `/tmp`), toutes les capacités Linux retirées, sondes sur `/health`.
- Service `frontend` (ClusterIP, port nommé `web` 8080). Le port ne s'appelle pas `http` :
  le ServiceMonitor de Prometheus ne lit que les ports `http` des API, et nginx n'a pas de `/metrics`.

L'image et son tag `sha-xxxxxxx` sont définis dans `k8s/kustomization.yaml` ; la CI les met à jour
et ArgoCD déploie après la fusion de la PR de déploiement.

## Lancer en local

```bash
cd services/frontend
npm ci
npm test       # 12 tests
npm run dev    # http://localhost:5173 (les appels /api sont envoyés au cluster)
```
