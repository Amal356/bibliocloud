# Déploiement continu avec ArgoCD (BIB-42, BIB-43)

## Principe : GitOps

Git est la **seule source de vérité**. ArgoCD tourne **dans** le cluster et
compare en permanence l'état du cluster avec le dossier `k8s/` de la branche
`develop` sur GitHub. Si Git change, ArgoCD applique le changement ; si quelqu'un
modifie le cluster à la main, ArgoCD remet l'état décrit dans Git (*self-heal*).

```
 développeur ──PR──► GitHub (develop / k8s/) ◄──lit toutes les 3 min── ArgoCD (dans K3S)
                                                                       │
                                                                       └─► applique sur le namespace bibliocloud
```

**Modèle « pull »** : c'est le cluster qui va chercher les changements sur GitHub.
Notre cluster est sur un réseau privé (VirtualBox 192.168.56.0/24), GitHub ne
pourrait pas s'y connecter : le modèle pull d'ArgoCD est donc le bon choix, et
aucun identifiant du cluster n'est stocké dans GitHub.

## Installation (BIB-42)

Installation officielle, non-HA (adaptée à 3 VMs) :

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
```

Accès web via l'Ingress Traefik :

| Fichier | Rôle |
|---|---|
| `argocd/argocd-cmd-params-cm.yaml` | `server.insecure: "true"` : HTTP derrière Traefik |
| `argocd/argocd-ingress.yaml` | Ingress `argocd.local` → service `argocd-server` |

```bash
kubectl apply -f argocd/argocd-cmd-params-cm.yaml -f argocd/argocd-ingress.yaml
kubectl -n argocd rollout restart deployment argocd-server
```

PC : ajouter `192.168.56.10 argocd.local` au fichier hosts, puis ouvrir
http://argocd.local (utilisateur `admin`).

Mot de passe initial (généré par ArgoCD, jamais écrit dans Git) :

```bash
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
```
