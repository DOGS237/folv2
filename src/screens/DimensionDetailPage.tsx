import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, ChevronRight, Lock, Loader2 } from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { BIO_DIMENSIONS, ZOE_DIMENSIONS } from "../lib/activities";
import {
  ROUNDS_PER_DIMENSION,
  completedRounds,
  hasContent,
  isRoundLockedThisWeek,
  isRoundUnlocked,
  roundScore,
  saveRoundScore,
  type ContentPathway,
} from "../lib/pathwayContent";
import {
  QUIZ_ANSWER_OPTIONS,
  QUIZ_MAX_ROUND_SCORE,
  QUIZ_PERIOD_HINT_EN,
  QUIZ_PERIOD_HINT_FR,
  quizTheme,
} from "../lib/quizContent";
import { cn } from "../lib/utils";

/**
 * Détail d'une dimension : ses quatre tours et le questionnaire d'un tour.
 *
 * Nouveau questionnaire (`quizContent.ts`, identique pour BIO et ZOÉ) :
 * 4 sous-dimensions par thème (« tours » 1 à 4) × 5 questions, chacune avec
 * 4 réponses (Oui / Non / Parfois-Incertain / Pas vraiment).
 * Score du tour = somme des valeurs (Oui=3, Parfois=2, Pas vraiment=1, Non=0)
 * → 0 à 15. La progression est enregistrée sur le profil avec les mêmes noms
 * de champs que l'application existante, donc conservée.
 */
export function DimensionDetailPage() {
  const { t, i18n } = useTranslation();
  const { back, depth, params } = useRouter();
  const { uid, profile } = useSession();

  const pathway = (params.pathway === "omega" ? "omega" : "alpha") as ContentPathway;
  const dimensionId = params.dimension || "";

  const dimension = useMemo(() => {
    const list = pathway === "omega" ? ZOE_DIMENSIONS : BIO_DIMENSIONS;
    return list.find((entry) => entry.id === dimensionId) ?? null;
  }, [pathway, dimensionId]);

  const theme = useMemo(() => quizTheme(pathway, dimensionId), [pathway, dimensionId]);

  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  /** Une réponse par question du tour : valeur de l'option choisie, ou null. */
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contentAvailable = hasContent(pathway, dimensionId);
  const done = completedRounds(profile, pathway, dimensionId);

  const activeRound =
    selectedRound !== null ? theme?.rounds[selectedRound - 1] ?? null : null;
  const questions = activeRound?.questions ?? [];
  const answeredCount = answers.filter((value) => value !== null).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  const openRound = (round: number) => {
    setSelectedRound(round);
    setAnswers(
      Array.from(
        { length: theme?.rounds[round - 1]?.questions.length ?? 0 },
        () => null,
      ),
    );
    setError(null);
  };

  const closeRound = () => {
    setSelectedRound(null);
    setAnswers([]);
  };

  const answerQuestion = (questionIndex: number, value: number) => {
    setAnswers((current) =>
      current.map((entry, index) => (index === questionIndex ? value : entry)),
    );
  };

  const submitRound = async () => {
    if (!uid || selectedRound === null || !allAnswered || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const score = answers.reduce<number>(
        (total, value) => total + (value ?? 0),
        0,
      );
      await saveRoundScore({
        uid,
        profile,
        pathway,
        dimension: dimensionId,
        round: selectedRound,
        score,
      });
      closeRound();
    } catch (saveError) {
      console.error("Enregistrement du tour impossible:", saveError);
      setError(
        t(
          "pathway.saveFailed",
          "Enregistrement impossible. Vérifiez votre connexion puis réessayez.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const Icon = dimension?.icon;
  const isEnglish = i18n.language?.startsWith("en");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="mx-auto w-full max-w-lg px-5 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            disabled={depth <= 1}
            className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-40"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 shadow-sm">
            {pathway === "omega" ? "Ωmega" : "αlpha"}
          </span>
        </div>

        <div className="mt-5 flex items-start gap-3">
          {Icon && (
            <span
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm",
                dimension?.color,
              )}
            >
              <Icon size={24} strokeWidth={1.7} />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-2xl font-display font-medium text-slate-900">
              {theme?.title || dimension?.label || dimensionId}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {dimension?.description || ""}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
          {t("pathway.progress", "{{done}} / {{total}} tours", {
            done,
            total: ROUNDS_PER_DIMENSION,
          })}
        </p>

        {!contentAvailable ? (
          <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            {t(
              "pathway.contentMissing",
              "Le contenu de cette dimension n'existe pas encore dans l'application d'origine : rien à porter pour l'instant.",
            )}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {Array.from({ length: ROUNDS_PER_DIMENSION }, (_, index) => index + 1).map(
              (round) => {
                const score = roundScore(profile, pathway, dimensionId, round);
                const progressionOpen = isRoundUnlocked(
                  profile,
                  pathway,
                  dimensionId,
                  round,
                );
                // Fait cette semaine : verrouillé jusqu'au lundi suivant.
                const weekLocked = isRoundLockedThisWeek(
                  profile,
                  pathway,
                  dimensionId,
                  round,
                );
                const open = progressionOpen && !weekLocked;
                const roundTitle =
                  theme?.rounds[round - 1]?.title ??
                  t("pathway.round", "Tour {{round}}", { round });
                return (
                  <button
                    key={round}
                    type="button"
                    disabled={!open}
                    onClick={() => openRound(round)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border p-4 text-left shadow-sm transition-all",
                      open
                        ? "border-slate-100 bg-white hover:border-gold-400 active:scale-[0.99]"
                        : "cursor-not-allowed border-slate-100 bg-white/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                        score !== null
                          ? "bg-emerald-100 text-emerald-700"
                          : open
                            ? "bg-slate-100 text-slate-600"
                            : "bg-slate-100 text-slate-400",
                      )}
                    >
                      {score !== null ? <Check size={16} /> : round}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t("pathway.round", "Tour {{round}}", { round })}
                      </span>
                      <span className="block text-sm font-semibold text-slate-800">
                        {roundTitle}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        {score !== null
                          ? weekLocked
                            ? t(
                                "pathway.scoreWeek",
                                "Score : {{score}} / {{max}} — fait cette semaine",
                                { score, max: QUIZ_MAX_ROUND_SCORE },
                              )
                            : t(
                                "pathway.scoreMax",
                                "Score : {{score}} / {{max}}",
                                { score, max: QUIZ_MAX_ROUND_SCORE },
                              )
                          : open
                            ? t("pathway.available", "Disponible")
                            : t("pathway.locked", "Terminez le tour précédent")}
                      </span>
                    </span>
                    {open ? (
                      <ChevronRight size={16} className="shrink-0 text-slate-300" />
                    ) : (
                      <Lock size={14} className="shrink-0 text-slate-400" />
                    )}
                  </button>
                );
              },
            )}
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        )}
      </div>

      {/* Questionnaire d'un tour : 5 questions × 4 réponses */}
      {selectedRound !== null && activeRound && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-gold-500">
                  {t("pathway.round", "Tour {{round}}", { round: selectedRound })} ·{" "}
                  {theme?.title}
                </p>
                <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900">
                  {activeRound.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeRound}
                className="shrink-0 text-slate-400 hover:text-slate-700"
                aria-label={t("common.close", "Fermer")}
              >
                ×
              </button>
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              {isEnglish ? QUIZ_PERIOD_HINT_EN : QUIZ_PERIOD_HINT_FR}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500">
              {t("pathway.answered", "{{done}} / {{total}} questions répondues", {
                done: answeredCount,
                total: questions.length,
              })}
            </p>

            <div className="mt-3 space-y-4">
              {questions.map((questionText, questionIndex) => (
                <div key={questionIndex}>
                  <p className="text-sm font-medium leading-snug text-slate-800">
                    {questionIndex + 1}. {questionText}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {QUIZ_ANSWER_OPTIONS.map((option) => {
                      const selected = answers[questionIndex] === option.value;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => answerQuestion(questionIndex, option.value)}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all",
                            selected
                              ? "border-gold-400 bg-gold-50 font-semibold text-slate-900"
                              : "border-slate-200 text-slate-700 hover:border-gold-300",
                          )}
                        >
                          <span>{isEnglish ? option.labelEn : option.label}</span>
                          {selected && (
                            <Check size={14} className="shrink-0 text-gold-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void submitRound()}
              disabled={!allAnswered || isSaving}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white disabled:opacity-40"
            >
              {isSaving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                t("common.validate", "Valider")
              )}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
