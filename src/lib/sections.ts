/**
 * Sections du menu radial.
 *
 * Constat : dans l'application existante, Trésor / Coaching / Miroir /
 * Croissance / Tabernacle / α-Ω / Entraînement étaient des entrées de menu
 * **sans écran derrière** (aucune destination dans le code d'origine). Elles
 * sont donc construites ici, en n'utilisant QUE les données déjà présentes sur
 * le profil (progression Alpha/Oméga/enfant) : aucune collection, aucun champ
 * nouveau.
 */
import type { UserProfile } from "./types";
import { BIO_DIMENSIONS, ZOE_DIMENSIONS } from "./activities";
import {
  ROUNDS_PER_DIMENSION,
  completedRounds,
  dimensionScore,
  isRoundLockedThisWeek,
  roundCompletionDate,
  roundScore,
  type ContentPathway,
} from "./pathwayContent";
import {
  MINOR_ITEM_IDS,
  MINOR_ROUNDS,
  minorCompletedRounds,
} from "./minorContent";

export type RadialSectionId =
  | "tresor"
  | "coaching"
  | "miroir"
  | "croissance"
  | "tabernacle"
  | "biozoe"
  | "entrainement";

export interface RadialSection {
  id: RadialSectionId;
  titleKey: string;
  titleFallback: string;
  subtitleKey: string;
  subtitleFallback: string;
}

export const RADIAL_SECTIONS: Record<RadialSectionId, RadialSection> = {
  tresor: {
    id: "tresor",
    titleKey: "sections.tresor.title",
    titleFallback: "Trésor",
    subtitleKey: "sections.tresor.subtitle",
    subtitleFallback: "Tout ce que vous avez déjà accompli, réuni au même endroit.",
  },
  coaching: {
    id: "coaching",
    titleKey: "sections.coaching.title",
    titleFallback: "Coaching",
    subtitleKey: "sections.coaching.subtitle",
    subtitleFallback: "Des repères concrets pour avancer, semaine après semaine.",
  },
  miroir: {
    id: "miroir",
    titleKey: "sections.miroir.title",
    titleFallback: "Thérapie",
    subtitleKey: "sections.miroir.subtitle",
    subtitleFallback: "Un temps de retour sur soi, sans jugement.",
  },
  croissance: {
    id: "croissance",
    titleKey: "sections.croissance.title",
    titleFallback: "Croissance",
    subtitleKey: "sections.croissance.subtitle",
    subtitleFallback: "Votre progression dans le temps.",
  },
  tabernacle: {
    id: "tabernacle",
    titleKey: "sections.tabernacle.title",
    titleFallback: "Parcours",
    subtitleKey: "sections.tabernacle.subtitle",
    subtitleFallback: "Vos dimensions de travail.",
  },
  biozoe: {
    id: "biozoe",
    titleKey: "sections.biozoe.title",
    titleFallback: "α-Ω",
    subtitleKey: "sections.biozoe.subtitle",
    subtitleFallback: "Les deux parcours, côte à côte.",
  },
  entrainement: {
    id: "entrainement",
    titleKey: "sections.entrainement.title",
    titleFallback: "Entraînement",
    subtitleKey: "sections.entrainement.subtitle",
    subtitleFallback: "Reprendre un tour disponible, sans attendre.",
  },
};

/* ──────────────────────────── Statistiques ──────────────────────────────── */

export interface PathwayStats {
  pathway: ContentPathway;
  dimensions: number;
  roundsDone: number;
  roundsTotal: number;
  percent: number;
  points: number;
  weeklyDone: number;
}

/** Bornes de la semaine en cours. */
function weekBounds(): { start: Date; end: Date } {
  const now = new Date();
  const day = now.getDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  const start = new Date(now);
  start.setDate(now.getDate() - daysSinceMonday);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { start, end };
}

export function pathwayStats(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
): PathwayStats {
  const dimensions = pathway === "omega" ? ZOE_DIMENSIONS : BIO_DIMENSIONS;
  const { start, end } = weekBounds();
  let roundsDone = 0;
  let weeklyDone = 0;

  dimensions.forEach((dimension) => {
    roundsDone += completedRounds(profile, pathway, dimension.id);
    for (let round = 1; round <= ROUNDS_PER_DIMENSION; round += 1) {
      const date = roundCompletionDate(profile, pathway, dimension.id, round);
      if (date && date >= start && date < end) weeklyDone += 1;
    }
  });

  const roundsTotal = dimensions.length * ROUNDS_PER_DIMENSION;
  return {
    pathway,
    dimensions: dimensions.length,
    roundsDone,
    roundsTotal,
    percent:
      roundsTotal === 0 ? 0 : Math.round((roundsDone / roundsTotal) * 100),
    points: roundsDone * 10,
    weeklyDone,
  };
}

/** Progression du parcours enfant. */
export function minorStats(profile: UserProfile | null | undefined): {
  roundsDone: number;
  roundsTotal: number;
  percent: number;
} {
  const roundsDone = MINOR_ITEM_IDS.reduce(
    (total, itemId) => total + minorCompletedRounds(profile, itemId),
    0,
  );
  const roundsTotal = MINOR_ITEM_IDS.length * MINOR_ROUNDS;
  return {
    roundsDone,
    roundsTotal,
    percent: roundsTotal === 0 ? 0 : Math.round((roundsDone / roundsTotal) * 100),
  };
}

export interface Badge {
  id: string;
  label: string;
  earned: boolean;
}

/** Récompenses dérivées de la progression (aucun stockage). */
export function earnedBadges(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
): Badge[] {
  const dimensions = pathway === "omega" ? ZOE_DIMENSIONS : BIO_DIMENSIONS;
  const stats = pathwayStats(profile, pathway);
  const firstRound = stats.roundsDone >= 1;
  const oneDimension = dimensions.some(
    (dimension) =>
      completedRounds(profile, pathway, dimension.id) === ROUNDS_PER_DIMENSION,
  );
  const half = stats.percent >= 50;
  const positive = dimensions.some((dimension) => {
    const score = dimensionScore(profile, pathway, dimension.id);
    return completedRounds(profile, pathway, dimension.id) > 0 && score > 0;
  });

  return [
    { id: "first", label: "Premier pas", earned: firstRound },
    { id: "positive", label: "Premier score positif", earned: positive },
    { id: "dimension", label: "Une dimension terminée", earned: oneDimension },
    { id: "half", label: "Parcours à 50 %", earned: half },
  ];
}

export interface DimensionProgressRow {
  id: string;
  label: string;
  done: number;
  percent: number;
  score: number;
  availableRound: number | null;
}

/** Détail par dimension, avec le prochain tour réellement disponible. */
export function dimensionRows(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
): DimensionProgressRow[] {
  const dimensions = pathway === "omega" ? ZOE_DIMENSIONS : BIO_DIMENSIONS;
  return dimensions.map((dimension) => {
    let availableRound: number | null = null;
    for (let round = 1; round <= ROUNDS_PER_DIMENSION; round += 1) {
      const done = roundScore(profile, pathway, dimension.id, round) !== null;
      const lockedWeek = isRoundLockedThisWeek(
        profile,
        pathway,
        dimension.id,
        round,
      );
      if (!done && !lockedWeek) {
        availableRound = round;
        break;
      }
    }
    const done = completedRounds(profile, pathway, dimension.id);
    return {
      id: dimension.id,
      label: dimension.label,
      done,
      percent: Math.round((done / ROUNDS_PER_DIMENSION) * 100),
      score: dimensionScore(profile, pathway, dimension.id),
      availableRound,
    };
  });
}

/** Conseils de coaching, choisis selon le parcours et l'avancement. */
export interface CoachingTip {
  id: string;
  title: string;
  body: string;
}

export function coachingTips(
  profile: UserProfile | null | undefined,
  pathway: ContentPathway,
): CoachingTip[] {
  const stats = pathwayStats(profile, pathway);
  const tips: CoachingTip[] = [];

  if (stats.roundsDone === 0) {
    tips.push({
      id: "start",
      title: "Commencez par un seul tour",
      body: "Choisissez la dimension qui vous parle le plus aujourd'hui et faites un seul tour. Un tour suffit pour créer l'élan ; inutile de tout aborder la première semaine.",
    });
  }
  if (stats.weeklyDone === 0 && stats.roundsDone > 0) {
    tips.push({
      id: "weekly",
      title: "Reprenez un tour cette semaine",
      body: "Chaque dimension se rouvre le lundi. Un tour par semaine suffit : c'est la régularité, pas la quantité, qui fait la différence.",
    });
  }
  if (stats.percent > 0 && stats.percent < 50) {
    tips.push({
      id: "focus",
      title: "Une dimension à la fois",
      body: "Terminez une dimension avant d'en ouvrir une autre : les quatre tours d'une même dimension se répondent et s'éclairent mutuellement.",
    });
  }
  if (stats.percent >= 50) {
    tips.push({
      id: "depth",
      title: "Approfondissez les scores",
      body: "Vous avez dépassé la moitié du parcours. Revenez sur les dimensions où le score cumulé est le plus faible : ce sont celles qui demandent le plus d'attention.",
    });
  }
  tips.push({
    id: "rhythm",
    title: "Le bon rythme",
    body: "Un tour par jour suffit. Le questionnaire est minuté : répondre vite et sincèrement vaut mieux que de chercher la « bonne » réponse.",
  });
  return tips;
}

/** Questions de retour sur soi (affichage seul, rien n'est enregistré). */
export const REFLECTION_PROMPTS = [
  "Qu'est-ce qui m'a donné de l'énergie cette semaine ?",
  "Qu'est-ce qui m'a coûté, et pourquoi ?",
  "Quelle petite action puis-je faire demain pour avancer ?",
  "De quoi suis-je reconnaissant, aujourd'hui ?",
];
