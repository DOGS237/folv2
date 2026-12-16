# Fountain of Life — FOLV2

Application web **Fountain of Life** reconstruite de zéro (React 19 + Vite 6 +
TypeScript + Tailwind 4 + Firebase), sur la **même base Firestore** et le
**même projet Firebase** que la version précédente — sans migration de données.

## Démarrage

```bash
npm install
npm run dev        # développement
npm run build      # production (dist/)
npm run preview    # prévisualisation du build
```

La configuration Firebase est dans `firebase-applet-config.json` (projet
`fountain-of-life-c399b`). Aucun fichier `.env` n'est requis.

## Documentation

| Document | Contenu |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Fonctionnalités, phases, backlog, ce qui est vérifié et ce qui ne l'est pas |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Déploiement Hostinger, publication des règles, alignement code ↔ règles |

## Structure

```
src/
  lib/        logique : session, routeur, Firebase, parcours, chat, famille…
  screens/    écrans (accueil, parcours, chat, famille, social, admin…)
  components/ composants partagés (menu radial, portail, ciné, profil…)
firestore.rules   règles Firestore (à publier dans la console Firebase)
```

## Points d'architecture

- **Aucune identité en `localStorage`** : `users/{uid}` fait foi, via
  `SessionProvider`.
- **Navigation** : pile explicite (`navigate` / `replace` / `back`), pas de
  routeur URL.
- **Champs de progression historiques conservés** : `alpha_<dim>_round_<n>_score`,
  `<alpha|omega>_quiz_completion_dates`, `minor_completed_rounds`,
  `minor_quiz_completion_dates`.

## État

Compilation (`tsc --noEmit`) et build (`vite build`) vérifiés. Les
comportements d'exécution (connexion Firebase, écritures, chat en temps réel)
restent à tester en conditions réelles — voir la liste de vérification dans
`docs/FEATURES.md`.
