import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Brain,
  Check,
  Heart,
  Leaf,
  Loader2,
  Smile,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import {
  MINOR_ITEM_IDS,
  MINOR_ROUNDS,
  completeMinorRound,
  isMinorLockedThisWeek,
  minorCompletedRounds,
  nextMinorRound,
} from "../lib/minorContent";
import { cn } from "../lib/utils";

const ICONS: Record<string, LucideIcon> = {
  motricite_generale: Activity,
  motricite_fine: Activity,
  cognitif: Brain,
  affection: Heart,
  corporel: Smile,
  social: Users,
  environnement: Leaf,
  paroles: BookOpen,
};

/**
 * Activités enfant : huit dimensions d'observation, quatre tours chacune.
 *
 * Chaque tour est une observation enregistrée par l'enfant (avec l'aide de son
 * parent le cas échéant). La progression est enregistrée sur le profil avec le
 * nom de champ historique, donc conservée.
 */
export function MinorActivitiesPage() {
  const { t } = useTranslation();
  const { back, depth } = useRouter();
  const { uid, profile } = useSession();

  const [openItem, setOpenItem] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const totalDone = useMemo(
    () =>
      MINOR_ITEM_IDS.reduce(
        (total, itemId) => total + minorCompletedRounds(profile, itemId),
        0,
      ),
    [profile],
  );

  const options = useMemo(() => {
    if (!openItem) return [];
    const value = t(`minor.questions.${openItem}.options`, {
      returnObjects: true,
    }) as unknown;
    return Array.isArray(value) ? value.map(String) : [];
  }, [openItem, t]);

  const question = useMemo(
    () => (openItem ? t(`minor.questions.${openItem}.q1`, "") : ""),
    [openItem, t],
  );

  const round = openItem ? nextMinorRound(profile, openItem) : null;

  const toggle = (index: number) => {
    setSelected((current) =>
      current.includes(index)
        ? current.filter((value) => value !== index)
        : [...current, index],
    );
  };

  const save = async () => {
    if (!uid || !openItem || round === null || isSaving) return;
    if (selected.length === 0) {
      setError(
        t("minor.selectObservation", "Choisis au moins une observation."),
      );
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await completeMinorRound({ uid, profile, itemId: openItem, round });
      setOpenItem(null);
      setSelected([]);
      setNotice(t("minor.roundSaved", "Observation enregistrée !"));
    } catch (saveError) {
      console.error("Enregistrement impossible:", saveError);
      setError(t("minor.saveFailed", "Enregistrement impossible. Réessaie."));
    } finally {
      setIsSaving(false);
    }
  };

  const ageRange = (profile as Record<string, unknown> | null)?.[
    "minor_age_range"
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-gradient-to-b from-emerald-50 via-brand-50 to-white"
    >
      <div className="mx-auto w-full max-w-lg px-5 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            disabled={depth <= 1}
            className="rounded-full border border-emerald-200 bg-white p-2 text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-40"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            {t("minor.badge", "Espace enfant")}
          </span>
          {typeof ageRange === "string" && ageRange && (
            <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-500">
              {ageRange}
            </span>
          )}
        </div>

        <h1 className="mt-5 text-2xl font-display font-medium text-slate-900">
          {t("minor.title", "Mes activités")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {t("minor.progressGlobal", "{{done}} observations sur {{total}}", {
            done: totalDone,
            total: MINOR_ITEM_IDS.length * MINOR_ROUNDS,
          })}
        </p>

        {(error || notice) && (
          <div
            className={cn(
              "mt-4 rounded-xl border px-3 py-2 text-xs font-medium",
              error
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span>{error ?? notice}</span>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                }}
                className="shrink-0 opacity-70"
                aria-label={t("common.close", "Fermer")}
              >
                ×
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          {MINOR_ITEM_IDS.map((itemId) => {
            const Icon = ICONS[itemId] ?? Activity;
            const done = minorCompletedRounds(profile, itemId);
            const finished = done >= MINOR_ROUNDS;
            // Une dimension observée cette semaine reste verrouillée jusqu'au
            // lundi suivant (règle de l'application d'origine).
            const weekLocked = isMinorLockedThisWeek(profile, itemId);
            return (
              <button
                key={itemId}
                type="button"
                onClick={() => {
                  if (weekLocked) {
                    setNotice(
                      t(
                        "minor.lockedThisWeek",
                        "Cette dimension a déjà été observée cette semaine. Elle se rouvre lundi.",
                      ),
                    );
                    return;
                  }
                  setOpenItem(itemId);
                  setSelected([]);
                  setError(null);
                  setNotice(null);
                }}
                className={cn(
                  "flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left shadow-sm transition-all active:scale-[0.99]",
                  weekLocked
                    ? "border-slate-100 bg-white/60"
                    : "border-slate-100 bg-white hover:border-emerald-300",
                )}
              >
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    finished
                      ? "bg-emerald-100 text-emerald-600"
                      : weekLocked
                        ? "bg-amber-50 text-amber-600"
                        : "bg-slate-50 text-slate-600",
                  )}
                >
                  {finished ? (
                    <Check size={20} />
                  ) : (
                    <Icon size={20} strokeWidth={1.7} />
                  )}
                </span>
                <span className="text-[11px] font-bold uppercase leading-tight tracking-wide text-slate-800">
                  {t(`minor.items.${itemId}`, itemId)}
                </span>
                <span className="text-[10px] text-slate-400">
                  {weekLocked
                    ? t("minor.doneThisWeek", "faite cette semaine")
                    : `${done}/${MINOR_ROUNDS}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Panneau d'observation */}
      {openItem && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  {t(`minor.items.${openItem}`, openItem)}
                  {round !== null && ` · ${t("minor.round", "Tour {{round}}", { round })}`}
                </p>
                <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900">
                  {question ||
                    t("minor.noQuestion", "Observation de cette dimension")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenItem(null)}
                className="shrink-0 text-slate-400 hover:text-slate-700"
                aria-label={t("common.close", "Fermer")}
              >
                ×
              </button>
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              {t(
                "minor.help",
                "Coche ce que tu observes. Tu peux en choisir plusieurs.",
              )}
            </p>

            <div className="mt-3 space-y-2">
              {options.map((option, index) => (
                <button
                  key={`${option}-${index}`}
                  type="button"
                  onClick={() => toggle(index)}
                  className={cn(
                    "flex w-full items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-all",
                    selected.includes(index)
                      ? "border-emerald-400 bg-emerald-50 font-semibold text-slate-900"
                      : "border-slate-200 text-slate-700 hover:border-emerald-300",
                  )}
                >
                  <span>{option}</span>
                  {selected.includes(index) && (
                    <Check size={16} className="mt-0.5 shrink-0 text-emerald-500" />
                  )}
                </button>
              ))}
            </div>

            {round === null ? (
              <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
                {t("minor.completedAll", "Tous les tours de cette dimension sont terminés. Bravo !")}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void save()}
                disabled={selected.length === 0 || isSaving}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
              >
                {isSaving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  t("minor.record", "Enregistrer l'observation")
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
