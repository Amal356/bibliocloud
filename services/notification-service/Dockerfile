# ---------- Étape 1 : installation des dépendances de production ----------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------- Étape 2 : image finale légère ----------
FROM node:20-alpine
ENV NODE_ENV=production \
    PORT=3003
WORKDIR /app
# Copie uniquement ce qui est nécessaire (pas les tests ni les outils de dev)
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
# Sécurité (BIB-35) : npm, npx, yarn et corepack ne servent pas à l'exécution.
# On les supprime de l'image finale : moins de surface d'attaque, et Trivy y avait
# trouvé des failles CRITICAL (cross-spawn, tar embarqués dans npm).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
# Bonne pratique sécurité : ne jamais exécuter en root
USER node
EXPOSE 3003
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3003/health || exit 1
CMD ["node", "src/server.js"]
