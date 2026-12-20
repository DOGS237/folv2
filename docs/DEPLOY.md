# FOLV2 — livraison et déploiement

Application reconstruite sur le **même projet Firebase** (`fountain-of-life-c399b`)
et la **même base** : mêmes collections, mêmes champs, mêmes règles. Aucune
migration, aucun compte à recréer.

## 1. Construire et archiver

```powershell
cd C:\Users\UsEr\Documents\Harness\Gombo\Apps\FOLV2
npm run build
```

Le build est écrit dans `dist/` et contient : `index.html`, `.htaccess`,
`folZOEBG.mp4` et `assets/` (JS/CSS avec empreinte de contenu).

L'archive de déploiement est `C:\Users\UsEr\Documents\Harness\FOLV2-hostinger.zip`,
générée en chemins Unix (indispensable : une archive Windows produit
`assets\x.js`, que Linux n'extrait pas dans le bon dossier).

## 2. Déployer sur Hostinger

1. Dans `public_html/` du sous-domaine : **supprimer l'ancien contenu**.
2. Téléverser l'archive, l'**extraire une seule fois**, supprimer l'archive.
3. Vérifier à la racine : `index.html`, `.htaccess`, `folZOEBG.mp4`, `assets/`.

Contrôle immédiat — ouvrir l'URL du script principal affichée par le build :

```
https://univers.fountainoflifefol.com/assets/index-<empreinte>.js
```

- du **JavaScript** s'affiche → bonne version en ligne ;
- **404** → le déploiement n'a pas pris (c'est le piège classique).

Pourquoi cette URL fonctionne : `.htaccess` **exclut `/assets/`** de la
réécriture SPA, donc un fichier manquant renvoie un vrai 404 au lieu d'un
`index.html` déguisé en 200.

## 3. Publier les règles Firestore

Les règles de FOLV2 sont **identiques** à celles de l'application existante
(une seule source de vérité : `firestore.rules`, 381 lignes).

```powershell
npx firebase-tools login           # une seule fois
npx firebase-tools deploy --only firestore:rules
```

Ou par la console : Firebase → Firestore Database → Règles → coller le fichier
→ **Publier**. Un échec de compilation laisse les anciennes règles en place et
affiche un numéro de ligne.

## 4. Vérifier l'alignement code ↔ règles

Chaque écriture du code est autorisée par une règle publiée :

| Écriture FOLV2 | Chemin | Règle qui l'autorise |
|---|---|---|
| Profil à l'inscription | `users/{uid}` | lecture/écriture si `me() == uid` |
| Fiche publique | `directory/{uid}` | `me() == uid` et `isMinor != true` |
| Présence | `presence/{uid}` | écriture si `me() == uid` |
| Compte enfant + fiche | `users/{enfant}` (client **secondaire**) | `me() == enfant` |
| Lien familial | `families/{parent}/children/{enfant}` | création par l'enfant (`me() == childUid`) |
| Code de rattachement | `familyLinks/{code}` | créé par un parent détenant déjà l'enfant |
| Rattachement 2ᵉ parent | `families/{moi}/children/{enfant}` | `me() == parentUid` + `linkToken` valide désignant cet enfant |
| Salon familial | `familyChats/{ownerUid}` | création par le propriétaire ; mise à jour par lui |
| Adhésion invitée | `familyChats/{salon}` | adulte, non encore membre, +1 membre, `joinToken` valide |
| Invitation | `sponsors/{code}` | créée par le propriétaire du salon visé |
| Messages du salon | `familyChats/{salon}/messages` | membre du salon, `senderId == me()` |
| Conversation privée | `chats/{uidA__uidB}` | `me()` participant, 2 participants, non bloqué, `minorAllowed` |
| Message privé | `chats/{id}/messages` | membre, `senderId == me()`, non bloqué, `minorAllowed` |
| Aperçu / non-lus | `chats/{id}` | mise à jour par un membre, nombre de participants inchangé |
| Blocage | `blocks/{bloqueur_bloqué}` | créé/supprimé par le bloqueur |
| Signalement | `reports/{id}` | `reporterUid == me()` |
| Modération | `reports/{id}` | lecture/mise à jour réservées à `admins/{uid}` |

Point de vigilance : **`iAmMinor()`** exige `role == "child"` **et** `family_of`.
Un compte enfant créé par FOLV2 porte les deux ; un adulte ne les a jamais.
C'est ce qui évite qu'un adulte soit traité comme un enfant — le défaut
historique qui bloquait les échanges privés.

## 5. Domaines autorisés

Firebase → Authentication → Settings → Authorized domains : le domaine de
production doit y figurer (par exemple `univers.fountainoflifefol.com`), sinon
Google Sign-In refuse avec `auth/unauthorized-domain`.

## 6. Application Android (si build natif)

L'application native n'est pas incluse dans cette livraison web. Si elle est
souhaitée :

1. `npx cap add android` puis `npx cap sync android` ;
2. `google-services.json` **régénéré** depuis le projet (après ajout des
   empreintes SHA-1 du Play Store) ;
3. liens d'invitation ouvrant directement l'application : nécessite la
   configuration « App Links » + fichier `assetlinks.json` sur le domaine, et
   donc une nouvelle compilation.

Le web fonctionne sans ces étapes ; le lien d'invitation s'ouvre alors dans le
navigateur, ce qui suffit à rejoindre la famille (même compte).

## 3 bis. Publier les règles sans CLI

```powershell
npm install --no-save firebase-admin
node scripts/rules-deploy.js <chemin-cle-service.json> firestore.rules
node scripts/rules-inspect.js <chemin-cle-service.json> firestore.rules
node scripts/rules-e2e.js <chemin-cle-service.json>   # attendre ~50 s après publication
```

`rules-e2e.js` crée 4 comptes jetables, vérifie 52 comportements (autorisé /
refusé), puis supprime tout. Voir `scripts/README.md`.
