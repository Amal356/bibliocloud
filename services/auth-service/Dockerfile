# ---------- Étape 1 : installation des dépendances de production ----------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------- Étape 2 : image finale légère ----------
FROM node:20-alpine
ENV NODE_ENV=production \
    PORT=3001
WORKDIR /app
# Copie uniquement ce qui est nécessaire (pas les tests ni les outils de dev)
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
# Bonne pratique sécurité : ne jamais exécuter en root
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3001/health || exit 1
CMD ["node", "src/server.js"]
