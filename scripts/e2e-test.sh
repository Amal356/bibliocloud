#!/usr/bin/env bash
# BiblioCloud — Test de bout en bout (BIB-50)
# Rejoue un vrai scénario utilisateur à travers l'Ingress, sur l'application déployée :
#   santé des 3 services → inscription → connexion → ajout d'un livre (admin)
#   → emprunt → notification (MongoDB) → retour → contrôle des droits (RBAC)
# Chaque étape affiche OK ou ÉCHEC ; le script s'arrête au premier échec (code de sortie 1).
#
# Usage (sur le master ou sur tout poste qui joint le cluster) :
#   ADMIN_EMAIL=... ADMIN_PASSWORD=... ./scripts/e2e-test.sh
# Variables optionnelles : BASE_URL (défaut http://192.168.56.10), HOST (défaut bibliocloud.local)
# Le compte admin n'est jamais écrit dans ce fichier : il est passé par variables d'environnement.
set -euo pipefail

BASE_URL="${BASE_URL:-http://192.168.56.10}"
HOST="${HOST:-bibliocloud.local}"
: "${ADMIN_EMAIL:?Définir ADMIN_EMAIL (compte bibliothécaire)}"
: "${ADMIN_PASSWORD:?Définir ADMIN_PASSWORD}"

STAMP="$(date +%s)"
MEMBER_EMAIL="e2e-${STAMP}@biblio.tn"
MEMBER_PASSWORD="E2e-${STAMP}"
ISBN="978${STAMP}"
STEP=0

ok()   { echo "  ✅ $1"; }
fail() { echo "  ❌ $1"; echo; echo "RÉSULTAT : ÉCHEC à l'étape ${STEP}"; exit 1; }
step() { STEP=$((STEP + 1)); echo "[${STEP}] $1"; }

# Appel HTTP : api METHODE CHEMIN [JSON] [TOKEN] → corps dans $BODY, code dans $CODE
api() {
  local method="$1" path="$2" data="${3:-}" token="${4:-}"
  local args=(-s -o /tmp/e2e-body -w '%{http_code}' -X "$method" -H "Host: ${HOST}" -H "Content-Type: application/json")
  [[ -n "$token" ]] && args+=(-H "Authorization: Bearer ${token}")
  [[ -n "$data" ]] && args+=(-d "$data")
  CODE="$(curl "${args[@]}" "${BASE_URL}${path}")" || CODE="000"
  BODY="$(cat /tmp/e2e-body 2>/dev/null || true)"
}
# Lire un champ JSON : json CHAMP  (ex. json token, json id)
json() { python3 -c "import sys,json; d=json.loads(sys.argv[1]); print(d$1)" "$BODY"; }

echo "=== Test de bout en bout BiblioCloud — ${BASE_URL} (Host: ${HOST}) ==="

step "Santé des 3 microservices (via l'Ingress Traefik)"
for svc in auth catalog notifications; do
  api GET "/api/${svc}/health"
  [[ "$CODE" == "200" && "$BODY" == *'"UP"'* ]] && ok "${svc} : UP" || fail "${svc} : HTTP ${CODE} ${BODY}"
done

step "Inscription d'un nouveau lecteur (auth-service → PostgreSQL auth_db)"
api POST /api/auth/register "{\"email\":\"${MEMBER_EMAIL}\",\"password\":\"${MEMBER_PASSWORD}\",\"name\":\"Lecteur E2E\"}"
[[ "$CODE" == "201" || "$CODE" == "200" ]] || fail "HTTP ${CODE} ${BODY}"
MEMBER_ID="$(json "['id']")"; ROLE="$(json "['role']")"
[[ "$ROLE" == "member" ]] && ok "compte ${MEMBER_EMAIL} créé (id ${MEMBER_ID}, rôle member)" || fail "rôle inattendu : ${ROLE}"

step "Connexion du lecteur et de l'admin (jeton JWT)"
api POST /api/auth/login "{\"email\":\"${MEMBER_EMAIL}\",\"password\":\"${MEMBER_PASSWORD}\"}"
[[ "$CODE" == "200" ]] || fail "lecteur : HTTP ${CODE} ${BODY}"
MEMBER_TOKEN="$(json "['token']")"; ok "jeton lecteur reçu"
api POST /api/auth/login "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}"
[[ "$CODE" == "200" ]] || fail "admin : HTTP ${CODE} ${BODY}"
ADMIN_TOKEN="$(json "['token']")"; ok "jeton admin reçu"

step "Ajout d'un livre par l'admin (catalog-service → PostgreSQL catalog_db)"
api POST /api/catalog/books "{\"title\":\"Livre E2E ${STAMP}\",\"author\":\"Test automatique\",\"isbn\":\"${ISBN}\",\"total_copies\":2}" "$ADMIN_TOKEN"
[[ "$CODE" == "201" ]] || fail "HTTP ${CODE} ${BODY}"
BOOK_ID="$(json "['id']")"; ok "livre id ${BOOK_ID} créé (2 exemplaires)"

step "Contrôle des droits : un lecteur ne peut pas ajouter de livre (RBAC)"
api POST /api/catalog/books "{\"title\":\"Interdit\",\"author\":\"x\",\"isbn\":\"979${STAMP}\"}" "$MEMBER_TOKEN"
[[ "$CODE" == "403" ]] && ok "refusé comme prévu (HTTP 403)" || fail "attendu 403, reçu ${CODE}"

step "Emprunt du livre par le lecteur"
api POST /api/catalog/loans "{\"book_id\":${BOOK_ID}}" "$MEMBER_TOKEN"
[[ "$CODE" == "201" ]] || fail "HTTP ${CODE} ${BODY}"
LOAN_ID="$(json "['id']")"; DUE="$(json "['due_date']")"
ok "emprunt id ${LOAN_ID}, à rendre le ${DUE%%T*}"
api GET "/api/catalog/books/${BOOK_ID}" "" "$MEMBER_TOKEN"
[[ "$(json "['available_copies']")" == "1" ]] && ok "exemplaires disponibles : 2 → 1" || fail "stock incorrect : ${BODY}"

step "Notification envoyée par catalog-service à notification-service (MongoDB)"
FOUND=""
for _ in 1 2 3 4 5; do
  api GET "/api/notifications/notifications/${MEMBER_ID}" "" "$MEMBER_TOKEN"
  if [[ "$BODY" == *LOAN_CONFIRMED* && "$BODY" == *"E2E ${STAMP}"* ]]; then FOUND=1; break; fi
  sleep 1
done
[[ -n "$FOUND" ]] && ok "notification LOAN_CONFIRMED reçue" || fail "aucune notification : ${BODY}"

step "Retour du livre"
api POST "/api/catalog/loans/${LOAN_ID}/return" "" "$MEMBER_TOKEN"
[[ "$CODE" == "200" && "$(json "['returned_at']")" != "None" ]] && ok "livre rendu" || fail "HTTP ${CODE} ${BODY}"

echo
echo "RÉSULTAT : ✅ les ${STEP} étapes sont réussies — la chaîne complète fonctionne"
