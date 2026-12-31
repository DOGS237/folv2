/**
 * Nouveau questionnaire d'évaluation (BIO et ZOÉ).
 *
 * Source : `Questionnaires/Quiz Bio (1).docx` — « Questionnaire de développement
 * personnel et d'équilibre de vie » (même version pour les parcours BIO et ZOÉ).
 *
 * 10 thèmes × 4 sous-dimensions (Pensées / Motivation / Actions / Émotions)
 * × 5 questions. Chaque question a 4 réponses :
 *   Oui = 3 · Parfois / Incertain = 2 · Pas vraiment = 1 · Non = 0
 * → score de 0 à 15 par sous-dimension (= un « tour » de la dimension).
 *
 * Les questions portent, sauf indication contraire, sur la semaine écoulée.
 * Le texte des questions est en français (langue du document source).
 *
 * Correspondance thème du document → dimension du parcours :
 *   1 croyance → parole · 2 prière → priere · 3 émotions → emotion/emotions
 *   4 social → social · 5 corps → corps · 6 intellectuel → psychique/cognitif
 *   7 environnement → environnement · 8 famille → famille
 *   9 finances → finances/finance · 10 travail → travail
 */

export interface QuizRound {
  /** Sous-dimension du document (ex. « Pensées et croyance »). */
  title: string;
  questions: string[];
}

export interface QuizTheme {
  /** Thème du document (ex. « Connaissance de soi, croyance »). */
  title: string;
  rounds: QuizRound[];
}

export interface QuizAnswerOption {
  id: "yes" | "no" | "sometimes" | "notReally";
  label: string;
  labelEn: string;
  value: number;
}

/** Les 4 réponses possibles, dans l'ordre du document. */
export const QUIZ_ANSWER_OPTIONS: QuizAnswerOption[] = [
  { id: "yes", label: "Oui", labelEn: "Yes", value: 3 },
  { id: "no", label: "Non", labelEn: "No", value: 0 },
  { id: "sometimes", label: "Parfois / Incertain", labelEn: "Sometimes / Unsure", value: 2 },
  { id: "notReally", label: "Pas vraiment", labelEn: "Not really", value: 1 },
];

/** Score maximal d'un tour (5 questions × 3). */
export const QUIZ_MAX_ROUND_SCORE = 15;

/** Raison de la période évaluée (rappel affiché en tête du questionnaire). */
export const QUIZ_PERIOD_HINT_FR = "Sauf indication contraire, les questions portent sur la semaine écoulée.";
export const QUIZ_PERIOD_HINT_EN = "Unless stated otherwise, the questions refer to the past week.";

export type QuizPathway = "alpha" | "omega";

export const QUIZ_THEMES: QuizTheme[] = [
  {
    "title": "Connaissance de soi, croyance",
    "rounds": [
      {
        "title": "Pensées et croyance",
        "questions": [
          "As-tu pris le temps de réfléchir sur les valeurs de ta croyance ?",
          "As-tu approfondi la connaissance dans ta croyance ?",
          "As-tu réfléchi au sens que tu en donnes à ta vie ?",
          "As-tu pris le temps d’examiner tes convictions ?",
          "As-tu développé la compréhension de ta croyance ?"
        ]
      },
      {
        "title": "Motivation et croyance",
        "questions": [
          "As-tu été positif dans ta manière d’aborder la vie ?",
          "As-tu été engagé envers tes valeurs personnelles ?",
          "As-tu fait preuve d’authenticité dans tes choix ?",
          "As-tu agi avec équité et respect ?",
          "As-tu cherché à rester intègre dans tes comportements ?"
        ]
      },
      {
        "title": "Actions et croyance",
        "questions": [
          "As-tu posé des actions conformes à tes valeurs ?",
          "As-tu cherché à améliorer tes habitudes ?",
          "As-tu entrepris des actions constructives ?",
          "As-tu progressé dans tes objectifs personnels ?",
          "As-tu évalué les conséquences de tes actions ?"
        ]
      },
      {
        "title": "Émotions et croyance",
        "questions": [
          "As-tu entretenu des émotions positives ?",
          "As-tu développé une meilleure maîtrise de tes émotions ?",
          "As-tu amélioré ta relation avec toi-même ?",
          "As-tu réussi à renouveler ta motivation ?",
          "As-tu entretenu un état d’esprit constructif ?"
        ]
      }
    ]
  },
  {
    "title": "Réflexion personnelle et prière",
    "rounds": [
      {
        "title": "Pensées et prière",
        "questions": [
          "As-tu pris du temps pour réfléchir sur toi-même ?",
          "As-tu réfléchi à tes aspirations profondes ?",
          "As-tu pris du recul sur les événements de ta semaine ?",
          "As-tu analysé tes pensées et tes préoccupations ?",
          "As-tu développé ta capacité à prendre du recul ?"
        ]
      },
      {
        "title": "Motivation et prière",
        "questions": [
          "As-tu été motivé à consacrer du temps à la prière ?",
          "As-tu fait preuve de sincérité dans tes réflexions ?",
          "As-tu été régulier dans tes moments de réflexion ?",
          "As-tu eu de la confiance pendant tes moments de prière ?",
          "As-tu été cohérent avec tes convictions ?"
        ]
      },
      {
        "title": "Actions et prière",
        "questions": [
          "As-tu consacré du temps au recueillement ou à la prière ?",
          "As-tu identifié des aspects de tes prières à améliorer ?",
          "As-tu pris un temps de prière pour les autres ?",
          "As-tu eu un temps de prière avec autre personne ?",
          "As-tu développé de nouvelles habitudes positives dans la prière ?"
        ]
      },
      {
        "title": "Émotions et prière",
        "questions": [
          "As-tu ressenti un sentiment de sérénité ?",
          "As-tu entretenu un état émotionnel équilibré ?",
          "As-tu amélioré ta capacité à gérer tes émotions ?",
          "As-tu retrouvé ton équilibre dans la prière dans les moments difficiles ?",
          "As-tu cultivé un sentiment de paix intérieure dans la prière ?"
        ]
      }
    ]
  },
  {
    "title": "Émotions",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu cherché à mieux comprendre le fonctionnement de tes émotions ?",
          "As-tu réfléchi aux émotions positives que tu souhaites développer ?",
          "As-tu identifié les différentes émotions ressenties cette semaine ?",
          "As-tu repéré certaines sources de tes réactions émotionnelles ?",
          "As-tu identifié les personnes ou les situations qui influencent tes émotions ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu accepté de reconnaître tes émotions sans les nier ?",
          "As-tu cherché à exprimer tes émotions de manière constructive ?",
          "As-tu fait preuve de sincérité envers toi-même concernant tes ressentis ?",
          "As-tu essayé de réagir avec justesse dans les situations difficiles ?",
          "As-tu fait preuve de bienveillance envers toi-même et les autres ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu adopté des habitudes favorables à ton équilibre émotionnel ?",
          "As-tu fait attention à tes paroles lorsque tu étais sous le coup d’une émotion ?",
          "As-tu posé des actes positifs malgré une émotion difficile ?",
          "As-tu pris le temps d’écouter et de comprendre les autres ?",
          "As-tu utilisé des moyens adaptés pour retrouver ton calme ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu ressenti des émotions positives au cours de la semaine ?",
          "As-tu réussi à maintenir une certaine stabilité émotionnelle ?",
          "As-tu constaté une amélioration dans la gestion de tes émotions ?",
          "As-tu réussi à retrouver un état émotionnel plus serein après une difficulté ?",
          "As-tu identifié des changements dans ta manière de ressentir les choses ?"
        ]
      }
    ]
  },
  {
    "title": "Vie sociale et relations",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu cherché à mieux comprendre ton environnement social ?",
          "As-tu réfléchi à la qualité de tes relations avec les autres ?",
          "As-tu pris en compte différents points de vue ?",
          "As-tu identifié les relations qui contribuent positivement à ton évolution ?",
          "As-tu réfléchi à la place que tu occupes dans ta communauté ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu été disponible pour les personnes de ton entourage ?",
          "As-tu fait preuve d’ouverture envers les autres ?",
          "As-tu été sincère dans tes relations ?",
          "As-tu traité les autres avec équité et respect ?",
          "As-tu contribué à entretenir un climat de confiance ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu posé des actes positifs dans ton environnement social ?",
          "As-tu fait un effort pour améliorer une relation ?",
          "As-tu reconnu ou corrigé un comportement inadapté ?",
          "As-tu contribué à une activité collective ou communautaire ?",
          "As-tu pris le temps d’évaluer l’impact de tes actions sur les autres ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu éprouvé un sentiment positif dans tes relations sociales ?",
          "As-tu réussi à garder une certaine stabilité dans tes relations ?",
          "As-tu amélioré ta manière de vivre les relations avec les autres ?",
          "As-tu renoué le dialogue lorsque cela était nécessaire ?",
          "As-tu su adapter tes réactions dans les situations sociales délicates ?"
        ]
      }
    ]
  },
  {
    "title": "Corps et santé",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu appris ou approfondi quelque chose sur le fonctionnement de ton corps ?",
          "As-tu réfléchi aux moyens de prendre soin de ta santé ?",
          "As-tu pensé à adopter des habitudes favorables à ton bien-être physique ?",
          "As-tu réfléchi à la manière de protéger ton corps ?",
          "As-tu pensé à préserver ton corps de tout entité négative ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu accordé de l’importance à ta santé physique ?",
          "As-tu été régulier dans les efforts que tu consacres à ton bien-être ?",
          "As-tu fait des choix cohérents avec tes besoins physiques ?",
          "As-tu considéré tes limites corporelles ?",
          "As-tu adopté une attitude responsable envers ton corps ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu pratiqué une activité physique adaptée à tes capacités ?",
          "As-tu pris soin de ton hygiène et de ton apparence ?",
          "As-tu adopté des habitudes alimentaires favorables à ta santé ?",
          "As-tu accordé le temps nécessaire au repos et au sommeil ?",
          "As-tu entrepris une action concrète favorable à ta santé ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu eu un rapport globalement positif avec ton corps ?",
          "As-tu été attentif aux signaux de fatigue ou d’inconfort ?",
          "As-tu constaté une amélioration de ton bien-être physique ?",
          "As-tu réussi à mieux accepter ton corps et ses limites ?",
          "As-tu ressenti davantage de vitalité au cours de la semaine ?"
        ]
      }
    ]
  },
  {
    "title": "Développement intellectuel et mental",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu approfondi tes connaissances sur un sujet qui t’intéresse ?",
          "As-tu réfléchi à la manière de stimuler tes capacités intellectuelles ?",
          "As-tu utilisé ton esprit critique pour examiner une information ?",
          "As-tu consacré du temps à apprendre ou à développer une compétence ?",
          "As-tu réfléchi à la manière dont tes connaissances peuvent être utiles ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu été motivé à apprendre de nouvelles choses ?",
          "As-tu fait preuve de curiosité intellectuelle ?",
          "As-tu reconnu tes erreurs ou les limites de tes connaissances ?",
          "As-tu cherché à prendre des décisions réfléchies ?",
          "As-tu entretenu une attitude ouverte face aux idées nouvelles ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu réalisé une activité qui stimule tes capacités intellectuelles ?",
          "As-tu pris soin de ton équilibre mental ?",
          "As-tu vérifié les informations avant de les partager ou de les utiliser ?",
          "As-tu progressé dans l’apprentissage d’une compétence ?",
          "As-tu préservé des moments de repos mental ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu ressenti de la satisfaction dans tes apprentissages ?",
          "As-tu réussi à garder ton calme face à une difficulté intellectuelle ?",
          "As-tu gagné en confiance dans tes capacités ?",
          "As-tu retrouvé de la motivation après un obstacle ?",
          "As-tu ressenti un intérêt renouvelé pour l’apprentissage ?"
        ]
      }
    ]
  },
  {
    "title": "Environnement et cadre de vie",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu mieux compris le fonctionnement de ton environnement ?",
          "As-tu réfléchi aux moyens de prendre soin de ton cadre de vie ?",
          "As-tu pensé à protéger les ressources qui t’entourent ?",
          "As-tu identifié des améliorations possibles dans ton environnement ?",
          "As-tu réfléchi à la manière de préserver ton cadre de vie ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu été attentif à la propreté de ton environnement ?",
          "As-tu été engagé dans la préservation de ton cadre de vie ?",
          "As-tu fait preuve de responsabilité dans l’utilisation des ressources ?",
          "As-tu respecté les espaces et les biens communs ?",
          "As-tu encouragé des comportements respectueux de l’environnement ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu posé des actes positifs pour ton environnement ?",
          "As-tu contribué à garder ton espace de vie propre et organisé ?",
          "As-tu évité le gaspillage lorsque cela était possible ?",
          "As-tu pris soin des espaces ou des biens communs ?",
          "As-tu entrepris une action pour améliorer ou préserver ton cadre de vie ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu ressenti du bien-être dans ton environnement quotidien ?",
          "As-tu été satisfait de l’état de ton cadre de vie ?",
          "As-tu ressenti l’envie d’améliorer ton environnement ?",
          "As-tu retrouvé un sentiment de confort après avoir organisé ton espace ?",
          "As-tu développé un attachement positif à ton environnement ?"
        ]
      }
    ]
  },
  {
    "title": "Famille",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu réfléchi à la place de la famille dans ta vie ?",
          "As-tu pensé aux besoins des membres de ta famille ?",
          "As-tu réfléchi à la manière de contribuer au bien-être familial ?",
          "As-tu identifié des aspects de la vie familiale à améliorer ?",
          "As-tu pensé aux moyens de renforcer les liens familiaux ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu été disponible pour les membres de ta famille ?",
          "As-tu manifesté ton engagement envers ta famille ?",
          "As-tu fait preuve de sincérité dans tes échanges familiaux ?",
          "As-tu traité chaque membre de ta famille avec respect et équité ?",
          "As-tu contribué à préserver la confiance au sein de ta famille ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu posé des actes positifs dans ta famille ?",
          "As-tu pris du temps pour un membre de ta famille ?",
          "As-tu apporté ton aide lorsqu’elle était nécessaire ?",
          "As-tu contribué à résoudre ou apaiser un désaccord ?",
          "As-tu entrepris une action pour améliorer la vie familiale ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu ressenti des émotions positives dans tes relations familiales ?",
          "As-tu réussi à garder ton calme lors des désaccords ?",
          "As-tu amélioré ta manière de communiquer avec ta famille ?",
          "As-tu exprimé ton affection ou ta reconnaissance ?",
          "As-tu ressenti un sentiment de soutien ou d’appartenance familiale ?"
        ]
      }
    ]
  },
  {
    "title": "Finances personnelles",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu réfléchi à ta situation financière actuelle ?",
          "As-tu pris le temps de suivre tes dépenses ?",
          "As-tu identifié des moyens d’améliorer ta gestion financière ?",
          "As-tu réfléchi aux risques pouvant fragiliser tes finances ?",
          "As-tu pensé à des moyens de mieux préparer tes projets financiers ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu fait preuve de discipline dans la gestion de ton argent ?",
          "As-tu été engagé dans le suivi de tes objectifs financiers ?",
          "As-tu été honnête avec toi-même concernant tes habitudes de dépense ?",
          "As-tu pris des décisions financières réfléchies et responsables ?",
          "As-tu évité les dépenses qui ne correspondaient pas à tes priorités ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu suivi ou mis à jour ton budget ?",
          "As-tu pris une décision pour mieux gérer tes dépenses ?",
          "As-tu évité une dépense inutile ou impulsive ?",
          "As-tu mis de côté une somme, même modeste, lorsque cela était possible ?",
          "As-tu entrepris une action pour améliorer ta situation financière ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu ressenti un certain contrôle sur ta situation financière ?",
          "As-tu réussi à limiter le stress lié à l’argent ?",
          "As-tu gagné en confiance dans ta gestion financière ?",
          "As-tu retrouvé de la sérénité après avoir organisé tes finances ?",
          "As-tu une vision plus claire de tes priorités financières ?"
        ]
      }
    ]
  },
  {
    "title": "Travail, études et projets",
    "rounds": [
      {
        "title": "Pensées et connaissances",
        "questions": [
          "As-tu réfléchi à l’utilité et au sens de ton travail ou de tes études ?",
          "As-tu identifié des aspects de ton activité à améliorer ?",
          "As-tu réfléchi aux moyens de développer tes compétences ?",
          "As-tu pensé à préserver la qualité de ton travail ou de tes projets ?",
          "As-tu identifié les priorités à traiter dans ton activité ?"
        ]
      },
      {
        "title": "Motivation et attitudes",
        "questions": [
          "As-tu abordé ton travail ou tes études avec une attitude constructive ?",
          "As-tu été engagé dans les tâches et responsabilités qui te sont confiées ?",
          "As-tu fait preuve d’honnêteté dans ton activité ?",
          "As-tu agi avec équité et respect envers tes collaborateurs ou collègues ?",
          "As-tu fait preuve de rigueur et de professionnalisme ?"
        ]
      },
      {
        "title": "Actions et comportements",
        "questions": [
          "As-tu accompli les tâches importantes prévues ?",
          "As-tu pris soin de la qualité de ton travail ?",
          "As-tu amélioré une méthode ou une façon de travailler ?",
          "As-tu respecté tes engagements et tes délais dans la mesure du possible ?",
          "As-tu entrepris une action pour faire progresser un projet ou une compétence ?"
        ]
      },
      {
        "title": "Émotions et ressenti",
        "questions": [
          "As-tu ressenti de la satisfaction dans ton travail ou tes études ?",
          "As-tu réussi à gérer le stress lié à tes responsabilités ?",
          "As-tu retrouvé de la motivation face aux difficultés ?",
          "As-tu ressenti une évolution positive dans ton activité ?",
          "As-tu réussi à préserver un équilibre entre ton activité et ta vie personnelle ?"
        ]
      }
    ]
  }
];

/**
 * Thème du questionnaire rattaché à chaque dimension de parcours (index dans
 * `QUIZ_THEMES`). Les 5 dimensions Ωmega sans questionnaire (fruits, dons,
 * discipulat, témoignage, évaluation) n'ont pas d'entrée : leur écran annonce
 * l'absence de contenu, comme avant.
 */
const DIMENSION_THEME: Record<QuizPathway, Record<string, number>> = {
  alpha: {
    parole: 0,
    priere: 1,
    emotion: 2,
    social: 3,
    corps: 4,
    psychique: 5,
    environnement: 6,
    famille: 7,
    finances: 8,
    travail: 9,
  },
  omega: {
    parole: 0,
    priere: 1,
    emotions: 2,
    social: 3,
    corps: 4,
    cognitif: 5,
    environnement: 6,
    famille: 7,
    finance: 8,
    travail: 9,
  },
};

/** Thème du questionnaire pour une dimension, ou `null` s'il n'y en a pas. */
export function quizTheme(pathway: QuizPathway, dimension: string): QuizTheme | null {
  const index = DIMENSION_THEME[pathway]?.[dimension];
  if (index === undefined) return null;
  return QUIZ_THEMES[index] ?? null;
}

/** Sous-dimension (= « tour » 1 à 4) d'une dimension, ou `null`. */
export function quizRound(
  pathway: QuizPathway,
  dimension: string,
  round: number,
): QuizRound | null {
  if (round < 1 || round > 4) return null;
  return quizTheme(pathway, dimension)?.rounds[round - 1] ?? null;
}

/** Cette dimension a-t-elle un questionnaire ? */
export function hasQuizContent(pathway: QuizPathway, dimension: string): boolean {
  return quizTheme(pathway, dimension) !== null;
}
