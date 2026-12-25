#!/usr/bin/env bash
# Crée (ou met à jour) le Secret Kubernetes "bibliocloud-secrets" avec des mots de passe aléatoires.
# À lancer UNE fois sur le master K3S, avant le premier déploiement :
#   ./scripts/create-secrets.sh
#
# Bonne pratique : les mots de passe ne sont jamais écrits dans Git.
# Ils sont générés ici puis stockés uniquement dans le cluster (objet Secret).
# (En production, on utiliserait Sealed Secrets ou External Secrets.)
set -euo pipefail

NAMESPACE=bibliocloud
SECRET=bibliocloud-secrets

# Ne pas écraser un Secret existant : les bases ont déjà été initialisées avec ces mots de passe
if kubectl -n "$NAMESPACE" get secret "$SECRET" >/dev/null 2>&1; then
  echo "Le Secret $SECRET existe déjà dans le namespace $NAMESPACE : rien à faire."
  echo "(Pour le recréer : kubectl -n $NAMESPACE delete secret $SECRET, puis relancer ce script.)"
  exit 0
fi

# Mot de passe aléatoire de 24 caractères (lettres et chiffres uniquement : pas de souci dans les URL)
rand() { head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24; }

JWT_SECRET=$(rand)$(rand)
INTERNAL_TOKEN=$(rand)
AUTH_DB_USER=auth;              AUTH_DB_PASSWORD=$(rand)
CATALOG_DB_USER=catalog;        CATALOG_DB_PASSWORD=$(rand)
MONGO_ROOT_USER=notification;   MONGO_ROOT_PASSWORD=$(rand)

kubectl get namespace "$NAMESPACE" >/dev/null 2>&1 || kubectl create namespace "$NAMESPACE"

kubectl -n "$NAMESPACE" create secret generic "$SECRET" \
  --from-literal=JWT_SECRET="$JWT_SECRET" \
  --from-literal=INTERNAL_TOKEN="$INTERNAL_TOKEN" \
  --from-literal=AUTH_DB_USER="$AUTH_DB_USER" \
  --from-literal=AUTH_DB_PASSWORD="$AUTH_DB_PASSWORD" \
  --from-literal=AUTH_DATABASE_URL="postgres://${AUTH_DB_USER}:${AUTH_DB_PASSWORD}@auth-db:5432/auth_db" \
  --from-literal=CATALOG_DB_USER="$CATALOG_DB_USER" \
  --from-literal=CATALOG_DB_PASSWORD="$CATALOG_DB_PASSWORD" \
  --from-literal=CATALOG_DATABASE_URL="postgresql+psycopg2://${CATALOG_DB_USER}:${CATALOG_DB_PASSWORD}@catalog-db:5432/catalog_db" \
  --from-literal=MONGO_ROOT_USER="$MONGO_ROOT_USER" \
  --from-literal=MONGO_ROOT_PASSWORD="$MONGO_ROOT_PASSWORD" \
  --from-literal=MONGO_URL="mongodb://${MONGO_ROOT_USER}:${MONGO_ROOT_PASSWORD}@notification-db:27017/?authSource=admin"

kubectl -n "$NAMESPACE" label secret "$SECRET" app.kubernetes.io/part-of=bibliocloud --overwrite >/dev/null

echo "Secret $SECRET créé dans le namespace $NAMESPACE (11 clés, valeurs aléatoires)."
kubectl -n "$NAMESPACE" describe secret "$SECRET" | tail -n 14
