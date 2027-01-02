# FOLV2 — plan de reconstruction et vérification

Objectif : reconstruire l'application sur une base saine, **sur le MÊME projet
Firebase** (`fountain-of-life-c399b`) et la **MÊME base de données** : mêmes
collections, mêmes noms de champs, mêmes comptes. Aucune migration de données.

## Ce qui change par rapport à la version précédente

Trois défauts d'architecture expliquaient la majorité des bugs corrigés à
répétition. Ils sont **structurellement absents** de FOLV2 :

| Ancien défaut | Conséquence | Choix FOLV2 |
|---|---|---|
| Synchronisation automatique stockage local → Firestore | Un compte héritait du statut et du nom du compte précédent de l'appareil (adultes devenus « enfants », noms d'enfants affichés) | **Aucun état d'identité en stockage local.** Le document `users/{uid}` est la seule source de vérité (`src/lib/session.tsx`) |
| Navigation par destinations codées en dur | Le retour ramenait dans un écran sans rapport (enfant renvoyé dans le menu Groupe) | **Pile de navigation** : retour = écran réellement précédent (`src/lib/router.tsx`) |
| Champs optionnels lus comme s'ils étaient garantis | Refus Firestore `permission-denied` incompréhensibles (règles lisant `role`/`family_of` absents) | Types explicites `?` + règles utilisant `.get(clé, défaut)` ; un adulte n'est jamais traité comme un enfant (`src/lib/types.ts`) |

## Phases

Chaque phase se termine par : `npx tsc --noEmit` + `npx vite build`, puis une
liste de vérification à exécuter dans l'application.

### Phase 0 — Fondation ✅ FAITE

- [x] Projet Vite + React 19 + TS strict + Tailwind 4
- [x] Firebase sur le même projet (`firebase-applet-config.json` partagé)
- [x] Session : Auth + abonnement temps réel au profil `users/{uid}`
- [x] Routeur à pile (navigate / replace / back / reset)
- [x] i18n fr + en (mêmes fichiers de traduction)
- [x] Écran de contrôle affichant projet, UID, type de compte, parcours
- [x] `tsc` et `vite build` passent

**Vérification runtime (à faire par un testeur)** : ouvrir FOLV2 après
connexion → l'écran de contrôle doit afficher le même projet, le même UID et le
même profil que l'application actuelle (nom, type de compte, parcours).

### Phase 1 — Connexion et inscription ✅ FAITE

- [x] Splash (logo, transition, aiguillage selon la session)
- [x] Sélection d'entrée (`authSelect`) : se connecter / créer un compte
- [x] Connexion e-mail + mot de passe, erreurs traduites
- [x] Connexion Google (popup web, plugin natif Android)
- [x] Choix « pour moi / pour mon enfant » avant l'inscription
- [x] Inscription adulte (nom, e-mail, téléphone, mot de passe, conditions)
- [x] Fiche profil écrite explicitement (`src/lib/auth.ts`), sans `role`
- [x] Questionnaire de parcours Bio / Zoé (barème simple et documenté)
- [x] Accueil provisoire (parcours, bascule Bio ↔ Zoé, contrôle de session)
- [x] Menu enfant provisoire
- [x] Déconnexion + garde de session (écrans protégés)
- [x] `tsc` et `vite build` passent

Note : le formulaire de création d'un compte enfant appartient à la phase 3.
En attendant, « pour mon enfant » retient l'intention et renvoie vers la
connexion si nécessaire.

**Vérification runtime (à faire par un testeur)** :
1. Se connecter avec un compte existant → accueil, avec le bon parcours.
2. Se déconnecter → revenir à la sélection d'entrée.
3. Recharger la page → session conservée (splash puis accueil).
4. Créer un compte adulte → questionnaire → accueil ; la fiche `users/{uid}`
   doit contenir `first_name`, `last_name`, `user_name`, `email`, `isMinor:false`
   et **aucun** champ `role`.
5. Un compte enfant existant → son menu enfant, pas l'accueil adulte.
6. « Contrôle de session » sur l'accueil → projet, UID, mode et type de compte
   conformes à la base.

### Phase 2 — Accueil et menus ✅ FAITE

- [x] Menu radial Bio, menu radial Zoé, menu enfant (même composant, entrées
      selon le parcours : `src/components/RadialMenu.tsx`)
- [x] Listes d'activités de chaque parcours (`src/screens/PathwayMenu.tsx`) :
      αlpha = 10 dimensions Bio, Ωmega = 10 dimensions Zoé, enfant = 8 activités
- [x] Bascule de parcours Bio ↔ Zoé (entrée du menu + enregistrement du profil)
- [x] Vidéo de fond et logo
- [x] Entrées non encore construites : message explicite « contenu disponible en
      phase 5 » au lieu d'un écran vide
- [x] `tsc` et `vite build` passent
- [ ] Bandeau de messages non lus : l'emplacement est prévu (`unreadMessages`),
      il sera branché avec la messagerie (phase 4)

Note : les contenus détaillés des dimensions (leçons, quiz, progression) sont
portés en phase 5. La structure de navigation, elle, est complète.

**Vérification runtime (à faire par un testeur)** :
1. Compte Bio → menu radial, entrée **αlpha** → liste des 10 dimensions.
2. Retour depuis la liste → on revient au menu (et non ailleurs).
3. Entrée **Ωmega** → le parcours bascule ; après rechargement le menu est bien
   celui de Zoé et le profil contient `user_mode: "zoe"`.
4. Compte enfant → menu radial enfant (DÉBUT, SOINS, PROVISIONS…) ; **DÉBUT**
   ouvre ses activités.
5. Une dimension sélectionnée affiche « contenu disponible en phase 5 ».
6. Vidéo de fond, sélecteur de langue et déconnexion accessibles.

### Phase 3 — Espace Famille ✅ FAITE

- [x] Inscrire un enfant (instance Firebase **secondaire** : la session du parent
      n'est jamais remplacée — `src/lib/family.ts`)
- [x] Désigner un second parent à la création (recherche dans l'annuaire)
- [x] Choisir un enfant existant + générer un code de rattachement
      (`src/lib/familyLinks.ts`)
- [x] Saisir un code de rattachement (second parent)
- [x] Chat familial : salon, envoi, réception temps réel, séparateurs de date,
      liste des membres (`src/lib/familyChat.ts`, `FamilyChatPage.tsx`)
- [x] Inviter un adulte : **lien cliquable** (sans code à saisir) + code de
      secours, révocation (`src/lib/sponsors.ts`)
- [x] Adhérer par lien (`?join=`) ou par code, avec bandeau de confirmation
- [x] Le salon n'est préparé que par un parent ayant inscrit des enfants
- [x] `tsc` et `vite build` passent
- [ ] Conversation privée depuis la liste des membres : l'entrée existe, elle
      sera branchée avec la messagerie (phase 4)

**Vérification runtime (à faire par un testeur)** :
1. Menu → **Familles** → *Inscrire un enfant* → le compte est créé **et le
   parent reste connecté** (point critique).
2. L'enfant se connecte → menu enfant ; sa fiche porte `isMinor: true`,
   `role: "child"`, `family_of`.
3. Parent → *Inscrire un enfant* avec un **second parent** → l'enfant apparaît
   chez les deux.
4. *Rattacher un parent* → code généré → saisi depuis l'autre compte → enfant
   rattaché ; un code invalide affiche « Code inconnu ou expiré ».
5. **Chat familial** : le parent ouvre le salon, écrit, l'enfant répond (temps
   réel). Les messages affichent le bon nom et un séparateur de date.
6. **Invitation** : parent → membres → *Créer un lien d'invitation* → copier le
   lien → l'ouvrir sur un autre appareil/compte adulte → adhésion automatique et
   bandeau « Vous avez rejoint la famille de … ».
7. Adhésion par **code** (sans lien) : fonctionne aussi.

### Phase 4 — Messagerie privée ✅ FAITE

- [x] Liste des conversations (aperçu, heure, badge de non-lus), triée par
      activité (`src/lib/chat.ts`)
- [x] Conversation : envoi, réception temps réel, séparateurs de date
- [x] Répondre avec citation
- [x] Bloquer / débloquer (bannière d'état) et signaler
- [x] Recherche dans l'annuaire — **réservée aux adultes** ; un compte enfant
      voit un rappel « discute avec ta famille »
- [x] Présence en ligne (`src/lib/presence.ts`)
- [x] Ouverture d'une conversation privée depuis la liste des membres du chat
      familial
- [x] Badge de messages non lus sur l'accueil
- [x] `tsc` et `vite build` passent
- [ ] Pièces jointes : volontairement désactivées (pas de forfait Blaze)

**Vérification runtime (à faire par un testeur)** :
1. Adulte → chat familial → **toucher un membre** → la conversation privée s'ouvre.
2. Écrire → l'autre répond → réception immédiate, badge de non-lus sur l'accueil.
3. Répondre à un message : la citation s'affiche au-dessus.
4. Bloquer : l'envoi est bloqué avec un message clair ; débloquer rétablit.
5. Signaler : un document apparaît dans `reports`.
6. Deux comptes adultes quelconques (dont un invité du salon) communiquent dans
   les deux sens — c'est le défaut historique que cette version doit corriger.
7. Compte enfant : pas de recherche libre ; discussion via la famille seulement.

### Phase 5 — Écrans secondaires ✅ FAITE (sauf contenus)

- [x] Espace Groupes : Familles / Communauté / Entreprise (`GroupPage.tsx`)
- [x] Page sociale : messagerie + communautés par pays (`SocialPage.tsx`)
- [x] Fiche pays avec ses sections (`CountryDetailPage.tsx`)
- [x] Modération administrateur : liste, filtres, traiter/rejeter
      (`AdminReportsPage.tsx`, `src/lib/reports.ts`) — accès via l'icône de
      l'en-tête de la messagerie, réservé à `admins/{uid}`
- [x] Signalement aux champs compatibles (`reportedUid`, `reportedName`,
      `status: "pending"`) : les signalements existants restent traitables
- [x] `tsc` et `vite build` passent
- [x] **Contenus des dimensions Alpha/Oméga** : **60 tours portés**
      (32 Alpha + 28 Oméga), extraits automatiquement de l'application
      existante (`src/lib/pathwayRoundValues.ts`) et appariés aux libellés déjà
      traduits. Questionnaire (1 à 3 réponses), scoring par valeurs d'origine,
      progression **sur le profil** avec les noms de champs historiques
      (`alpha_parole_round_1_score`…), déverrouillage tour par tour
      (`src/lib/pathwayContent.ts`, `DimensionDetailPage.tsx`)
- [x] **Activités enfant** : 8 dimensions d'observation, 4 tours chacune,
      question et observations issues des traductions, progression sur le
      profil (`minor_completed_rounds`, nom de champ historique) —
      `src/lib/minorContent.ts`, `MinorActivitiesPage.tsx`
- [x] Entrées de menu alignées sur le contenu réel : les entrées qui portent un
      contenu l'ouvrent (Provision → dimension Parole, Entraînement → liste de
      parcours, activités enfant → liste d'activités), les autres annoncent
      honnêtement l'absence de contenu d'origine (Ciné FOL)
- [ ] Contenus par pays : l'application d'origine n'en fournit pas ; les
      sections restent annoncées « Bientôt »

Note : les dimensions sans contenu dans l'application d'origine (Travail et
Finances côté Alpha ; Famille, Finance et Travail côté Oméga) affichent une
notice explicite au lieu d'un écran vide.

**Vérification runtime (à faire par un testeur)** :
1. Menu → **Groupe** → Familles / Communauté ; « Entreprise » annonce « Bientôt ».
2. Communauté → **Messagerie privée** ; puis une communauté pays → fiche pays.
3. Se signaler mutuellement depuis une conversation, puis ouvrir la modération
   avec un compte administrateur (`admins/{uid}` créé en console) → le
   signalement apparaît en attente, et « Marquer traité » le retire de la liste.
4. Avec un compte non administrateur : la modération affiche le message
   « Espace réservé aux administrateurs ».

### Phase 6 — Livraison ✅ FAITE

- [x] `firestore.rules` identiques à l'application existante (381 lignes),
      copiées dans le projet FOLV2 (une seule source de vérité)
- [x] `firebase.json` + `.firebaserc` ciblant `fountain-of-life-c399b`
- [x] `public/.htaccess` : réécriture SPA avec **exclusion de `/assets/`**
      (un fichier manquant renvoie un vrai 404, plus une page blanche)
- [x] Audit **code ↔ règles** : chaque écriture documentée et autorisée
      (tableau dans `docs/DEPLOY.md`)
- [x] Publication de la fiche annuaire ajoutée (`publishMyDirectoryProfile`) :
      sans elle, les personnes n'étaient pas trouvables et les noms des invités
      ne se résolvaient pas
- [x] Archive vérifiée : **1,84 Mo**, 13 entrées, chemins Unix, aucun asset
      référencé manquant, racine = `index.html` + `.htaccess` + vidéo
- [x] `docs/DEPLOY.md` : procédure de déploiement, publication des règles,
      domaines autorisés, notes Android
- [x] `tsc` et `vite build` passent

**Vérification runtime (à faire par un testeur)** :
1. Déployer l'archive, ouvrir l'URL : l'application démarre, la vidéo de fond
   s'affiche (preuve que `.htaccess` n'intercepte pas les fichiers).
2. Ouvrir l'URL du script principal → du JavaScript doit s'afficher.
3. Se connecter : la session fonctionne sur le domaine de production
   (domaine autorisé dans Firebase Authentication).
4. Rechercher un adulte dans la messagerie : il doit apparaître (fiche
   annuaire publiée).

## Ce que je peux vérifier, et ce que je ne peux pas

| Vérification | Statut |
|---|---|
| Compilation TypeScript stricte | ✅ automatique |
| Build de production | ✅ automatique |
| Cohérence types ↔ collections ↔ règles | ✅ par relecture |
| Comportement réel (Firebase, navigateur, Android) | ❌ **nécessite un testeur** — je n'ai ni navigateur ni accès au projet |

Chaque phase fournit donc une **liste de vérification runtime** : c'est elle qui
fait foi, pas « ça compile ».

## Bilan de livraison

| Phase | État |
|---|---|
| 0 — Fondation | ✅ |
| 1 — Connexion / inscription | ✅ |
| 2 — Accueil et menus | ✅ |
| 3 — Espace Famille | ✅ |
| 4 — Messagerie privée | ✅ |
| 5 — Écrans secondaires | ✅ |
| 6 — Livraison | ✅ |
| Contenus Alpha/Oméga (60 tours) | ✅ |
| Activités enfant (8 × 4 tours) | ✅ |
| Contenus par pays | ❌ absents de l'application d'origine |

**Vérifié par mes soins** : compilation TypeScript stricte, build de production,
cohérence types ↔ collections ↔ règles, procédure de déploiement, archive
(chemins Unix, assets présents), alignement de chaque écriture avec une règle.

**Non vérifiable sans testeur** : comportement réel dans un navigateur et sur
Android (connexion Firebase, écritures réelles, rendu). Chaque phase fournit sa
liste de vérification ci-dessus ; c'est elle qui fait foi.

**Livrable** : `C:\Users\UsEr\Documents\Harness\FOLV2-hostinger.zip` (archive
web) + `docs/DEPLOY.md` (procédure) + `firestore.rules` (règles à publier).

## Compléments — nouveau backlog (demande utilisateur)

| # | Élément | État |
|---|---|---|
| 1 | Expérience visuelle d'entrée : portail animé, widget de gamification, édition du profil, modale d'erreur de domaine | ✅ FAIT |
| 2 | Ciné FOL (galerie vidéo par parcours) | à faire |
| 3 | Écrans Alpha/Oméga en version riche (progression hebdomadaire, verrous, animations) | à faire |
| 4 | Menu enfant complet (choix de tranche d'âge, tours à limites) | à faire |
| 5 | Sections du menu radial (Trésor, Coaching, Miroir, Croissance, Tabernacle, α-Ω, Entraînement) | à faire |

### 1. Expérience visuelle d'entrée ✅

- `MenuEntrancePortal` : deux portes se ferment puis s'ouvrent sur le parcours,
  lumière et libellé thématiques (bio / zoe / enfant). Durée courte (≈ 1,2 s).
  Déclenché à l'entrée dans les menus, pas à chaque écran.
- `GamificationWidget` : niveau, points et progression **dérivés du profil**
  (aucun compteur séparé, donc aucune désynchronisation possible).
- `ProfileEditModal` : nom, téléphone, photo (URL) — écriture explicite des
  seuls champs modifiés.
- `FirebaseDomainErrorModal` : aide au déploiement (domaine à autoriser dans
  Firebase), affichée quand l'erreur détectée est bien celle-là.

### 2. Ciné FOL + menus reproduits à l'identique ✅

- `src/lib/cinema.ts` : catalogue vidéo repris de l'application existante
  (4 vidéos adultes, 3 vidéos enfant) — mêmes titres, catégories, durées et
  identifiants YouTube.
- `CineFolModal` : galerie avec filtres par catégorie, vignettes, lecteur
  intégré et lien direct YouTube en secours (WebView / intégration refusée).
- **Menus reproduits à l'identique** :
  * Bio : 14 entrées d'origine (+ « Chat », ajouté car l'ancien menu n'en
    offrait aucun accès direct) ; actives : αlpha, Social, Groupe, Chat, et
    Ciné FOL dès qu'un tour est terminé ;
  * Zoé : 12 entrées d'origine ; actives : Ωmega, Social, Groupe, Chat, Ciné FOL ;
  * Enfant : 9 entrées d'origine ; actives : Début, Chat, Ciné FOL.
  Les entrées non actives restent **visibles et grisées**, comme à l'origine.
- Menu radial adapté aux menus complets : double anneau et icônes compactes
  au-delà de 10 entrées.

### 3. Écrans Alpha/Oméga en version riche ✅

- **Verrou hebdomadaire** : un tour déjà réalisé cette semaine est verrouillé
  jusqu'au lundi suivant (« Fait cette semaine — de nouveau lundi »), règle de
  l'application d'origine. La date de réalisation est enregistrée dans
  `<alpha|omega>_quiz_completion_dates` sur le profil — **même nom de champ**
  que l'ancienne clé locale, donc déjà synchronisée pour les comptes existants.
- **Verrou de progression** : un tour exige le précédent terminé.
- **Chronomètre de 90 secondes** sur chaque questionnaire ; à zéro il se ferme
  sans enregistrer, pour reprendre plus tard.
- **Tableau de bord** : progression globale animée, pourcentage et barre par
  dimension, widget de gamification.
- **Animations** : apparition décalée des cartes de dimension.

### 4. Menu enfant complet ✅

Découverte en lisant l'ancien `MinorMenu` : son contenu n'existait **que pour la
tranche « De 0 à 1an »** ; les autres tranches renvoyaient une liste vide. FOLV2
applique donc la même grille d'observation à toutes les tranches (superset
assumé, plus utile qu'un écran vide) et le dit.

- **Verrou hebdomadaire par dimension** : une dimension observée cette semaine
  est verrouillée jusqu'au lundi suivant, avec l'état « faite cette semaine ».
  La date est enregistrée dans `minor_quiz_completion_dates` sur le profil
  (même nom de champ que la clé locale d'origine, donc déjà synchronisée).
- **Progression** : 4 tours par dimension, score cumulé, état « bravo » quand
  tout est terminé.
- **Tranche d'âge** : choisie à la création du compte enfant (comme dans
  l'application d'origine, qui ne proposait pas de sélecteur côté enfant) et
  affichée dans l'espace enfant.
- Contenu : question + observations par dimension, issus des traductions
  (`minor.questions.<dimension>`), sélection multiple.

### 5. Sections du menu radial ✅

Constat : dans l'application d'origine, Trésor / Coaching / Miroir / Croissance /
Tabernacle / α-Ω / Entraînement étaient des entrées de menu **sans écran**
(aucune destination dans le code). Elles sont donc construites ici, en
n'utilisant **que les données déjà présentes** (progression du profil) — aucune
collection, aucun champ nouveau.

| Section | Contenu |
|---|---|
| **Trésor** | points, tours terminés, récompenses dérivées (premier pas, score positif, dimension terminée, parcours à 50 %) |
| **Coaching** | repères qui s'adaptent à l'avancement réel (démarrage, reprise hebdomadaire, focus, approfondissement, rythme) |
| **Miroir / Thérapie** | questions de retour sur soi, affichage seul — rien n'est enregistré |
| **Croissance** | progression globale animée + détail par dimension |
| **Tabernacle / Parcours** | liste des dimensions avec le prochain tour réellement disponible |
| **α-Ω** | les deux parcours côte à côte (progression de chacun) + accès direct |
| **Entraînement** | tours disponibles à reprendre, ou message quand tout est fait cette semaine |

**Conséquence** : plus aucune entrée de menu n'est grisée sans destination.

### Correctif — dimensions manquantes du parcours Oméga

L'ancien `OmegaMenu` listait **15 dimensions** ; FOLV2 n'en avait que **10**.
Les cinq manquantes ont été ajoutées avec leurs libellés, descriptions et
icônes d'origine : **Fruits, Dons, Discipulat, Témoignage, Évaluation**.

| Parcours | Ancienne application | FOLV2 |
|---|---|---|
| Bio (αlpha) | 10 dimensions | **10** ✅ |
| Zoé (Ωmega) | 15 dimensions | **15** ✅ |

À noter : dans l'application d'origine, seules **7** de ces 15 dimensions ont un
questionnaire (parole, prière, émotions, environnement, social, cognitif,
corps). Les 8 autres — famille, finance, travail, fruits, dons, discipulat,
témoignage, évaluation — n'ont aucun contenu : leur écran l'annonce clairement,
comme avant.

### Correctif — bascule de parcours perdue à la reproduction des menus

En reproduisant fidèlement les menus, l'effet de bord de l'ancien bouton
« Ωmega » avait été perdu : `handleMenuNavigation` **enregistrait** le parcours
(`user_mode` / `selected_pathway`) en plus d'ouvrir l'écran. Sans cela, entrer
dans Ωmega depuis le menu Bio ouvrait bien Ωmega, mais le retour à l'accueil
réaffichait le menu **Bio** — donc son bouton **αlpha**. C'est ce qui donnait
l'impression que le menu Oméga contenait un bouton αlpha.

Correction : l'entrée dans un espace enregistre de nouveau le parcours
(`bio` pour αlpha, `zoe` pour Ωmega). Le menu enfant n'écrit rien : le type de
compte n'est pas un choix de menu.

### Correctif majeur — menu principal strictement identique à l'original

Reproduction EXACTE du menu principal de l'application existante : mêmes
listes, même ordre, mêmes entrées actives ou grisées, mêmes destinations.
Les ajouts que j'avais faits (activation de toutes les entrées, « Chat » ajouté
au menu Bio, destinations inventées vers les nouvelles sections) sont retirés.

| Parcours | Entrées (ordre de l'original) | Actives |
|---|---|---|
| **Bio** | 14 : αlpha, Parcours, Provision, Entraînement α, Groupe, Social, Coaching, Ωmega, α-Ω, Trésor, Ciné FOL, Entraînement Ω, Thérapie, Croissance | αlpha, Social, Groupe (+ Ciné FOL si un tour est terminé) |
| **Zoé** | 12 : Ωmega, Provision, Entraînement, Groupe, Social, Coaching, Parcours, Trésor, Ciné FOL, Entraînement Ω, Thérapie, Chat | Ωmega, Social, Groupe, Chat (+ Ciné FOL) |
| **Enfant** | 9 : Début, Soins, Provisions, Parcours, Ciné FOL, Trésors, Entraînement, Oméga, Chat | Début, Chat (+ Ciné FOL) |

Destinations identiques au gestionnaire de clic d'origine :
`bio`/`dimension` → αlpha · `zoe`/`coeur` → Ωmega · `debut` → espace enfant ·
`social` → Social · `groupe` → Groupe · `chat` → Messagerie · `cinema` → Ciné FOL.
Les autres entrées n'avaient **aucune destination** et restent grisées/inertes.

⚠️ Les écrans de sections (Trésor, Coaching, Miroir, Croissance, α-Ω,
Entraînement) existent toujours dans le code mais ne sont **plus liés au menu** :
dans l'application d'origine, ces entrées n'avaient aucune destination. À
réintégrer uniquement si l'emplacement est décidé.

### Audit de la messagerie (relecture statique, sans exécution)

Relecture ligne à ligne de `chat.ts`, `familyChat.ts`, `ChatPage`, `FamilyChatPage`
et des règles Firestore correspondantes.

**Conforme (code ↔ règles) :**
- conversation : identifiant déterministe (UID triés + `__`), deux participants,
  lecture et mise à jour réservées aux membres, nombre de participants inchangé ;
- messages : `senderId == me()`, blocage respecté, compte enfant limité à sa famille ;
- envoi : message créé, puis aperçu + compteur de non-lus (autorisé, membres inchangés) ;
- chat familial : salon créé par le propriétaire, membres en `arrayUnion`, adhésion
  par jeton, messages réservés aux membres ;
- requêtes `array-contains` compatibles avec les règles (`participants`, `members`).

**Défaut trouvé et corrigé :**
- `openChat` écrivait `unread: { moi: 0, autre: 0 }` avec `merge` à **chaque**
  ouverture de conversation — y compris depuis la liste : le badge de non-lus de
  l'autre disparaissait alors qu'il n'avait rien lu. Désormais seule ma clé est
  remise à zéro (`unread: { [moi]: 0 }`), le `merge` profond laissant l'autre intacte.

**Toujours non vérifié :** l'exécution réelle (connexion Firebase, écritures,
temps réel) — l'audit ne remplace pas un test.

### Correctif — recherche de personnes : doublons et messages « vers personne »

Diagnostic sur la base réelle (lecture seule via un compte jetable, supprimé
ensuite et vérifié supprimé) :

- **45 fiches** dans `directory` ; **5 noms portent plusieurs comptes** :
  « Patrick Nloutsiri » ×4, « Fountain Of Life » ×4 (dont une fiche enfant
  héritée de l'ancienne version), « Utilisateur » ×10, « djeya doramain Ngadjeu »
  ×3, « Doramain Djeya Ngadjeu » ×2 ;
- aucun uid incohérent : chaque fiche a un uid valide, distinct ;
- ce sont de **vrais comptes multiples** (inscriptions successives, comptes de test).

**Cause du symptôme** : la recherche n'affichait que le nom. Plusieurs comptes
homonymes étaient indiscernables ; on en choisissait un au hasard, et le message
partait vers un compte que personne n'ouvre → « le message va mais vers personne ».

**Correction :**
- deux requêtes comme dans l'application d'origine : préfixe **et** mot entier
  (chercher « nloutsiri » retrouve « Patrick Nloutsiri ») ;
- fusion par UID : un même compte n'apparaît jamais deux fois ;
- chaque résultat affiche le **parcours** (Bio/Zoé) et la **dernière activité**
  (« vu il y a 3 h ») ; les résultats sont **triés du plus récent au plus ancien** ;
- les homonymes portent un **suffixe d'UID** (`#a1b2c3`) ;
- les fiches « Utilisateur » (comptes sans nom) et les fiches enfant ne sont plus
  proposées.

**Vérifié sur la base réelle** (requêtes équivalentes) : « patrick » → 5 comptes
triés, le plus récent en premier ; « nloutsiri » → 4 ; « fountain » → 3 ;
« djeya » → 6.

### Règles Firestore — durcissement pour la base neuve

La base ayant été vidée le 20/12/2026, plus aucune conversation d'ancien format
ne subsiste : les règles peuvent exiger le format exact.

- **`chats` création** : l'identifiant de conversation doit être exactement
  `uidA__uidB` avec `uidA < uidB` → interdit deux conversations parallèles pour
  la même paire ou un identifiant détourné ;
- **`chats` mise à jour** : la liste `participants` doit rester **strictement
  identique** (avant : seul le nombre était comparé, ce qui permettait de
  remplacer l'autre participant) ;
- **messages** (privés et salon familial) : texte obligatoirement non vide et
  borné à 4 000 caractères ; `senderId` lu avec `.get()`.

À publier (console Firebase → Firestore → Règles → coller `firestore.rules`), ou
`npx firebase-tools deploy --only firestore:rules`.

### Règles Firestore — publication et tests réels (20/12/2026)

- **Règles publiées** via l'API Firebase Rules : ruleset
  `3014f9c0-18fb-4875-8389-a7cb8a7df8de`, relu et vérifié **identique** au
  fichier `firestore.rules` (18 359 caractères).
- **Durcissement** (possible depuis la base neuve) :
  * `chats` création : identifiant exactement `uidA__uidB` avec `uidA < uidB` ;
  * `chats` mise à jour : `participants` strictement identiques ;
  * messages privés et salon : texte non vide, borné à 4 000 caractères ;
  * `families/{parent}/children/{child}` : un enfant ne peut se rattacher
    qu'au parent — ou au second parent — inscrit dans son profil
    (`family_of` / `co_parent_uid`). Avant, il pouvait se rattacher à
    n'importe quelle famille et écrire à ses membres.
- **Tests de bout en bout : 52 vérifications, 52 réussies.** 4 comptes jetables
  (2 adultes, 2 enfants dont un avec second parent), via l'API REST Firebase —
  ce sont les mêmes règles que celles appliquées à l'application :
  * profils / annuaire / présence : son propre document autorisé, celui d'autrui refusé ;
  * conversation privée : création valide autorisée ; identifiant détourné ou participants non triés refusés ;
    message au nom d'autrui, vide ou > 4 000 caractères refusés ; remplacement
    de l'autre participant refusé ; lecture, liste et non-lus OK pour les
    membres, refusés pour un non-membre ;
  * famille : profil enfant, annuaire enfant refusé, rattachement au parent
    déclaré, code de rattachement, second parent, salon familial, jeton
    d'invitation, non-membre refusé ;
  * blocage : le bloqué ne peut plus écrire, le bloqueur oui ;
  * signalements : créer oui, lire non (non-admin) ;
  * annuaire : recherche par préfixe et par mot autorisée.
- **Nettoyage vérifié** : 0 collection, 0 compte après les tests.
- Scripts conservés : `scripts/rules-deploy.js`, `scripts/rules-inspect.js`,
  `scripts/rules-e2e.js` (+ `scripts/README.md`).

### Correctif majeur — le parcours d'inscription bloquait

Trois défauts, corrigés et **testés dans un vrai Chrome** :

1. **`adultRegister` et `bioZoeSelect` étaient dans la liste des écrans protégés**
   (`PROTECTED` dans `App.tsx`). Le garde de session renvoyait donc
   immédiatement à l'accueil dès qu'on cliquait sur « Pour moi » : l'inscription
   adulte était **impossible**. Ces deux écrans font partie de l'inscription,
   avant toute session : ils sont retirés de la liste.
2. **« Pour mon enfant » (déjà connecté)** renvoyait à l'accueil
   (`replace("home")`, un reste « phase 3 ») au lieu du formulaire enfant.
   Corrigé : ouvre directement « Inscrire un enfant ».
3. **Retour après connexion** : l'intention « créer un compte pour mon enfant »
   était consommée mais ignorée ; on atterrissait sur l'accueil. Corrigé :
   après connexion, l'intention ouvre le formulaire enfant.

**Test d'interface (Chrome sans interface, build local) : 13 étapes, 13 réussies,
0 erreur console** — bienvenue → choix → « Pour mon enfant » → connexion →
« Pour moi » → formulaire adulte → quiz d'orientation → accueil → déconnexion →
« Pour mon enfant » → connexion → formulaire « Inscrire un enfant » → déjà
connecté : « Pour mon enfant » → formulaire enfant. Le compte de test et ses
documents ont été supprimés à la fin.

Script conservé : `scripts/ui-registration-test.js`.

### Test d'interface du chat — deux navigateurs isoles (14/14)

Test reel dans Chrome sans interface, avec **deux contextes isoles** (sessions
distinctes), sur le build local :

- A se connecte par l'interface, ouvre Social → Messagerie privée ;
- la messagerie affiche « Aucune conversation » ;
- A cherche B : trouvé, avec **« Bio · vu à l'instant »** (parcours + dernière activité) ;
- A ouvre la conversation et envoie un message : affiché immédiatement ;
- **B voit le badge de non-lus** sur l'accueil ;
- B retrouve la conversation dans sa liste, l'ouvre et **lit le message** ;
- B répond : **A reçoit la réponse en direct** ;
- A revient à la liste : l'aperçu du dernier message est là.

**Résultat : 14 étapes, 14 réussies, 0 erreur console.**

Nettoyage : les deux comptes et leurs fiches (`users`, `directory`, `presence`)
ont été supprimés. **Limite connue** : la conversation et ses messages ne sont
pas supprimables par les règles (suppression interdite par conception) — deux
documents `chats/…` orphelins subsistent dans la base ; à effacer depuis la
console Firebase si besoin.

Script conservé : `scripts/ui-chat-test.js`.

### Correctif — « compte fantôme » après un vidage de la base

**Cause** : un navigateur resté ouvert garde un jeton Firebase valide jusqu'à
~1 h après la suppression du compte. L'application disait encore « connecté »
alors que `users/{uid}` n'existait plus : la session restait dans l'application
comme une coquille vide, et `startPresence` réécrivait `presence/{uid}`.

**Correction (client)** :
- dans `Shell` : si `status === "signedIn"` **et** que le profil est chargé
  (`profileReady`) **mais absent** (`profile === null`) → `signOut()`
  automatique ; l'application revient à l'écran de bienvenue ;
- la présence n'est annoncée que si le profil existe (`hasProfile`).

**Correction (règles)** :
- `presence/{uid}` : écriture exige `exists(users/{uid})` ;
- `directory/{uid}` : création/mise à jour exige `exists(users/{uid})`.
  Un jeton orphelin ne peut plus réécrire de trace.

**Test réel (Chrome sans interface, 7 étapes / 7)** : un utilisateur se
connecte ; on supprime son profil Firestore **et** son compte Auth pendant que
la page reste ouverte ; l'application ferme la session d'elle-même, aucune
présence n'est réécrite, et un compte normal se connecte toujours.
Script : `scripts/ghost-audit.js` pour lister/supprimer les documents
orphelins côté admin.

### Correctif — inscription / bouton « Entrer dans le jeu » bloqué

**Symptôme** : des personnes ne parvenaient pas à s'inscrire ; après le
questionnaire, le bouton « Entrer dans le jeu » ne réagissait plus et l'accueil
(menu principal) n'était jamais atteint.

**Cause** : le contrôle « compte fantôme » ajouté au correctif précédent fermait
la session dès que `users/{uid}` était absent. Or :
- un compte créé par **Google** n'avait jamais de fiche `users/{uid}` : la session
  était fermée juste après l'inscription ; dans le questionnaire, `uid` étant
  nul, `finish()` sortait sans rien faire (bouton muet) ;
- à l'inscription par e-mail, l'abonnement temps réel pouvait annoncer « fiche
  absente » avant que l'écriture de la fiche soit terminée (course) ;
- un compte existant sans fiche (ancien compte Google) était déconnecté à la
  connexion.

**Correction** :
- `auth.ts` : nouvelle fonction `ensureUserProfile(user)` — crée la fiche
  `users/{uid}` manquante à partir du compte Firebase (nom, e-mail) ;
- `AdultRegister.tsx` et `Login.tsx` : appelée après une inscription/connexion
  Google (et après connexion e-mail) avant d'ouvrir l'application ;
- `App.tsx` : le contrôle « compte fantôme » est suspendu sur les écrans
  d'inscription et attend 2,5 s avant de fermer la session (le temps que la
  fiche créée arrive) ;
- `BioZoeSelect.tsx` : si la session a expiré, un message clair s'affiche au lieu
  d'un bouton muet.

**Vérifications (Chrome réel, 3 scénarios)** :
- compte sans fiche → connexion e-mail : accueil atteint et stable (avant :
  accueil affiché puis session fermée) ;
- inscription e-mail complète : quiz → « Entrer dans le jeu » → accueil stable ;
- fiche supprimée pendant la session ouverte : la session se ferme toujours
  (comportement « compte fantôme » conservé).

Script conservé : `hostinger_work/fol_scenarios.js`.

### Réapplication du correctif d'inscription (23/12)

Un `git reset --hard 40d1e4d` (00:56) avait retiré de la branche le correctif
`bc2b74d` ; le site avait été remis sur le build `CFWCP83v`, où le garde
« compte fantôme » fermait la session pendant l'inscription → bouton
« Entrer dans le jeu » muet. Correctif réappliqué (cherry-pick → `7334b92`) et
scripts réappliqués (`e4a4e93`).

- Redéploiement Hostinger le 23/12 à 00:59 : sauvegarde
  `~/backups/univers-note5-20261223-0059.tar.gz`, extraction, script
  `assets/index-DL3nnqHQ.js` (hash identique local/serveur).
- Test du parcours d'inscription **contre le site en ligne** : 13/13, 0 erreur
  console (incluant « Entrer dans le jeu » → accueil).

### Enfants : discuter avec tout le groupe, et âge minimum 12 ans

- **Messagerie enfant** : la bannière de la messagerie expliquait d'aller « dans
  le chat familial » sans aucun bouton pour y aller. Ajout du bouton
  **« Ouvrir le chat familial »** (elle mène au salon du groupe, où chaque
  membre est touchable pour un message privé).
- **Salon familial prêt dès l'inscription** : `ensureFamilyRoom` est appelé
  après la création d'un enfant (FamilyRegister), pour que le salon existe côté
  enfant sans attendre que le parent ouvre le chat familial.
- **Âge minimum 12 ans** : tranches proposées limitées à `12-14 ans` et
  `15-17 ans` (défaut `12-14 ans`), mention « Âge minimum pour un compte
  enfant : 12 ans », contrôle dans `validate()` **et** dans
  `createChildAccount` (code `family/age-too-young`).
- **Test UI enfant (9/9)** : connexion enfant → messagerie → bouton chat
  familial → message dans le groupe → membres → conversation privée avec le
  parent → enregistrée. 
- **Test UI âge (6/6)** : seule [12-14 ans, 15-17 ans] est proposée, mention
  affichée.
- `src/lib/family.ts` : accents réparés (fichier double-encodé).

### Notifications sur l'icône de chat + répondre à un message

**Badge de non-lus**
- En-tête de l'accueil : bouton **icône de chat** (ouvre la messagerie) avec
  pastille du total non lu (9+ au-delà de 9).
- Menu radial : pastille sur l'entrée **Chat** (parcours Zoé / enfant), ou sur
  **Social** pour le menu Bio (le menu Bio n'a pas d'entrée Chat, la messagerie
  passe par Social).
- Le total = non-lus des conversations privées + non-lus des **salons
  familiaux**. Pour le groupe, il n'y a pas de compteur `unread` sur
  `familyChats` (seul le propriétaire peut écrire le salon) : une marque de
  lecture par salon est enregistrée sur le profil (`family_read_marks`), que
  chacun peut écrire. Un salon jamais ouvert reçoit une marque « maintenant » :
  l'historique n'est pas compté, les messages suivants le sont. Ouvrir le salon
  met la marque à jour → le badge retombe.

**Répondre à un message**
- **Privé** : la fonction existait (petite icône de réponse) ; désormais **taper
  la bulle** sélectionne le message (contour cyan) et ouvre la barre de réponse.
- **Groupe** : ajouté — `replyTo` est enregistré sur les messages du salon, le
  message cité s'affiche au-dessus du texte, et la barre de réponse montre le
  message choisi avant l'envoi.
- Les règles Firestore acceptent `replyTo` sans changement (champ libre).

**Test d'interface : 18/18** (privé : badge 1, réponse citée des deux côtés ;
groupe : badge 1 après message du parent, réponse citée dans le salon), 0 erreur
console. Script : `scripts/ui-notify-reply-test.js`.

### Application Android / Google Play — 1.0.8 (versionCode 9)

- Le build web FOLV2 (menus d'origine, famille, chat privé/groupe, réponses
  citées, badges de non-lus, comptes enfant 12+, nouveaux questionnaires
  Bio/Zoé) est embarqué dans le conteneur Capacitor
  `com.fountainoflife.app` du dossier `fountain-of-life-android`.
- Version préparée : **1.0.8 / 9** — versionCode **9** exigé par l'utilisateur
  (le 8 étant déjà utilisé par le build 1.0.7). Précédentes : 1.0.7 / 8,
  1.0.6 / 7.
- AAB et APK signés avec le keystore `folapp.jks` (alias `folapp`, certificat
  CN=Djeya Doramain, SHA-1 `63:96:C7:…` identique au v7 publié).
- Livraison : `C:\Users\UsEr\Documents\Harness\FOLV2-android-release\`
  (`Fountain-of-Life-1.0.8-v9.aab`, `Fountain-of-Life-1.0.8-v9.apk`,
  `NOTES-DE-VERSION.md`, `README.md`).
- Procédure et vérifications : `docs/ANDROID.md`.

### Orientation à l'inscription (une seule étape au départ) + Social renommé

- **Quiz d'orientation** : au départ, une seule étape — « En qui crois-tu ? »
  (option renommée **« En Jésus-Christ »**), sans barre de progression à 3
  étapes. Les deux autres étapes (Jésus chemin/vérité/vie, Actes 2:38)
  n'apparaissent **que si Jésus-Christ est choisi** : `En rien` (ou toute autre
  réponse) → résultat **Bio** immédiat, Q2/Q3 jamais posées.
- Règles d'orientation reprises de l'application d'origine : Jésus-Christ +
  « Oui » + **Repentance** → **Zoé** ; sinon **Bio** (Jésus + Oui + Baptême seul
  → Bio).
- Barre à 3 étapes : absente sur Q1, présente à partir de Q2 (2/3 puis 3/3).
- **Social > fiche pays** : **Art → Événements** (icône calendrier) et
  **Sports → Actualités** (icône journal), traductions fr/en à jour
  (`countryDetail.events`, `countryDetail.news`).
- Test d'interface : **16/16** (`scripts/ui-branch-test.js`), 0 erreur console.

### Inscription allégée : enfant via le compte parent, Bio direct, aucune étape annoncée

- **Entrée d'inscription** : plus de choix « Pour moi / Pour mon enfant » à
  l'accueil (`RegisterSelect` supprimé, route retirée). « Créer un compte »
  mène directement au formulaire adulte. Un compte enfant se crée **uniquement
  depuis le compte d'un parent connecté** : Groupe → Familles → « Inscrire un
  enfant ». L'intention `pendingIntent` et le retour au formulaire enfant après
  connexion sont retirés ; `Login` renvoie toujours à l'accueil.
- **Orientation** : une seule question affichée à l'inscription (« En qui
  crois-tu ? ») — plus d'écran d'introduction ni de barre de progression
  (supprimés). Aucun texte n'annonce d'autres étapes : `bioZoe.subtitle`,
  `bioZoe.confidential`, `bioZoe.start` retirés des locales ; sous-titre q2
  reformulé (« La centralité de votre foi chrétienne : ») ; sous-titre du
  résultat reformulé.
- **Réponse ≠ Jésus-Christ** : le compte **Bio** est créé immédiatement
  (`savePathway(uid, "bio")`) et l'application ouvre l'accueil — pas d'écran de
  résultat, Q2/Q3 jamais affichées. Vérifié en REST : `user_mode` et
  `selected_pathway` = `bio`.
- **Jésus-Christ** : Q2 puis (Oui) Q3 ; Repentance → Zoé, sinon Bio (écran de
  résultat + « Entrer dans le jeu »).
- Tests : `ui-branch-test.js` **21/21**, `ui-registration-test.js` **13/13**
  (dont parent connecté → Inscrire un enfant).

### Nouveau questionnaire (BIO et ZOÉ) — source : `Questionnaires/Quiz Bio (1).docx`

- **Contenu** : 10 thèmes × 4 sous-dimensions du document (Pensées / Motivation /
  Actions / Émotions) × 5 questions = **200 questions**, chacune avec 4 réponses
  (Oui / Non / Parfois-Incertain / Pas vraiment). Même questionnaire pour BIO
  (αlpha) et ZOÉ (Ωmega).
- **Barème** : Oui = 3, Parfois / Incertain = 2, Pas vraiment = 1, Non = 0 →
  score du tour 0..15 (même mécanique : 4 « tours » par dimension, verrou
  hebdomadaire, déblocage séquentiel, champs de profil inchangés
  `alpha_<dim>_round_<n>_score` / `omega_…`).
- **Chronomètre 90 s supprimé** (le formulaire demande 5 questions à 4 réponses ;
  le document ne prévoit pas de minuteur). Le rappel « Sauf indication
  contraire, les questions portent sur la semaine écoulée » s'affiche en tête.
- **Correspondance thème → dimension** : croyance→parole, prière→priere,
  émotions→emotion/emotions, social→social, corps→corps,
  intellectuel→psychique/cognitif, environnement→environnement,
  famille→famille, finances→finances/finance, travail→travail. Les 5 dimensions
  Ωmega sans questionnaire (fruits, dons, discipulat, témoignage, évaluation)
  gardent leur message « contenu manquant ».
- **Écrans** : la dimension affiche les titres du document (thème en titre,
  sous-dimensions comme tours) ; le tour ouvre un panneau avec les 5 questions,
  les 4 réponses par question, le compteur « x / 5 questions répondues », et le
  score « 15 / 15 » (ou « … — fait cette semaine ») une fois validé.
- **Ancien contenu** : `pathwayRoundValues.ts` supprimé ; anciennes questions /
  options des locales non utilisées (le quiz live lit `src/lib/quizContent.ts`).
- **Questionnaires** : le document source est fourni en français ; le texte des
  questions est affiché en français (libellés de réponses FR/EN), les anciennes
  traductions ne servent plus au quiz.
- **Test d'interface : 24/24** (`scripts/ui-quiz-test.js`), 0 erreur console.

### Accusés de lecture « Lu » (comme WhatsApp)

- **Privé** : le document `chats/{chatId}` porte un champ `readAt` :
  `{ [uid]: Timestamp }`, écrit à l'ouverture de la conversation (`openChat`)
  et à chaque lecture (`markChatAsRead`, quand `unread > 0`). Côté expéditeur,
  chaque message qui lui appartient affiche une **simple coche** (aria-label
  « Envoyé ») tant que l'autre n'a pas lu, puis **double coche bleue + « Lu »**
  dès que `readAt[otherUid]` dépasse l'heure du message — en direct, sans
  recharger. Les règles `chats update` autorisaient déjà les membres à modifier
  le document (participants inchangés) : aucune règle à republier.
- **Groupe familial** : `markFamilyRoomRead` écrit la marque de lecture à la
  fois sur `users/{uid}.family_read_marks` (badge de non-lus, privé) et en
  miroir sur `presence/{uid}.family_read_marks` (lisible par tout compte
  connecté, enfants compris — la règle `presence` le permet déjà). Les membres
  souscrivent aux `presence` des autres (`subscribeToFamilyReads`) : message
  envoyé = simple coche ; lu par **tous** les autres membres = double coche
  bleue + « **Lu** » ; lu par une partie = « **Lu par X** » (2 noms max + …).
  La marque « presence » est posée même si la marque locale était déjà à jour
  (initialisation du badge à l'accueil), pour que l'accusé ne reste pas bloqué.
- Vérifié par `scripts/ui-read-receipts-test.js` : **23/23** (privé : Envoyé →
  Lu dans les deux sens + `readAt` des 2 participants ; groupe : Envoyé → Lu
  quand le parent ouvre le salon, puis Lu pour la réponse du parent), 0 erreur
  console.
- Nouvelles clés de traduction `chat.lu` / `chat.sent` / `chat.luBy`
  (FR : Lu/Envoyé/Lu par ; EN : Read/Sent/Read by) — l'ancienne clé
  `chat.read` valait « Vu » et n'est pas utilisée pour l'accusé.
