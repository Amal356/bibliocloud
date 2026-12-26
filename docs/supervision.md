# Supervision : Prometheus + Grafana (BIB-46)

## Objectif

Savoir à tout moment si BiblioCloud fonctionne bien : nombre de requêtes,
erreurs, temps de réponse, emprunts en cours, mémoire et CPU des pods.

## Architecture

```
 auth-service ─┐
 catalog-service ─┼─ GET /metrics ──► Prometheus ──► Grafana (dashboards)
 notification-service ─┘     (toutes les 30 s)  │
                                              └──► Alertmanager (alertes, BIB-48)
```

- **Prometheus** lit (« scrape ») les métriques des services toutes les 30 s
  et les garde 3 jours.
- **ServiceMonitor** (`monitoring/servicemonitor.yaml`) : dit à Prometheus
  *quoi* lire. Il sélectionne les Services `app.kubernetes.io/part-of: bibliocloud`
  qui ont un port `http`.
- **Grafana** affiche les métriques en graphiques (dashboard : BIB-47).
- **Alertmanager** envoie les alertes (règles : BIB-48).

Tout est installé avec le chart Helm **kube-prometheus-stack** dans le namespace
`monitoring`, avec nos valeurs dans `monitoring/prometheus-values.yaml`.

## Métriques exposées par nos services

| Métrique | Type | Services | Sens |
|---|---|---|---|
| `http_requests_total{method,route,status}` | Counter | les 3 | nombre de requêtes HTTP |
| `http_request_duration_seconds` | Histogram | les 3 | temps de réponse |
| `loans_created_total` / `loans_returned_total` | Counter | catalog | emprunts créés / rendus |
| `active_loans` | Gauge | catalog | emprunts en cours |
| `process_*`, `nodejs_*` | divers | auth, notification | mémoire, CPU, event loop |

Le label `job` vaut le nom du Service (`auth-service`, `catalog-service`,
`notification-service`).

## Choix adaptés à notre cluster (3 VMs, peu de RAM)

- etcd, scheduler, controller-manager et kube-proxy sont **désactivés** :
  K3S les regroupe dans un seul binaire, ils ne sont pas scrapables séparément.
- Rétention courte (3 jours), disque de 2 Gi (`local-path`).
- `requests` / `limits` sur chaque composant.
- Mot de passe admin Grafana dans un **Secret** créé par
  `scripts/create-grafana-secret.sh` : jamais dans Git.

## Installation (test manuel, avant la gestion par ArgoCD)

Sur le master :

```bash
./scripts/create-grafana-secret.sh
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
  -n monitoring -f monitoring/prometheus-values.yaml
kubectl apply -f monitoring/servicemonitor.yaml
```

Ensuite, c'est **ArgoCD** qui gérera cette installation (GitOps, sans étape manuelle).

## Vérifier

```bash
kubectl -n monitoring get pods
kubectl -n monitoring port-forward svc/kube-prometheus-stack-prometheus 9090
# Navigateur : http://localhost:9090/targets → les 3 services doivent être "UP"
```

Grafana : ajouter `192.168.56.10 grafana.local` au fichier hosts du PC,
puis ouvrir http://grafana.local (utilisateur `admin`, mot de passe lu avec la
commande affichée par le script).

## Dashboard Grafana (BIB-47)

Fichier : `monitoring/grafana-dashboard.yaml`. C'est une **ConfigMap** avec le
label `grafana_dashboard: "1"` : le sidecar de Grafana la détecte et charge le
dashboard tout seul (aucun import à la main, le dashboard est versionné dans Git).

Dashboard **« BiblioCloud — Vue d'ensemble »**, rafraîchi toutes les 30 s :

| Panneau | Requête PromQL (résumé) | À quoi ça sert |
|---|---|---|
| Services UP | `up` | Prometheus lit-il bien chaque service ? |
| Pods disponibles | `kube_deployment_status_replicas_available` | 2 réplicas prêts par service ? |
| Emprunts créés / rendus | `increase(loans_created_total[1h])` | activité métier |
| Requêtes par seconde | `rate(http_requests_total[5m])` | charge par service |
| Taux d'erreurs 5xx | 5xx / total × 100 | qualité de service |
| Temps de réponse p95 | `histogram_quantile(0.95, …)` | lenteur ressentie |
| Requêtes par code HTTP | par `status` | 2xx / 4xx / 5xx |
| Mémoire / CPU des pods | `container_memory_working_set_bytes`, `container_cpu_usage_seconds_total` | consommation vs limits |

Installation : `kubectl apply -f monitoring/grafana-dashboard.yaml`
(ensuite géré par ArgoCD). Puis http://grafana.local → Dashboards → BiblioCloud.

## Déploiement de la supervision par ArgoCD (BIB-48)

L'installation à la main (`helm upgrade --install`) ci-dessus n'est plus utilisée :
la supervision est déployée **par ArgoCD**, depuis Git, comme l'application.

| Application ArgoCD | Fichier | Contenu |
|---|---|---|
| `monitoring-stack` | `argocd/monitoring-stack.yaml` | chart Helm kube-prometheus-stack **96.11.0** (version épinglée) + nos valeurs `monitoring/prometheus-values.yaml` (*multi-source*) |
| `monitoring-config` | `argocd/monitoring-config.yaml` | `servicemonitor.yaml`, `grafana-dashboard.yaml`, `alerts.yaml` |

Seule étape hors Git (comme pour les secrets de l'application) : le Secret admin de Grafana.

```bash
./scripts/create-grafana-secret.sh
kubectl apply -f argocd/monitoring-stack.yaml -f argocd/monitoring-config.yaml
```

## Alertes (BIB-48)

Fichier : `monitoring/alerts.yaml` (objet `PrometheusRule`, chargé automatiquement par Prometheus).

| Alerte | Condition | Gravité |
|---|---|---|
| `BiblioCloudServiceDown` | `up == 0` pendant 1 min | critical |
| `BiblioCloudDatabaseDown` | aucun pod prêt pour une base pendant 2 min | critical |
| `BiblioCloudReplicasManquants` | réplicas disponibles < demandés pendant 5 min | warning |
| `BiblioCloudPodRedemarreSouvent` | plus de 2 redémarrages en 15 min | warning |
| `BiblioCloudTauxErreurs5xx` | plus de 5 % de réponses 5xx pendant 5 min | warning |
| `BiblioCloudReponsesLentes` | p95 > 1 s pendant 5 min | warning |

Cycle d'une alerte : **Inactive → Pending** (condition vraie, on attend la durée `for`)
→ **Firing** (envoyée à Alertmanager).

Où les voir : Prometheus → onglet **Alerts**, Alertmanager, et Grafana → **Alerting**.
