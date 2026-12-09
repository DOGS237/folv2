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

### Phase 1 — Connexion et inscription

- [ ] Splash (logo, transition)
- [ ] Sélection d'entrée (`authSelect`) : se connecter / créer un compte
- [ ] Connexion e-mail + mot de passe, erreurs traduites
- [ ] Connexion Google (popup web, plugin natif Android)
- [ ] Choix « pour moi / pour mon enfant » avant l'inscription
- [ ] Inscription adulte (nom, e-mail, téléphone, mot de passe, conditions)
- [ ] Choix du parcours Bio / Zoé
- [ ] Déconnexion
- [ ] Restauration de session au rechargement

**Vérification** : se connecter avec un compte existant → arriver sur l'accueil
du bon parcours ; se déconnecter → revenir à la sélection d'entrée ; recharger
la page → session conservée.

### Phase 2 — Accueil et menus

- [ ] Menu radial Bio, menu radial Zoé, menu enfant
- [ ] Listes d'activités de chaque parcours
- [ ] Bascule de parcours (Bio ↔ Zoé)
- [ ] Bandeau de messages non lus
- [ ] Vidéo de fond et logo

**Vérification** : atteindre chaque écran, revenir en arrière, vérifier qu'aucun
écran n'appartient au mauvais parcours.

### Phase 3 — Espace Famille

- [ ] Inscrire un enfant (compte créé sans changer la session du parent)
- [ ] Désigner un second parent à la création
- [ ] Choisir un enfant existant + générer un code de rattachement
- [ ] Saisir un code de rattachement (second parent)
- [ ] Chat familial : salons, envoi, réception, liste des membres
- [ ] Inviter un adulte : lien cliquable (sans code) + code de secours
- [ ] Adhérer par lien / par code
- [ ] Conversation privée depuis la liste des membres

**Vérification** : parent → inscrire un enfant → l'enfant se connecte et voit son
menu ; parent → générer un lien → l'invité ouvre le lien → il entre dans le
salon ; deux parents voient le même enfant.

### Phase 4 — Messagerie privée

- [ ] Liste des conversations, non-lus, dernier message
- [ ] Conversation : envoi, réception temps réel, séparateurs de dates
- [ ] Répondre (citation)
- [ ] Bloquer / débloquer / signaler
- [ ] Recherche dans l'annuaire (adultes uniquement)
- [ ] Présence en ligne

**Vérification** : deux adultes s'écrivent dans les deux sens ; un enfant écrit
à un membre du salon familial ; un blocage est respecté.

### Phase 5 — Écrans secondaires

- [ ] Menu enfant (activités)
- [ ] Page sociale
- [ ] Page groupe
- [ ] Fiche pays
- [ ] Signalements administrateur

### Phase 6 — Livraison

- [ ] `firestore.rules` aligné sur le modèle (règles publiées en l'état actuel)
- [ ] `public/.htaccess` (SPA + cache + MIME)
- [ ] Archive de déploiement vérifiée (chemins Unix, assets présents)
- [ ] Configuration Android (si build natif demandé)

## Ce que je peux vérifier, et ce que je ne peux pas

| Vérification | Statut |
|---|---|
| Compilation TypeScript stricte | ✅ automatique |
| Build de production | ✅ automatique |
| Cohérence types ↔ collections ↔ règles | ✅ par relecture |
| Comportement réel (Firebase, navigateur, Android) | ❌ **nécessite un testeur** — je n'ai ni navigateur ni accès au projet |

Chaque phase fournit donc une **liste de vérification runtime** : c'est elle qui
fait foi, pas « ça compile ».
