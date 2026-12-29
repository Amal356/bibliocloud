# frontend — interface web BiblioCloud (React + Vite)

Pages : connexion / inscription, catalogue (recherche, emprunt), mes emprunts (retour),
notifications, et pour le bibliothécaire l'ajout de livres.

L'application appelle les 3 microservices **à travers l'Ingress, à la même adresse**
(`/api/auth`, `/api/catalog`, `/api/notifications`) : pas de CORS à configurer.
Le jeton JWT est gardé dans `sessionStorage`.

```bash
npm ci
npm test          # 12 tests Vitest
npm run dev       # développement (proxy /api vers le cluster)
npm run build     # fichiers statiques dans dist/
```

En production, `dist/` est servi par nginx (image non-root) — voir le Dockerfile.
