/**
 * Activités enfant.
 *
 * Contenu repris des traductions (`minor.items`, `minor.descriptions`,
 * `minor.questions`) : 8 dimensions, chacune avec une question d'observation et
 * ses réponses possibles. Un tour = une observation enregistrée ; quatre tours
 * par dimension, comme dans l'application existante.
 *
 * Progression : enregistrée sur le PROFIL dans le champ `minor_completed_rounds`
 * (nom historique, donc progression conservée), au format
 * `{ <dimension>: { 1: true, 2: false, ... } }`. Écriture explicite, jamais
 * issue d'une synchronisation locale.
 */
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { UserProfile } from "./types";

export const MINOR_ROUNDS = 4;

/** Dimensions du parcours enfant (identifiants de l'application existante). */
export const MINOR_ITEM_IDS = [
  "motricite_generale",
  "motricite_fine",
  "cognitif",
  "affection",
  "corporel",
  "social",
  "environnement",
  "paroles",
] as const;

export type MinorItemId = (typeof MINOR_ITEM_IDS)[number];

type CompletedRounds = Record<string, Record<string, boolean>>;

/** Progression brute enregistrée sur le profil. */
function completedMap(
  profile: UserProfile | null | undefined,
): CompletedRounds {
  const raw = (profile as Record<string, unknown> | null)?.[
    "minor_completed_rounds"
  ];
  return raw && typeof raw === "object" ? (raw as CompletedRounds) : {};
}

/** Nombre de tours terminés pour une dimension. */
export function minorCompletedRounds(
  profile: UserProfile | null | undefined,
  itemId: string,
): number {
  const rounds = completedMap(profile)[itemId];
  if (!rounds) return 0;
  let count = 0;
  for (let round = 1; round <= MINOR_ROUNDS; round += 1) {
    if (rounds[String(round)] === true) count += 1;
  }
  return count;
}

/** Prochain tour à renseigner (1 à 4), ou `null` si tout est fait. */
export function nextMinorRound(
  profile: UserProfile | null | undefined,
  itemId: string,
): number | null {
  const completed = minorCompletedRounds(profile, itemId);
  return completed >= MINOR_ROUNDS ? null : completed + 1;
}

/** Enregistre une observation : marque le prochain tour comme terminé. */
export async function completeMinorRound(params: {
  uid: string;
  profile: UserProfile | null | undefined;
  itemId: string;
  round: number;
}): Promise<void> {
  const current = completedMap(params.profile);
  const itemRounds: Record<string, boolean> = {
    ...(current[params.itemId] ?? {}),
  };
  itemRounds[String(params.round)] = true;

  await setDoc(
    doc(db, "users", params.uid),
    {
      minor_completed_rounds: { ...current, [params.itemId]: itemRounds },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
