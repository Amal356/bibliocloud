# ---------- Étape 1 : construire l'application React (Vite) ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

# ---------- Étape 2 : image finale = nginx sans root + fichiers statiques ----------
# Pas de Node.js ni de node_modules dans l'image finale : seulement nginx et dist/
# Image officielle NGINX sans root (le dépôt nginxinc/ n'est plus mis à jour, le projet a migré vers nginx/)
FROM nginx/nginx-unprivileged:stable-alpine
# Sécurité (scan Trivy) : on applique les correctifs Alpine publiés depuis la sortie de l'image de base
USER root
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Bonne pratique sécurité : utilisateur nginx (uid 101), jamais root
USER 101
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:8080/health || exit 1
