/**
 * Ciné FOL : catalogue vidéo repris de l'application existante.
 *
 * Mêmes vidéos, mêmes identifiants YouTube, mêmes catégories. La galerie
 * s'ouvre depuis l'entrée « Ciné FOL » du menu (active quand au moins un tour a
 * été terminé, comme dans l'application d'origine).
 */
export interface CineVideo {
  id: string;
  title: string;
  category: string;
  description: string;
  duration: string;
  youtubeId: string;
}

/** Catalogue adultes (parcours Bio et Zoé). */
export const ADULT_VIDEOS: CineVideo[] = [
  {
    id: "v1",
    title: "Le Tabernacle Céleste : Voyage Spirituel",
    category: "Méditation α",
    description:
      "Un voyage contemplatif guidé à travers les symboles sacrés du Tabernacle pour élever l'esprit et trouver la paix divine.",
    duration: "12:45",
    youtubeId: "Wp0_20jS93c",
  },
  {
    id: "v2",
    title: "Fréquence Ωmega : Guérison & Sagesse",
    category: "Fréquence Ω",
    description:
      "Fréquence de relaxation profonde de 432 Hz combinée à des paysages cosmiques pour aligner le cœur.",
    duration: "18:20",
    youtubeId: "77ZozI0rw7w",
  },
  {
    id: "v3",
    title: "Provisions Célestes : Méditer la Parole",
    category: "Provisions",
    description:
      "Une lecture paisible accompagnée de harpe des versets d'encouragement et de foi pour renouveler vos forces.",
    duration: "15:00",
    youtubeId: "v_VvgaM9YlM",
  },
  {
    id: "v4",
    title: "Zia - Symphonie de la Source de Vie",
    category: "Zia Ambience",
    description:
      "Une musique ambiante céleste composée par Zia pour accompagner vos séances de respiration et de prière.",
    duration: "25:30",
    youtubeId: "f02mOEt11gI",
  },
];

/** Catalogue enfant. */
export const MINOR_VIDEOS: CineVideo[] = [
  {
    id: "k1",
    title: "L'Arche de Noé - Récit pour Enfants",
    category: "Histoires",
    description:
      "Une magnifique histoire animée et douce racontant l'obéissance de Noé et la promesse de l'arc-en-ciel.",
    duration: "08:15",
    youtubeId: "bO97wD8mP9w",
  },
  {
    id: "k2",
    title: "Berceuse des Anges - Sommeil Paisible",
    category: "Sommeil",
    description:
      "Une douce mélodie instrumentale céleste avec des étoiles scintillantes pour guider les tout-petits vers un sommeil paisible.",
    duration: "20:00",
    youtubeId: "M10X5L2pU8k",
  },
  {
    id: "k3",
    title: "Jardin de Paix de Zia - Relaxation",
    category: "Détente",
    description:
      "Des animaux mignons de la forêt et une musique douce pour apprendre à respirer calmement avec Zia.",
    duration: "10:30",
    youtubeId: "5HREQD_rrcw",
  },
];

/** Adresse d'intégration d'une vidéo. */
export function youtubeEmbedUrl(youtubeId: string): string {
  return `https://www.youtube.com/embed/${youtubeId}?rel=0&modestbranding=1`;
}

/** Adresse publique (si l'intégration est bloquée). */
export function youtubeWatchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}
