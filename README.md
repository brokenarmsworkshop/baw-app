# BAW Studio — application installable (PWA)

Outil seul, public : aucune donnée, aucun secret. Les jetons GitHub et
Drive sont conservés dans `sessionStorage` et effacés à la fermeture de
l’onglet. Les anciens jetons `localStorage` sont purgés au démarrage.
Source versionnée dans baw-com/50_TOOL/baw-app (dépôt privé).

## Architecture

- `index.html` : structure et libellés de l’application.
- `styles.css` : présentation, focus visible et états accessibles.
- `app.js` : interactions, nommage, Drive, stock Git et référentiel.
- `referentiel.json` : axes et liens de pastilles, validés avant usage ;
  le référentiel intégré sert de fallback si le fichier est invalide.
- `sw.js` : précache des assets, réseau d’abord pour le référentiel et
  annonce de mise à jour sans rechargement forcé.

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
Le workflow teste les PR, vérifie `app.js`/`sw.js`, régénère les icônes
et copie tous les assets publics dans `dist/`.

## Fiabilisation Drive

Les listings INBOX sont paginés. Les nouveaux uploads enregistrent une
empreinte SHA-256 dans `appProperties` ; les anciens fichiers sont vérifiés
par contenu. Les versions de fiches utilisent la date, l’heure à la seconde
et un compteur anti-collision. Un verrou empêche les doubles envois.

Les envois non vides utilisent le protocole resumable par chunks de 8 Mio :
`Content-Range`, reprise sur le `Range` confirmé par Drive, timeout de 30 s,
quatre reprises avec backoff et progression visible. Un statut sans `Range`
ramène la reprise à zéro. Les fichiers vides utilisent un multipart dédié.
Aucun envoi n’est déclaré réussi si le listing INBOX ou une partie du lot
échoue.

## Lot, nommage et galerie

Les sélections successives s’ajoutent au lot avec dédoublonnage ; les médias
peuvent être réordonnés ou retirés. Une modification du lot après génération
impose de régénérer la fiche pour éviter un envoi incohérent. Les noms
conservent l’extension réelle (MIME puis nom d’origine), incluent tous les
jeux choisis et l’heure à la seconde.

La galerie INBOX réutilise le listing lors du toggle liste/galerie, partage
les vignettes en cours, limite leur chargement à trois tâches concurrentes
et les cache par identifiant Drive. Les grosses vidéos ne sont pas téléchargées
intégralement pour une vignette. Les URL objet des aperçus, vignettes et
rapports sont révoquées au renouvellement et au `pagehide` ; celles des
vignettes le sont aussi à la déconnexion, y compris si leur téléchargement
arrive tardivement.

## Accessibilité

Labels associés, boutons natifs pour les sélecteurs et pastilles,
`aria-pressed`, `aria-current`, groupes nommés, statuts `aria-live`, textes
alternatifs et focus visible. Les noms de fichiers Drive sont rendus comme
du texte, jamais comme du HTML.

## Tests

Avec Node.js 18 ou supérieur :

```bash
npm test
node --unhandled-rejections=strict --test tests/*.test.js
node --check app.js
node --check sw.js
```

Les tests utilisent des mocks et n’effectuent aucun appel Drive/GitHub réel.
Ils couvrent les régressions P0/P1, les chunks et reprises, le lot, la galerie,
le référentiel, l’accessibilité statique et le service worker. Ils ne remplacent
pas une validation sur appareil ni un test navigateur de bout en bout.
