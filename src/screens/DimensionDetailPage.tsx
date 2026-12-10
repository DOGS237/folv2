import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, ChevronRight, Lock, Loader2 } from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { BIO_DIMENSIONS, ZOE_DIMENSIONS } from "../lib/activities";
import {
  MAX_SELECTIONS,
  ROUNDS_PER_DIMENSION,
  completedRounds,
  hasContent,
  isRoundLockedThisWeek,
  isRoundUnlocked,
  roundScore,
  roundValues,
  saveRoundScore,
  type ContentPathway,
} from "../lib/pathwayContent";
import { cn } from "../lib/utils";

/**
 * Détail d'une dimension : ses quatre tours, leur progression, et le
 * questionnaire d'un tour.
 *
 * Contenu et valeurs proviennent des traductions et de `pathwayRoundValues.ts`,
 * extraits de l'application existante ; la progression est enregistrée sur le
 * profil avec les mêmes noms de champs, donc conservée.
 */
export function DimensionDetailPage() {
  const { t } = useTranslation();
  const { back, depth, params } = useRouter();
  const { uid, profile } = useSession();

  const pathway = (params.pathway === "omega" ? "omega" : "alpha") as ContentPathway;
  const dimensionId = params.dimension || "";

  const dimension = useMemo(() => {
    const list = pathway === "omega" ? ZOE_DIMENSIONS : BIO_DIMENSIONS;
    return list.find((entry) => entry.id === dimensionId) ?? null;
  }, [pathway, dimensionId]);

  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Chronomètre du questionnaire : 90 secondes, comme dans l'application
  // d'origine. À zéro, le questionnaire se ferme sans enregistrer.
  const [timeLeft, setTimeLeft] = useState(90);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (selectedRound === null) return;
    setTimeLeft(90);
    const timer = window.setInterval(() => {
      setTimeLeft((value) => (value <= 1 ? 0 : value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [selectedRound]);

  useEffect(() => {
    if (selectedRound === null) return;
    if (timeLeft > 0) return;
    setSelectedRound(null);
    setSelected([]);
    setNotice(
      t(
        "pathway.timeUp",
        "Temps écoulé : le questionnaire se termine sans enregistrer. Tu peux le reprendre plus tard.",
      ),
    );
  }, [timeLeft, selectedRound, t]);

  const contentAvailable = hasContent(pathway, dimensionId);
  const done = completedRounds(profile, pathway, dimensionId);

  const options = useMemo(() => {
    if (selectedRound === null) return [];
    const values = roundValues(pathway, dimensionId, selectedRound);
    if (!values) return [];
    const texts = t(`${pathway}.options.${dimensionId}_r${selectedRound}`, {
      returnObjects: true,
    }) as unknown;
    if (!Array.isArray(texts)) return [];
    return texts.map((text, index) => ({
      text: String(text),
      value: values[index] ?? 0,
    }));
  }, [pathway, dimensionId, selectedRound, t]);

  /** Question du tour : plusieurs formes de clés existent selon la dimension. */
  const question = useMemo(() => {
    if (selectedRound === null) return "";
    const capitalized =
      dimensionId.charAt(0).toUpperCase() + dimensionId.slice(1);
    const singular = capitalized.endsWith("s")
      ? capitalized.slice(0, -1)
      : capitalized;
    const candidates = [
      `${pathway}.question${capitalized}R${selectedRound}`,
      `${pathway}.question${singular}R${selectedRound}`,
    ];
    for (const key of candidates) {
      const value = t(key, { defaultValue: "" });
      if (value) return value;
    }
    return t("alpha.roundTitle", "Tour {{round}}", { round: selectedRound });
  }, [pathway, dimensionId, selectedRound, t]);

  const toggleOption = (index: number) => {
    setSelected((current) => {
      if (current.includes(index)) {
        return current.filter((value) => value !== index);
      }
      if (current.length >= MAX_SELECTIONS) return current;
      return [...current, index];
    });
  };

  const submitRound = async () => {
    if (!uid || selectedRound === null || selected.length === 0 || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const score = selected.reduce(
        (total, index) => total + (options[index]?.value ?? 0),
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
      setSelectedRound(null);
      setSelected([]);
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
              {dimension?.label || dimensionId}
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
                return (
                  <button
                    key={round}
                    type="button"
                    disabled={!open}
                    onClick={() => {
                      setSelectedRound(round);
                      setSelected([]);
                      setError(null);
                      setNotice(null);
                    }}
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
                      <span className="block text-sm font-semibold text-slate-800">
                        {t("pathway.round", "Tour {{round}}", { round })}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        {weekLocked
                          ? t(
                              "pathway.doneThisWeek",
                              "Fait cette semaine — de nouveau lundi",
                            )
                          : score !== null
                            ? t("pathway.score", "Score : {{score}}", { score })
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

        {notice && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-800">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        )}
      </div>

      {/* Questionnaire d'un tour */}
      {selectedRound !== null && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-gold-500">
                  {t("pathway.round", "Tour {{round}}", { round: selectedRound })}
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-[10px]",
                      timeLeft <= 15
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {Math.floor(timeLeft / 60)}:
                    {String(timeLeft % 60).padStart(2, "0")}
                  </span>
                </p>
                <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900">
                  {question}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRound(null)}
                className="shrink-0 text-slate-400 hover:text-slate-700"
                aria-label={t("common.close", "Fermer")}
              >
                ×
              </button>
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              {t("alpha.selectMax3", "Sélectionnez 1 à 3 réponses")} —{" "}
              {selected.length}/{MAX_SELECTIONS}
            </p>

            <div className="mt-3 space-y-2">
              {options.map((option, index) => (
                <button
                  key={`${option.text}-${index}`}
                  type="button"
                  onClick={() => toggleOption(index)}
                  className={cn(
                    "flex w-full items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-all",
                    selected.includes(index)
                      ? "border-gold-400 bg-gold-50 font-semibold text-slate-900"
                      : "border-slate-200 text-slate-700 hover:border-gold-300",
                  )}
                >
                  <span>{option.text}</span>
                  {selected.includes(index) && (
                    <Check size={16} className="mt-0.5 shrink-0 text-gold-500" />
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void submitRound()}
              disabled={selected.length === 0 || isSaving}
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
