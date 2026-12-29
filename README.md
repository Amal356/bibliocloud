# 📚 BiblioCloud — Plateforme de gestion de bibliothèque (microservices + DevOps)

[![CI](https://github.com/Amal356/bibliocloud/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Amal356/bibliocloud/actions/workflows/ci.yml)

Projet semestriel — **Master DevOps & Cloud, ISET Tozeur** — Année 2026/2027
Module : Projet Annuel 2

**Binôme :** Amal Jemli · Soulayma Hablani

---

## 🎯 Objectif

Concevoir une application web de gestion de bibliothèque en **architecture microservices**, entourée d'une **chaîne DevOps complète et automatisée** :

```
Jira (backlog) → GitHub (code + PR) → GitHub Actions (build + tests)
→ Docker (images) → Trivy (scan sécurité) → Registry (publication)
→ ArgoCD (GitOps) → Kubernetes (déploiement) → Prometheus + Grafana (supervision)
```

## 🧩 Microservices

| Service | Rôle | Techno | Persistance |
|---|---|---|---|
| `auth-service` | Inscription, connexion, gestion des utilisateurs et rôles (JWT) | Node.js 20 / Express | PostgreSQL 16 |
| `catalog-service` | Catalogue de livres, recherche, emprunts et retours | Python 3.12 / FastAPI | PostgreSQL 16 |
| `notification-service` | Notifications (confirmation d'emprunt, rappel de retour, retard) | Node.js 20 / Express | MongoDB 7 |

Chaque service possède sa propre base de données et est **déployable indépendamment**.

**Interface web** (`services/frontend`) : React 19 + Vite, servie par nginx (image non-root). Elle appelle les 3 microservices à travers l'Ingress, à la même adresse. Voir [docs/frontend.md](docs/frontend.md).

## 🛠️ Chaîne d'outils

| Catégorie | Outil retenu |
|---|---|
| Gestion de projet Agile | Jira (Scrum) |
| Code source | GitHub |
| Intégration continue | GitHub Actions |
| Conteneurisation | Docker |
| Scan de sécurité | Trivy |
| Orchestration | Kubernetes |
| Déploiement continu (GitOps) | ArgoCD |
| Supervision | Prometheus + Grafana |

## ✅ État : chaîne complète en place (v1.0)

| Étape | Mise en œuvre | Doc |
|---|---|---|
| Tests | 42 tests (Jest + Pytest + Vitest) à chaque PR | [ci.yml](.github/workflows/ci.yml) |
| Images | build multi-étapes, non-root, publiées sur GHCR avec le tag `sha-<commit>` | [conteneurisation](docs/conteneurisation.md) |
| Sécurité | scan Trivy : une faille CRITICAL corrigeable bloque la publication | [ci.yml](.github/workflows/ci.yml) |
| Kubernetes | K3S 3 VMs : Deployments (2 réplicas), StatefulSets + PVC, ConfigMap, Secret, Ingress Traefik | [kubernetes](docs/kubernetes.md) |
| GitOps | ArgoCD auto-sync + self-heal ; la CI ouvre une PR de déploiement avec le nouveau tag | [argocd](docs/argocd.md), [déploiement continu](docs/deploiement-continu.md) |
| Supervision | Prometheus, dashboard Grafana, 6 alertes, déployés par ArgoCD | [supervision](docs/supervision.md) |
| Bout en bout | `scripts/e2e-test.sh` : 8 étapes à travers l'Ingress | [e2e-test.sh](scripts/e2e-test.sh) |
| Interface web | React servie par nginx, 2 réplicas, même chaîne CI → Trivy → ArgoCD que les microservices | [frontend](docs/frontend.md) |

```
commit → PR relue → CI (tests → build → Trivy → publication sha-xxxxxxx)
       → PR de déploiement (tag) relue → ArgoCD → cluster K3S → Prometheus / Grafana
```

## 🚀 Démarrage

**En local (docker-compose)** :

```bash
cp .env.example .env
docker compose up --build -d
```

**Sur le cluster K3S** (une seule fois : secrets + ArgoCD) :

```bash
./scripts/create-secrets.sh            # mots de passe aléatoires, jamais dans Git
./scripts/create-grafana-secret.sh
kubectl apply -f argocd/application.yaml -f argocd/monitoring-stack.yaml -f argocd/monitoring-config.yaml
```

Ensuite, tout passe par Git : ArgoCD applique `k8s/` et `monitoring/` depuis `develop`.

Accès (fichier hosts → `192.168.56.10`) : `bibliocloud.local` (interface web) · `bibliocloud.local/api/...` · `argocd.local` · `grafana.local`

## 📁 Structure du dépôt (mono-repo)

```
bibliocloud/
├── services/
│   ├── auth-service/          # Microservice utilisateurs / authentification
│   ├── catalog-service/       # Microservice catalogue & emprunts
│   ├── notification-service/  # Microservice notifications
│   └── frontend/              # Interface web React (servie par nginx)
├── k8s/                       # Manifests Kubernetes (Kustomize) : services, bases, ConfigMap, Ingress
├── scripts/                   # Création des secrets, test de bout en bout
├── argocd/                    # Applications ArgoCD (GitOps)
├── monitoring/                # Config Prometheus, dashboards Grafana, règles d'alerte
├── docs/                      # Architecture, schémas, rapport
└── .github/                   # Workflows CI, template de Pull Request
```

## 🌿 Stratégie de branches

Nous utilisons **GitFlow simplifié** — voir [CONTRIBUTING.md](CONTRIBUTING.md).

- `main` : version stable, déployée en production (protégée)
- `develop` : intégration continue des fonctionnalités
- `feature/BIB-<n>-<description>` : une branche par user story Jira

Toute modification passe par une **Pull Request revue par l'autre membre du binôme**.

## 📅 Planning

| Semaine | Phase |
|---|---|
| S1 | Cadrage, backlog Jira, dépôt GitHub |
| S2 | Conception de l'architecture |
| S3–S4 | Développement des microservices |
| S5 | Conteneurisation (Docker, docker-compose) — *revue mi-parcours* |
| S6 | Intégration continue + Trivy |
| S7 | Orchestration Kubernetes |
| S8 | GitOps avec ArgoCD |
| S9 | Supervision Prometheus / Grafana |
| S10 | Finalisation, rapport, démonstration |

## 🔗 Liens

- Backlog Jira : https://jemliamal03.atlassian.net/jira/software/projects/BIB/boards/1
- Architecture : [docs/architecture.md](docs/architecture.md)
- Images Docker : https://github.com/Amal356?tab=packages&repo_name=bibliocloud
