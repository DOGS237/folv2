/**
 * Contenu et progression des dimensions (Alpha / Oméga).
 *
 * Le contenu réel est déjà dans les fichiers de traduction :
 *  · `alpha.options.<dimension>_r<n>` : libellés des options d'un tour ;
 *  · `alpha.question<Dimension>R<n>` : question du tour ;
 *  · les VALEURS de scoring, elles, sont extraites dans
 *    `pathwayRoundValues.ts` (même ordre que les libellés).
 *
 * Progression : un score par tour est enregistré SUR LE PROFIL, avec les noms
 * de champs de l'application existante (`alpha_parole_round_1_score`…). Ce qui a
 * déjà été fait dans l'ancienne application est donc conservé, et il n'y a plus
 * de synchronisation implicite : l'écriture est explicite.
 */
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { ALPHA_ROUND_VALUES, OMEGA_ROUND_VALUES } from "./pathwayRoundValues";
import type { UserProfile } from "./types";

export type ContentPathway = "alpha" | "omega";

export const ROUNDS_PER_DIMENSION = 4;
/** Nombre maximal de réponses sélectionnables (comme dans l'application existante). */
export const MAX_SELECTIONS = 3;

const VALUES: Record<ContentPathway, Record<string, number[]>> = {
  alpha: ALPHA_ROUND_VALUES,
  omega: OMEGA_ROUND_VALUES,
};

/** Valeurs de scoring d'un tour, ou `null` si ce contenu n'existe pas. */
export function roundValues(
  pathway: ContentPathway,
  dimension: string,
  round: number,
): number[] | null {
  return VALUES[pathway]?.[`${dimension}_r${round}`] ?? null;
}

/** Ce contenu est-il disponible (porté depuis l'application existante) ? */
export function hasContent(pathway: ContentPathway, dimension: string): boolean {
  return roundValues(pathway, dimension, 1) !== null;
}

/** Nom du champ de progression, identique à l'application existante. */
export function progressField(
  pathway: ContentPathway,
  dimension: string,
  round: number,
): string {
  return `${pathway}_${dimension}_round_${round}_score`;
}

/** Score enregistré pour un tour, ou `null` s'il n'a pas été fait. */
export function roundScore(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
  dimension: string,
  round: number,
): number | null {
  if (!profile) return null;
  const value = (profile as Record<string, unknown>)[
    progressField(pathway, dimension, round)
  ];
  return typeof value === "number" ? value : null;
}

/** Un tour est ouvert si c'est le premier, ou si le précédent est terminé. */
export function isRoundUnlocked(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
  dimension: string,
  round: number,
): boolean {
  if (round <= 1) return true;
  return roundScore(profile, pathway, dimension, round - 1) !== null;
}

/** Score cumulé d'une dimension (tours terminés). */
export function dimensionScore(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
  dimension: string,
): number {
  let total = 0;
  for (let round = 1; round <= ROUNDS_PER_DIMENSION; round += 1) {
    total += roundScore(profile, pathway, dimension, round) ?? 0;
  }
  return total;
}

/** Nombre de tours terminés dans une dimension. */
export function completedRounds(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
  dimension: string,
): number {
  let count = 0;
  for (let round = 1; round <= ROUNDS_PER_DIMENSION; round += 1) {
    if (roundScore(profile, pathway, dimension, round) !== null) count += 1;
  }
  return count;
}

/**
 * Enregistre le score d'un tour sur le profil de l'utilisateur.
 * Écriture EXPLICITE et ciblée : un seul champ, avec le nom historique.
 */
export async function saveRoundScore(params: {
  uid: string;
  pathway: ContentPathway;
  dimension: string;
  round: number;
  score: number;
}): Promise<void> {
  await setDoc(
    doc(db, "users", params.uid),
    {
      [progressField(params.pathway, params.dimension, params.round)]:
        params.score,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
