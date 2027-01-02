# Scripts d'administration des règles

Outils de maintenance : publier les règles Firestore et les tester réellement
avec des comptes jetables. **Aucun secret n'est stocké ici** : la clé de service
est passée en argument et n'est jamais écrite.

## Prérequis

```bash
npm install --no-save firebase-admin
```

Créer une clé de service : Console Firebase → Paramètres du projet → Comptes de
service → Générer une nouvelle clé privée. La révoquer après usage.

## Publier les règles

```bash
node scripts/rules-deploy.js <chemin-cle-service.json> firestore.rules
```

Crée un nouveau ruleset via l'API Firebase Rules, puis pointe la release
`cloud.firestore` dessus. Échoue avec le détail en cas d'erreur de syntaxe.

## Vérifier ce qui est en ligne

```bash
node scripts/rules-inspect.js <chemin-cle-service.json> firestore.rules ./regles-publiees.tmp.rules
```

Compare les règles publiées au fichier local et affiche les marqueurs clés.

## Tester les règles de bout en bout

```bash
node scripts/rules-e2e.js <chemin-cle-service.json>
```

Crée 4 comptes jetables (2 adultes, 2 enfants), exerce les flux réels via
l'API REST Firebase (profil, annuaire, présence, conversation privée, famille,
salon familial, invitation, blocage, signalements, recherche), vérifie ce qui
doit être autorisé **et** refusé, puis supprime tout.

⚠️ La propagation d'un nouveau ruleset prend quelques dizaines de secondes :
attendre ~50 s après `rules-deploy.js` avant de lancer le test.

## Test d'interface — parcours d'inscription

```bash
npm install --no-save puppeteer-core
node scripts/ui-registration-test.js          # FOL_URL, CHROME_PATH, FOL_SHOTS en variables d'env
```

Pilote un vrai Chrome (sans interface) sur le build local : bienvenue →
« Créer un compte » → formulaire adulte directement (plus de choix enfant à
l'entrée) → question unique d'orientation (aucun texte n'annonce d'autres
étapes) → Jésus-Christ → Oui → Repentance → résultat Zoé → accueil → Groupe →
Familles → « Inscrire un enfant » (parent connecté) → déconnexion → connexion →
« Créer un compte » → formulaire adulte. Crée un compte de test, puis le
supprime (documents + compte Auth).

## Tester le chat dans deux navigateurs

```bash
node scripts/ui-chat-test.js
```

Cree deux comptes de test (A et B) et ouvre **deux contextes isoles** : A ouvre
Social → Messagerie privee, cherche B, ouvre la conversation, ecrit ; B recoit
(badge de non-lus sur l'accueil), lit, repond ; A recoit la reponse en direct.
Les comptes et leurs fiches sont supprimes a la fin.

Note : la conversation et ses messages ne peuvent pas etre supprimes par les
regles (suppression interdite) — il reste deux documents `chats/...` orphelins.

## Auditer les « comptes fantômes »

```bash
node scripts/ghost-audit.js <cle-service.json>            # rapport
node scripts/ghost-audit.js <cle-service.json> --delete   # supprime les orphelins
```

Un fantôme = un document `users/`, `directory/` ou `presence/` dont l'UID
n'existe plus dans Firebase Authentication (cas d'une base vidée pendant qu'un
navigateur restait ouvert avec un jeton encore valide). Le script liste aussi
l'inverse : un compte Auth sans profil.

## Tester le parcours d'un compte enfant

```bash
node scripts/ui-child-test.js     # enfant : chat familial + message privé
node scripts/age-test.js          # tranches d'âge 12 ans minimum
```

`ui-child-test.js` crée un parent et un enfant (12-14 ans) avec leur salon
familial, connecte l'enfant : sa messagerie propose « Ouvrir le chat familial »,
il écrit dans le groupe, puis ouvre une conversation privée avec le parent
depuis la liste des membres.
`age-test.js` ouvre « Inscrire un enfant » et vérifie que seules les tranches
12-14 ans et 15-17 ans sont proposées.

## Tester notifications et réponse aux messages

```bash
node scripts/ui-notify-reply-test.js
```

Deux adultes + un parent et son enfant : badge de non-lus sur l'icône de chat
(privé et groupe), sélection d'un message pour répondre (en privé et dans le
groupe), affichage du message cité.

## Tester l'orientation à l'inscription et le renommage Social

```bash
node scripts/ui-branch-test.js
```

« En rien » → compte Bio créé directement (accueil immédiat, pas d'écran de
résultat, Q2/Q3 jamais posées, profil `bio` vérifié en REST) ; « En
Jésus-Christ » → Q2 puis Q3 apparaissent (aucune barre d'étapes, aucun texte
n'annonçant la suite), Repentance → Zoé, Baptême seul → Bio (profils vérifiés) ;
et dans Social > pays : Événements / Actualités.

## Tester le nouveau questionnaire (BIO et ZOÉ)

```bash
node scripts/ui-quiz-test.js
```

Crée un adulte BIO et un adulte ZOÉ, ouvre αlpha > PAROLE et Ωmega > COGNITIF :
thèmes et sous-dimensions du document, 5 questions × 4 réponses par tour, score
enregistré (15/15 pour 5 × Oui ; 9/15 pour Oui+Non+Parfois+Pas vraiment+Oui),
verrou hebdomadaire, tour suivant débloqué, dimension sans questionnaire.

## Tester les accusés de lecture « Lu »

```bash
node scripts/ui-read-receipts-test.js
```

Privé (2 adultes dans 2 navigateurs) et groupe familial (parent + enfant) :
« Envoyé » (simple coche) tant que le destinataire n'a pas ouvert, puis « Lu »
(double coche bleue) en direct dès la lecture ; `readAt` des deux participants
vérifié dans la conversation ; « Lu par … » si lecture partielle dans le groupe.
