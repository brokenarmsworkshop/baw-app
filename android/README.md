# BAW Studio — POC Android natif

**Issue : #63 — Statut : BROUILLON.** Code et documentation préparés avec assistance IA, à relire par le propriétaire.

## Objectif du jalon

Fournir une première APK Android native **locale et en lecture seule** pour :

- inventorier les images et vidéos via MediaStore ;
- afficher les nombres et volumes d’octets réellement disponibles ;
- distinguer « indisponible », « accès partiel » et « taille inconnue » plutôt que présenter un faux zéro ;
- mesurer l’espace total et disponible avec `StatFs`, en dédupliquant les volumes par identité périphérique ;
- calculer un SHA-256 **en flux** uniquement sur les médias explicitement sélectionnés.

Ce jalon ne contient **aucune suppression, aucune corbeille, aucune connexion Drive et aucune permission réseau**. Il ne promet aucune estimation de gain : seules des mesures réelles sont affichées.

## Hypothèses techniques

- Kotlin et Android Gradle Plugin ;
- `minSdk 29` (Android 10), `targetSdk`/`compileSdk 35` ;
- JDK 17 et Gradle 8.9, installé localement ou épinglé par la CI ;
- APK **debug signée**, réservée au POC, pas une APK release de production.

## Structure

- `app/src/main/java/.../media/` : inventaire MediaStore, permissions par type de média et états de mesure ;
- `app/src/main/java/.../storage/` : mesures `StatFs` et déduplication des volumes ;
- `app/src/main/java/.../util/` : formatage des octets et SHA-256 en flux avec annulation cooperative ;
- `app/src/main/java/.../PocViewModel.kt` : jobs et état conservés lors des rotations ;
- `app/src/main/java/.../MainActivity.kt` : Photo Picker, permissions et rendu de l’interface ;
- `app/src/test/` : tests unitaires des calculs et des états de mesure ;
- `.github/workflows/android-poc.yml` : tests, lint, build et artefact APK debug.

## Build local

Prérequis : JDK 17, Gradle 8.9 et Android SDK avec la plateforme 35 installée. Configurer `ANDROID_HOME` ou `local.properties` (non versionné), puis :

```bash
cd android
gradle --no-daemon testDebugUnitTest lintDebug assembleDebug
```

APK produite :

```text
app/build/outputs/apk/debug/app-debug.apk
```

Installation sur un appareil de test :

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Le workflow GitHub Actions exécute les mêmes tâches et publie l’APK debug comme artefact téléchargeable.

## Confidentialité et permissions

- `READ_EXTERNAL_STORAGE` jusqu’à Android 12L ;
- `READ_MEDIA_IMAGES` et `READ_MEDIA_VIDEO` à partir d’Android 13 ;
- `READ_MEDIA_VISUAL_USER_SELECTED` pour l’accès partiel à partir d’Android 14 ;
- images et vidéos sont interrogées selon leurs autorisations respectives ;
- aucune permission `INTERNET` ;
- sauvegarde Android applicative, extraction cloud et transferts d’appareil désactivés ;
- hash limité à 20 médias sélectionnés par l’utilisateur à la fois ;
- aucun hash automatique de toute la galerie ;
- erreur isolée par média : un fichier illisible n’efface pas les résultats précédents ;
- aucun export de noms, chemins, URI ou contenus de médias dans ce jalon.

## Limites et validations restant à faire

- Pas de connexion OAuth ni comparaison Drive dans ce jalon.
- Pas de suppression, corbeille, service en arrière-plan ou keystore release.
- Les tests `StatFs`, MediaStore, permissions partielles et Photo Picker doivent être validés sur appareils Android réel, idéalement API 29, 32, 33 et 35.
- Les tests unitaires, le lint et le build ne remplacent pas un test d’installation sur les téléphones concernés.
- Les résultats d’exécution réels sont consignés dans la PR ; ne pas déclarer un test appareil comme effectué sans preuve.

## Résultats locaux validés

- `gradle --no-daemon testDebugUnitTest lintDebug assembleDebug` : **BUILD SUCCESSFUL in 11s**.
- **9 tests unitaires, 0 échec, 0 erreur, 0 ignoré**.
- `python3 tools/check_poc_scope.py` : 2 manifests vérifiés, aucune permission réseau/écriture/suppression ni API de suppression/corbeille.
- Signature APK vérifiée avec le schéma v2.
- APK : `app/build/outputs/apk/debug/app-debug.apk`.
- SHA-256 : `6c511516da8e8731ebb3ac6b41c4fb4a57b03df97697a6fd3809c10724ae3a4e`.
- Aucun appareil ADB connecté : les tests sur appareil restent à effectuer.
