# Chaîne complète : du commit au cluster (BIB-44)

## Le problème

Les manifests utilisaient le tag fixe `develop`. Quand la CI publiait une nouvelle
image, **rien ne changeait dans Git** : ArgoCD (qui compare le cluster avec Git)
ne voyait aucune différence et ne redéployait pas.

## La solution : la CI écrit le tag dans Git

Chaque image est publiée avec un tag unique **`sha-<7 caractères du commit>`**.
Après la publication, le job `update-manifest` de la CI :

1. écrit ce tag dans `k8s/kustomization.yaml` (`newTag: sha-xxxxxxx`) ;
2. pousse une branche `deploy/sha-xxxxxxx` ;
3. ouvre une **Pull Request** vers `develop`.

`develop` est protégée (1 approbation obligatoire) : la CI ne peut pas pousser
directement. **La mise en production passe par une revue** — c'est voulu.
Dès que la PR est fusionnée, ArgoCD voit le nouveau tag dans Git et déploie
les nouvelles images (rolling update, sans coupure : `maxUnavailable: 0`).

```
commit → PR relue → fusion sur develop
   → CI : tests → build → scan Trivy → publication ghcr.io (sha-xxxxxxx)
   → CI : PR « Déploiement des images sha-xxxxxxx »
   → revue + fusion
   → ArgoCD : OutOfSync → Sync → nouveaux pods → Healthy
   → Prometheus / Grafana : nouveaux pods supervisés
```

## Éviter la boucle

La fusion de la PR de déploiement est un push sur `develop` qui ne modifie que
`k8s/kustomization.yaml`. Ce fichier est dans `paths-ignore` du déclencheur
`push` : la CI ne se relance pas (sinon : nouvelle image → nouvelle PR → …).

## Traçabilité et retour arrière

- Chaque version déployée correspond à **un commit précis** (le tag = son SHA).
- Revenir en arrière = annuler (*revert*) la PR de déploiement : ArgoCD
  redéploie l'ancienne image. L'historique est aussi visible dans
  ArgoCD → *History and rollback*.

## Réglage GitHub nécessaire (une fois)

Settings → Actions → General → Workflow permissions :
cocher **« Allow GitHub Actions to create and approve pull requests »**.
