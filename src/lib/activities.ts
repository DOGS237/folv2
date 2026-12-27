/**
 * Définition des activités des trois parcours.
 *
 * Les identifiants et les libellés reprennent ceux de l'application existante,
 * afin que les testeurs retrouvent exactement les mêmes entrées. Les contenus
 * détaillés de chaque dimension (leçons, quiz, progression) arrivent en phase 5.
 */
import {
  Activity,
  BookOpen,
  Brain,
  Briefcase,
  Church,
  Clapperboard,
  ClipboardCheck,
  Coins,
  Compass,
  Dna,
  Flame,
  Focus,
  Gem,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Hexagon,
  Home,
  Leaf,
  MessageCircleHeart,
  MessageSquare,
  Quote,
  Smile,
  Sparkles,
  Sprout,
  TrendingUp,
  UserCircle,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface Dimension {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Classe Tailwind de couleur du texte (parité avec l'ancien écran). */
  color: string;
}

export type Pathway = "bio" | "zoe" | "minor";

/** Parcours Bio — dix dimensions. */
export const BIO_DIMENSIONS: Dimension[] = [
  {
    id: "parole",
    label: "PAROLE",
    description:
      "Méditation des enseignements fondamentaux pour guider concrètement vos pas quotidiens.",
    icon: BookOpen,
    color: "text-slate-800",
  },
  {
    id: "priere",
    label: "PRIÈRE",
    description:
      "Moments d'alignement avec Dieu, silence profond et affermissement de la conscience.",
    icon: Flame,
    color: "text-rose-500",
  },
  {
    id: "emotion",
    label: "ÉMOTION",
    description:
      "Sagesse affective, paix de l'âme et canalisation constructive des sentiments.",
    icon: Heart,
    color: "text-pink-500",
  },
  {
    id: "environnement",
    label: "ENVIRONNEMENT",
    description:
      "Respect et célébration de la Création, vie saine dans un cadre épanouissant.",
    icon: Leaf,
    color: "text-emerald-600",
  },
  {
    id: "social",
    label: "SOCIAL",
    description:
      "Communion fraternelle authentique, amitiés solides et soutien dynamique mutuel.",
    icon: Users,
    color: "text-indigo-500",
  },
  {
    id: "psychique",
    label: "PSYCHIQUE",
    description:
      "Équilibre mental, stimulation intellectuelle saine et clarté de pensée constante.",
    icon: Brain,
    color: "text-violet-600",
  },
  {
    id: "corps",
    label: "CORPS",
    description:
      "Respect de votre temple corporel : nutrition vivante, régénération et vitalité.",
    icon: Activity,
    color: "text-cyan-600",
  },
  {
    id: "famille",
    label: "FAMILLE",
    description:
      "Foyer paisible, complicité conjugale et complicité intergénérationnelle durable.",
    icon: Home,
    color: "text-amber-600",
  },
  {
    id: "travail",
    label: "TRAVAIL",
    description:
      "Application professionnelle intègre, rigueur dans l'excellence du labeur et projets fiers.",
    icon: Briefcase,
    color: "text-slate-600",
  },
  {
    id: "finances",
    label: "FINANCES",
    description:
      "Gérance financière exemplaire, autosuffisance propice à la générosité matérielle.",
    icon: Wallet,
    color: "text-emerald-700",
  },
];

/** Parcours Zoé — dix dimensions. */
export const ZOE_DIMENSIONS: Dimension[] = [
  {
    id: "parole",
    label: "PAROLE",
    description:
      "Méditation des enseignements et de la parole inspirée pour éclairer votre marche.",
    icon: MessageSquare,
    color: "text-slate-800",
  },
  {
    id: "priere",
    label: "PRIÈRE",
    description:
      "Temps d'intimité spirituelle, de méditation et de communion pour élever votre âme.",
    icon: Flame,
    color: "text-rose-500",
  },
  {
    id: "cognitif",
    label: "COGNITIF",
    description:
      "Développement intellectuel, sagesse, réflexion et stimulation mentale active.",
    icon: Brain,
    color: "text-violet-600",
  },
  {
    id: "social",
    label: "SOCIAL",
    description:
      "Qualité de vos interactions avec autrui, dynamique de groupe et impact communautaire.",
    icon: Users,
    color: "text-indigo-500",
  },
  {
    id: "corps",
    label: "CORPS",
    description:
      "Soin de votre temple corporel : nutrition saine, repos réparateur et vitalité.",
    icon: HeartPulse,
    color: "text-cyan-600",
  },
  {
    id: "environnement",
    label: "ENVIRONNEMENT",
    description:
      "Harmonie avec votre environnement de vie, la nature, et l'intendance de la création.",
    icon: Leaf,
    color: "text-emerald-600",
  },
  {
    id: "famille",
    label: "FAMILLE",
    description:
      "Solidité des liens intergénérationnels, amour conjugal et foyer bienveillant.",
    icon: Home,
    color: "text-amber-600",
  },
  {
    id: "finance",
    label: "FINANCE",
    description:
      "Gestion financière responsable, intégrité économique et élan de générosité.",
    icon: Coins,
    color: "text-emerald-700",
  },
  {
    id: "travail",
    label: "TRAVAIL",
    description:
      "Réalisation professionnelle accomplie et rigueur éthique dans vos projets secondaires.",
    icon: Briefcase,
    color: "text-slate-600",
  },
  {
    id: "emotions",
    label: "ÉMOTIONS",
    description:
      "Contrôle affectif constructif, intelligence émotionnelle et sérénité intérieure.",
    icon: Smile,
    color: "text-pink-500",
  },
  // Ces cinq dimensions existent dans l'application d'origine (menu Oméga à
  // 15 dimensions) mais n'y ont pas de questionnaire : leur écran l'annonce.
  {
    id: "fruits",
    label: "FRUITS",
    description:
      "Expression de l'intégrité morale, de la grâce, de la douceur et du sang-froid.",
    icon: Sprout,
    color: "text-green-600",
  },
  {
    id: "dons",
    label: "DONS",
    description:
      "Développement de vos talents personnels et mise à profit bénévole pour autrui.",
    icon: Gift,
    color: "text-amber-600",
  },
  {
    id: "discipulat",
    label: "DISCIPULAT",
    description:
      "Parcours d'apprentissage guidé et transmission intègre du savoir.",
    icon: GraduationCap,
    color: "text-indigo-500",
  },
  {
    id: "temoignage",
    label: "TÉMOIGNAGE",
    description:
      "Partage inspirant d'anecdotes édifiantes et parcours de transformation vécus.",
    icon: Quote,
    color: "text-rose-500",
  },
  {
    id: "evaluation",
    label: "ÉVALUATION",
    description:
      "Examen personnel rigoureux des forces de l'être et stratégies d'évolution.",
    icon: ClipboardCheck,
    color: "text-cyan-600",
  },
];

/** Parcours enfant — activités simplifiées. */
export const MINOR_ACTIVITIES: Dimension[] = [
  {
    id: "debut",
    label: "DÉBUT",
    description: "Le premier pas : découvre ton espace et tes objectifs.",
    icon: Smile,
    color: "text-amber-500",
  },
  {
    id: "soins",
    label: "SOINS",
    description: "Ton bien-être : corps, repos et bonnes habitudes.",
    icon: HeartPulse,
    color: "text-pink-500",
  },
  {
    id: "provisions",
    label: "PROVISIONS",
    description: "Les histoires et enseignements de la semaine.",
    icon: BookOpen,
    color: "text-indigo-500",
  },
  {
    id: "parcours",
    label: "PARCOURS",
    description: "Ton chemin d'apprentissage, étape par étape.",
    icon: Church,
    color: "text-yellow-600",
  },
  {
    id: "cinema",
    label: "CINÉ FOL",
    description: "Les vidéos de la famille.",
    icon: Clapperboard,
    color: "text-orange-500",
  },
  {
    id: "tresors",
    label: "TRÉSORS",
    description: "Ce que tu as déjà découvert et gagné.",
    icon: Gem,
    color: "text-emerald-500",
  },
  {
    id: "entrainement",
    label: "ENTRAÎNEMENT",
    description: "Petits défis du quotidien.",
    icon: Hexagon,
    color: "text-purple-500",
  },
  {
    id: "omega",
    label: "OMÉGA",
    description: "Un espace pour grandir en douceur.",
    icon: Sparkles,
    color: "text-gold-500",
  },
];

/** Élément du menu radial. */
export interface RadialEntry {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  onSelect: () => void;
  /** Grisé et non cliquable, comme dans l'ancien menu. */
  disabled?: boolean;
  /** Pastille de notification (messages non lus), affichée sur l'icône. */
  badge?: number;
}

export const ICONS = {
  UserCircle,
  Church,
  BookOpen,
  Hexagon,
  Users,
  MessageCircleHeart,
  Compass,
  Sparkles,
  Dna,
  Gem,
  Clapperboard,
  HeartPulse,
  Focus,
  TrendingUp,
  MessageSquare,
  Smile,
};
