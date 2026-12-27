#!/usr/bin/env bash
# BiblioCloud — Crée le Secret du compte admin de Grafana (BIB-46).
# Le mot de passe est aléatoire et n'est JAMAIS écrit dans Git.
# Usage (sur le master) : ./scripts/create-grafana-secret.sh
set -euo pipefail

NAMESPACE="monitoring"
SECRET="grafana-admin"

kubectl get namespace "$NAMESPACE" >/dev/null 2>&1 || kubectl create namespace "$NAMESPACE"

if kubectl -n "$NAMESPACE" get secret "$SECRET" >/dev/null 2>&1; then
  echo "Le Secret $SECRET existe déjà dans $NAMESPACE : rien à faire."
  exit 0
fi

PASSWORD="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"

kubectl -n "$NAMESPACE" create secret generic "$SECRET" \
  --from-literal=admin-user=admin \
  --from-literal=admin-password="$PASSWORD"

echo "Secret $SECRET créé dans $NAMESPACE."
echo "Pour lire le mot de passe :"
echo "  kubectl -n $NAMESPACE get secret $SECRET -o jsonpath='{.data.admin-password}' | base64 -d; echo"
