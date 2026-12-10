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

/* ───────────────────── Verrou hebdomadaire par dimension ─────────────────── */

/**
 * Dates d'observation par dimension (`minor_quiz_completion_dates`).
 * Même nom de champ que la clé locale de l'application existante, donc les
 * dates déjà synchronisées restent exploitables.
 */
export type MinorCompletionDates = Record<string, string>;

export function minorCompletionDates(
  profile: UserProfile | null | undefined,
): MinorCompletionDates {
  const raw = (profile as Record<string, unknown> | null)?.[
    "minor_quiz_completion_dates"
  ];
  return raw && typeof raw === "object"
    ? (raw as MinorCompletionDates)
    : {};
}

/** Lundi 00:00 de la semaine en cours. */
function currentWeekStart(): Date {
  const now = new Date();
  const day = now.getDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setDate(now.getDate() - daysSinceMonday);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

/**
 * Une dimension observée CETTE SEMAINE est verrouillée jusqu'au lundi suivant
 * (règle de l'application d'origine : une observation par dimension et par
 * semaine).
 */
export function isMinorLockedThisWeek(
  profile: UserProfile | null | undefined,
  itemId: string,
): boolean {
  const iso = minorCompletionDates(profile)?.[itemId];
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return date >= currentWeekStart();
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

  const dates = minorCompletionDates(params.profile);

  await setDoc(
    doc(db, "users", params.uid),
    {
      minor_completed_rounds: { ...current, [params.itemId]: itemRounds },
      // Verrou hebdomadaire : la dimension devient « faite cette semaine ».
      minor_quiz_completion_dates: {
        ...dates,
        [params.itemId]: new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
