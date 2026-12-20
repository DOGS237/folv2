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
