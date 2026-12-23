# BAW Studio — application installable (PWA)

Outil seul, public : aucune donnée, aucun secret. Les jetons GitHub et
Drive sont conservés dans `sessionStorage` et effacés à la fermeture de
l’onglet. Les anciens jetons `localStorage` sont purgés au démarrage.
Source versionnée dans baw-com/50_TOOL/baw-app (dépôt privé).

## Installer sur Android
Ouvrir https://brokenarmsworkshop.github.io/baw-app/ dans Chrome →
bandeau « Installer l'application » (ou menu Chrome → Installer).
L'icône BAW apparaît sur l'écran d'accueil.

## Installer sur PC
Ouvrir la même URL dans Chrome/Edge → icône d'installation dans la
barre d'adresse.

## Déploiement
Automatique à chaque push sur main (workflow Pages). Pages doit
être activé une fois : Réglages → Pages → Source : GitHub Actions.

## Fiabilisation Drive

Les listings INBOX sont paginés. Les nouveaux uploads enregistrent une
empreinte SHA-256 dans `appProperties` ; les anciens fichiers sont vérifiés
par contenu. Les versions de fiches utilisent la date, l’heure à la seconde
et un compteur anti-collision. Un verrou empêche les doubles envois.

## Tests

Avec Node.js 18 ou supérieur : `npm test`. Les tests de régression
n’utilisent aucune dépendance externe.
