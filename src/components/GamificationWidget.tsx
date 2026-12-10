import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Flame, Sparkles, Star } from "lucide-react";
import type { UserProfile } from "../lib/types";
import { ROUNDS_PER_DIMENSION } from "../lib/pathwayContent";
import { BIO_DIMENSIONS, ZOE_DIMENSIONS } from "../lib/activities";
import { MINOR_ITEM_IDS, MINOR_ROUNDS, minorCompletedRounds } from "../lib/minorContent";
import { cn } from "../lib/utils";

/** Points par tour terminé, et palier de niveau. */
const POINTS_PER_ROUND = 10;
const POINTS_PER_LEVEL = 100;

/**
 * Widget de gamification : points, niveau et progression d'un parcours.
 *
 * Les points sont **dérivés** de la progression réellement enregistrée sur le
 * profil (`alpha_*_round_*_score`, `minor_completed_rounds`) : aucun compteur
 * séparé à maintenir, donc aucune désynchronisation possible.
 */
export function GamificationWidget({
  profile,
  pathway,
  className,
}: {
  profile: UserProfile | null | undefined;
  pathway: "alpha" | "omega" | "minor";
  className?: string;
}) {
  const { t } = useTranslation();

  const { done, total } = useMemo(() => {
    if (pathway === "minor") {
      const doneRounds = MINOR_ITEM_IDS.reduce(
        (sum, itemId) => sum + minorCompletedRounds(profile, itemId),
        0,
      );
      return { done: doneRounds, total: MINOR_ITEM_IDS.length * MINOR_ROUNDS };
    }
    const dimensions = pathway === "omega" ? ZOE_DIMENSIONS : BIO_DIMENSIONS;
    let doneRounds = 0;
    dimensions.forEach((dimension) => {
      for (let round = 1; round <= ROUNDS_PER_DIMENSION; round += 1) {
        const value = (profile as Record<string, unknown> | null)?.[
          `${pathway}_${dimension.id}_round_${round}_score`
        ];
        if (typeof value === "number") doneRounds += 1;
      }
    });
    return { done: doneRounds, total: dimensions.length * ROUNDS_PER_DIMENSION };
  }, [profile, pathway]);

  const points = done * POINTS_PER_ROUND;
  const level = Math.floor(points / POINTS_PER_LEVEL) + 1;
  const inLevel = points % POINTS_PER_LEVEL;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-2 backdrop-blur-md",
        className,
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-gold-400 to-gold-500 text-white shadow-[0_0_14px_rgba(250,204,21,0.5)]">
        <Star size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gold-300">
          <Flame size={11} />
          {t("gamification.level", "Niveau {{level}}", { level })}
          <span className="text-slate-400">·</span>
          <span className="text-slate-300">
            {t("gamification.points", "{{points}} pts", { points })}
          </span>
        </p>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-500 transition-[width] duration-500"
            style={{ width: `${Math.max(percent, inLevel > 0 ? 4 : 0)}%` }}
          />
        </div>
        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
          <Sparkles size={10} />
          {t("gamification.progress", "{{done}} / {{total}} étapes", { done, total })}
        </p>
      </div>
    </div>
  );
}
