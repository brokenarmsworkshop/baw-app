# BAW Studio — PWA installable

Paquet d'application installable (PWA) : après déploiement sur une URL
HTTPS, l'application s'installe avec son icône sur Android (écran
d'accueil) et sur PC (menu Démarrer / bureau), sans magasin d'applis.

## Fichiers
- `index.html` : structure de l'application (capture, fiche PUB, stock en
  direct lecture seule optionnelle, miroir Drive intégré).
- `styles.css` : styles et focus visible.
- `app.js` : logique de l'application, uploads resumables et référentiel.
- `referentiel.json` : axes et liens de pastilles validés au chargement.
- `manifest.webmanifest` : identité de l'appli (nom BAW Studio, couleurs,
  icône).
- `sw.js` : service worker (cache local BAW, fonctionne hors ligne ; API et uploads jamais mis en cache ; mise à jour sur action utilisateur).
- `icon.svg` : icône vectorielle ; les PNG 192/512/maskable sont versionnés.
- `scripts/generate_icons.py` : régénère les PNG sans dépendance (`npm run icons`).

## Déploiement (au choix, par le propriétaire)
1. **GitHub Pages** : créer un dépôt public `baw-app` (2 clics, contenu
   public : uniquement l'outil, aucune donnée privée, aucun secret),
   y copier ces fichiers, activer Pages. URL obtenue.
2. **Hébergement du site BAW** : téléverser le dossier vers
   brokenarmsworkshop.com/app/ via le gestionnaire de fichiers de
   l'hébergeur.

## Installation
- Android (Chrome) : ouvrir l'URL → bandeau ou menu → « Installer
  l'application ». L'icône BAW apparaît sur l'écran d'accueil.
- PC (Chrome/Edge/Firefox) : ouvrir l'URL → icône d'installation dans la
  barre d'adresse. L'appli s'ouvre dans sa fenêtre, depuis le menu
  Démarrer.

## Sécurité
L'URL publique n'expose QUE l'outil (aucune donnée, aucun secret ;
les jetons GitHub et Drive sont conservés dans `sessionStorage`, jamais
dans le dépôt, et effacés à la fermeture de l'onglet). Des boutons
permettent de les effacer manuellement. L'écriture Git reste réservée
à la session.