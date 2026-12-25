# Déploiement Kubernetes — BiblioCloud (semaine 7)

Cluster cible : **K3S**, 3 machines virtuelles.

| Nœud | IP | Rôle |
|---|---|---|
| k3s-master | 192.168.56.10 | control plane |
| k3s-agent1 | 192.168.56.11 | worker |
| k3s-agent2 | 192.168.56.12 | worker |

## Organisation des manifests (`k8s/`)

| Fichier | Contenu |
|---|---|
| `namespace.yaml` | Namespace `bibliocloud` (isolation du projet) |
| `auth-service.yaml` | Deployment (2 réplicas) + Service ClusterIP :3001 |
| `catalog-service.yaml` | Deployment (2 réplicas) + Service ClusterIP :3002 |
| `notification-service.yaml` | Deployment (2 réplicas) + Service ClusterIP :3003 |
| `ingress.yaml` | Ingress Traefik `bibliocloud.local` + Middleware StripPrefix |
| `kustomization.yaml` | Liste des ressources et images GHCR (utilisé aussi par ArgoCD) |

ConfigMap/Secret (BIB-38) et bases de données (BIB-40) complètent ce dossier.

## Accès externe (Ingress)

```
Navigateur ──► Traefik (port 80, tous les nœuds)
                 ├── /api/auth/*           ──► auth-service:3001
                 ├── /api/catalog/*        ──► catalog-service:3002
                 └── /api/notifications/*  ──► notification-service:3003
```

Le Middleware `strip-api-prefix` retire le préfixe `/api/<service>` : les services
gardent leurs routes d'origine (`/login`, `/books`, …). Seul l'Ingress est exposé ;
les microservices et les bases restent internes (ClusterIP).

Sur le PC, ajouter dans `C:\Windows\System32\drivers\etc\hosts` :

```
192.168.56.10  bibliocloud.local
```

## Bonnes pratiques appliquées

- **2 réplicas** par service, répartis sur des nœuds différents (`topologySpreadConstraints`)
- **Rolling update** sans coupure (`maxUnavailable: 0`)
- **initContainer** : attente de la base de données avant le démarrage
- **readinessProbe** sur `/health` (vérifie la base), **livenessProbe** TCP
- **requests / limits** CPU et mémoire sur chaque conteneur
- **Sécurité** : `runAsNonRoot`, `readOnlyRootFilesystem`, `capabilities: drop ALL`,
  `seccompProfile: RuntimeDefault`, `automountServiceAccountToken: false`
- **Aucun secret dans Git** : variables lues depuis le Secret `bibliocloud-secrets`

## Déploiement manuel (S7)

```bash
kubectl apply -k k8s/
kubectl -n bibliocloud get pods -o wide
kubectl -n bibliocloud get svc,ingress
```

## Test

```bash
curl http://bibliocloud.local/api/auth/health
curl http://bibliocloud.local/api/catalog/health
curl http://bibliocloud.local/api/notifications/health
```
