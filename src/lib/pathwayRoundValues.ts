/**
 * Valeurs de scoring des options des dimensions (Alpha / Omega).
 *
 * Extrait automatiquement depuis les ecrans de l'application existante :
 * pour chaque dimension et chaque tour, la suite de valeurs correspond, dans
 * le MEME ORDRE, aux libelles d'options des fichiers de traduction
 * (`alpha.options.<dimension>_r<n>` / `omega.options.<dimension>_r<n>`).
 *
 * Ne pas modifier a la main : relancer le script d'extraction si le contenu
 * d'origine change. Un score par tour est enregistre sur le profil sous
 * `<alpha|omega>_<dimension>_round_<n>_score` (meme nom de champ que
 * l'application existante, donc progression conservee).
 */

export const ALPHA_ROUND_VALUES: Record<string, number[]> = {
  "corps_r1": [-4, 5, -4, 5, -3, 5, -5, 4, -5, 5],
  "corps_r2": [-3, 5, 1, 4, -4, 5, -4, 5, -3, 4],
  "corps_r3": [-4, 5, -5, 5, -5, 5, -5, 5, -5, 5],
  "corps_r4": [-4, 5, -5, 4, -5, 5, -5, 4, -5, 4],
  "emotion_r1": [-3, 5, -2, 4, -4, 3, -4, 2, -5, -3],
  "emotion_r2": [-4, 5, -5, 5, 1, 4, -2, 5, -5, 4],
  "emotion_r3": [-2, 5, -5, 5, -4, 4, -4, 3, -5, 4],
  "emotion_r4": [-3, 5, -4, 4, -3, 4, -3, 3, -5, 4],
  "environnement_r1": [-4, 5, -5, 4, -4, 3, -5, 2, -3],
  "environnement_r2": [-2, 5, -1, 3, -3, 5, -4, 4, -3, 2, 1],
  "environnement_r3": [-3, 5, -5, 5, -4, 4, -5, 5, -5, 4],
  "environnement_r4": [-4, 5, -5, 5, -4, 5, -5, 4, -5, 1],
  "famille_r1": [-3, 5, -4, 5, -5, 5, -5, 4, -5, 3],
  "famille_r2": [-3, 5, -3, 4, -4, 5, -5, 4, -3, 4],
  "famille_r3": [-3, 5, -5, 4, -3, 3, -5, 5, -5, 5],
  "famille_r4": [-4, 5, -3, 5, -5, 5, -5, 5, -5, 4],
  "parole_r1": [-1, 5, -2, 4, -3, 3, -4, 2, -5, 1],
  "parole_r2": [-2, 5, -3, 3, -4, 2, -2, 1, -1, 0],
  "parole_r3": [-4, 1, -2, 4, 0, 5, -5, 3, -3, 2],
  "parole_r4": [-4, 4, -2, 5, -5, 3, 0, 2, -3, 1],
  "priere_r1": [-5, 5, -1, 3, -2, 4, -3, 2, -4, 5],
  "priere_r2": [-5, 4, -2, 3, -4, 5, -5, 4, -5, 2],
  "priere_r3": [-4, 4, -5, 5, -3, 5, -2, 3, -3, 2],
  "priere_r4": [-5, 5, -3, 4, -4, 5, -5, 5, -4, -2],
  "psychique_r1": [-2, 5, -3, 4, -3, 5, -4, 3, -5, 4],
  "psychique_r2": [-5, 5, -3, 5, -4, 4, -3, 3, -4, 5],
  "psychique_r3": [-4, 5, -5, 4, -5, 5, -5, 4, -5, 4],
  "psychique_r4": [-4, 4, -3, 5, -5, 5, -5, 4, -5, 4],
  "social_r1": [-5, 5, -5, 3, -4, 4, -2, 2, -5, 1],
  "social_r2": [-5, 5, -3, 5, -4, 4, -5, 4, -5, 3],
  "social_r3": [-5, 5, -3, 5, -4, 4, -5, 5, -5, 4],
  "social_r4": [-5, 5, -5, 4, -5, 5, -4, 3, -4, 5],
};

export const OMEGA_ROUND_VALUES: Record<string, number[]> = {
  "cognitif_r1": [-2, 5, -3, 4, -3, 5, -4, 3, -5, 4],
  "cognitif_r2": [-5, 5, -3, 5, -4, 4, -3, 3, -4, 5],
  "cognitif_r3": [-4, 5, -5, 4, -5, 5, -5, 4, -5, 4],
  "cognitif_r4": [-4, 4, -3, 5, -5, 5, -5, 4, -5, 4],
  "corps_r1": [-4, 5, -4, 5, -3, 5, -5, 4, -5, 5],
  "corps_r2": [-3, 5, 1, 4, -4, 5, -4, 5, -3, 4],
  "corps_r3": [-4, 5, -5, 5, -5, 5, -5, 5, -5, 5],
  "corps_r4": [-4, 5, -5, 4, -5, 5, -5, 4, -5, 4],
  "emotions_r1": [-3, 5, -2, 4, -4, 3, -4, 2, -5, -3],
  "emotions_r2": [-4, 5, -5, 5, 1, 4, -2, 5, -5, 4],
  "emotions_r3": [-2, 5, -5, 5, -4, 4, -4, 3, -5, 4],
  "emotions_r4": [-3, 5, -4, 4, -3, 4, -3, 3, -5, 4],
  "environnement_r1": [-4, 5, -5, 4, -4, 3, -5, 2, -3],
  "environnement_r2": [-2, 5, -1, 3, -3, 5, -4, 4, -3, 2, 1],
  "environnement_r3": [-3, 5, -5, 5, -4, 4, -5, 5, -5, 4],
  "environnement_r4": [-4, 5, -5, 5, -4, 5, -5, 4, -5, 1],
  "parole_r1": [-1, 5, -2, 4, -3, 3, -4, 2, -5, 1],
  "parole_r2": [-2, 5, -3, 3, -4, 2, -2, 1, -1, 0],
  "parole_r3": [-4, 1, -2, 4, 0, 5, -5, 3, -3, 2],
  "parole_r4": [-4, 4, -2, 5, -5, 3, 0, 2, -3, 1],
  "priere_r1": [-5, 5, -1, 3, -2, 4, -3, 2, -4, 5],
  "priere_r2": [-5, 4, -2, 3, -4, 5, -5, 4, -5, 2],
  "priere_r3": [-4, 4, -5, 5, -3, 5, -2, 3, -3, 2],
  "priere_r4": [-5, 5, -3, 4, -4, 5, -5, 5, -4, -2],
  "social_r1": [-5, 5, -5, 3, -4, 4, -2, 2, -5, 1],
  "social_r2": [-5, 5, -3, 5, -4, 4, -5, 4, -5, 3],
  "social_r3": [-5, 5, -3, 5, -4, 4, -5, 5, -5, 4],
  "social_r4": [-5, 5, -5, 4, -5, 5, -4, 3, -4, 5],
};
