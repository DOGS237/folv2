# Android / Google Play — Fountain of Life

L'application Play est le build web **FOLV2** embarqué dans un conteneur
Capacitor (`com.fountainoflife.app`). Le projet Android vit dans
`C:\Users\UsEr\Documents\Harness\fountain-of-life-android` (dossier de travail,
avec le keystore et `android/keystore.properties` — **jamais versionnés**).

## Historique des versions Play

| versionName | versionCode | Contenu |
|---|---|---|
| 1.0.6 | 7 | Ancienne application (dernier build avant reconstruction FOLV2) |
| 1.0.7 | 8 | **FOLV2** : menus d'origine, famille/enfants 12+ (inscription enfant uniquement depuis le compte d'un parent), chat privé + groupe, réponse citée, badges de non-lus, inscription allégée (une seule question au départ, Bio direct si la réponse n'est pas Jésus-Christ, sinon poursuite vers Zoé/Bio), nouveaux questionnaires Bio/Zoé (200 questions, 4 réponses, score 0–15 par tour), Social (Événements / Actualités), connexion Google native — *version remplacée par 1.0.8 / 9* |
| **1.0.8** | **9** | Même contenu que 1.0.7 (FOLV2 + nouveaux questionnaires Bio/Zoé), plus les **accusés de lecture « Lu »** (privé et groupe), build web `index-BtdDwcI3.js`, avec **versionCode 9** (le 8 étant déjà pris dans Play Console) |

## Produire une nouvelle version

Prérequis (déjà installés sur la machine) : JDK 21 (`C:\Users\UsEr\.jdks\jbr-21.0.11`),
Android SDK (`C:\Users\UsER\AppData\Local\Android\Sdk`), Gradle wrapper 8.14.3
(cache `~/.gradle`).

```powershell
# 1. Build web FOLV2 (à la racine de FOLV2)
npx tsc --noEmit
$env:TEMP = "$PWD\.tmp-build"; $env:TMP = $env:TEMP; New-Item -ItemType Directory -Force .tmp-build | Out-Null
npx vite build

# 2. Injecter le build dans le projet Android
cd "C:\Users\UsEr\Documents\Harness\fountain-of-life-android"
Remove-Item "dist\*" -Recurse -Force
Copy-Item "C:\Users\UsEr\Documents\Harness\Gombo\Apps\FOLV2\dist\*" "dist\" -Recurse -Force
npx cap copy android

# 3. Incrémenter android/app/build.gradle : versionCode +1, versionName +0.0.1

# 4. Build signé (AAB pour Play + APK pour test)
cd android
$env:JAVA_HOME = "C:\Users\UsEr\.jdks\jbr-21.0.11"
$env:ANDROID_HOME = "C:\Users\UsER\AppData\Local\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
.\gradlew.bat bundleRelease assembleRelease --no-daemon
```

Sorties :

- `android/app/build/outputs/bundle/release/app-release.aab`
- `android/app/build/outputs/apk/release/app-release.apk`

## Signature

- Keystore : `fountain-of-life-android/keystore/folapp.jks` (PKCS12, alias `folapp`).
- Certificat : `C=CM, ST=Centre, L=Yaounde, O=Fountain of life, OU=IT, CN=Djeya Doramain`
  - SHA-1 `63:96:C7:EB:93:5D:E9:3F:4D:F6:23:3C:4A:E3:1F:25:C1:4A:E2:9B`
  - SHA-256 `A8:E8:2C:EE:35:E1:53:FD:CA:A5:AA:4C:2F:D5:CC:97:AD:B6:00:57:FC:02:B4:DD:DD:C6:2C:18:81:65:60:E2`
  - C'est le certificat de l'application **déjà publiée** (v7) → Play accepte la mise à jour.
- Les mots de passe sont dans `android/keystore.properties` (fichier local ignoré
  par Git ; également conservés dans le coffre de mots de passe d'Android Studio).
  Ne jamais les mettre dans le dépôt.
- `android/app/build.gradle` lit `keystore.properties` si présent
  (`storeFile=../../keystore/folapp.jks`, `storePassword`, `keyAlias`, `keyPassword`)
  et signe la release automatiquement ; sans ce fichier, le build produit un
  bundle non signé (utile pour un test de compilation).

## Vérifier un build avant livraison

Avec `keytool` (JDK 17/21), `apksigner` et `aapt2` (build-tools 35.0.0) :

```powershell
# AAB : certificat = celui de la version publiée
& "C:\Users\UsEr\.jdks\jbr-17.0.14\bin\keytool.exe" -printcert -jarfile app-release.aab
# APK : signature v2 + certificat
& "C:\Users\UsER\AppData\Local\Android\Sdk\build-tools\35.0.0\apksigner.bat" verify --verbose --print-certs app-release.apk
# APK : versionCode / versionName / label
& "C:\Users\UsER\AppData\Local\Android\Sdk\build-tools\35.0.0\aapt2.exe" dump badging app-release.apk
# Contenu web embarqué (index.html -> assets/index-XXXX.js)
#   ouvrir l'AAB (zip) et lire base/assets/public/index.html
```

## Google Sign-In

- `android/app/google-services.json` (projet `fountain-of-life-c399b`, package
  `com.fountainoflife.app`) contient les clients OAuth Android dont l'empreinte
  SHA-1 du certificat de signature (`6396c7eb…`).
- Le plugin natif `@capacitor-firebase/authentication` est inclus
  (`capacitor.settings.gradle`, `capacitor.build.gradle`).
- Côté web, `src/lib/googleAuth.ts` bascule sur le plugin natif quand
  `Capacitor.isNativePlatform()` est vrai (popups impossibles en WebView).

## Notes

- `WebView` : le build web est embarqué (pas de `server.url`) ; les appels
  Firebase partent en réseau, comme le site.
- Le dossier `fountain-of-life-android/src` contient l'**ancienne** application
  (référence) ; le code actif est celui de FOLV2, injecté via `dist/` → `cap copy`.
- Le dossier `fountain-of-life-android` est un dépôt Git séparé, sans remote.
