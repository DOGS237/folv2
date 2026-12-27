import { motion } from "motion/react";
import { cn } from "../lib/utils";
import type { RadialEntry } from "../lib/activities";

/**
 * Menu radial : les activités sont disposées en cercle autour du logo.
 *
 * Comportement repris de la version précédente, en plus simple : chaque entrée
 * est un bouton rond avec son libellé ; les entrées non disponibles pour le
 * parcours courant sont grisées et inertes.
 */
export function RadialMenu({
  entries,
  center,
  size = 480,
}: {
  entries: RadialEntry[];
  center: React.ReactNode;
  /** Diamètre de référence en pixels (le conteneur peut être plus petit). */
  size?: number;
}) {
  const count = entries.length;
  // Beaucoup d'entrées (menus complets à 14 items) : deux anneaux décalés pour
  // éviter le chevauchement, comme le faisait l'application d'origine en
  // resserrant les icônes.
  const twoRings = count > 10;
  const compact = count > 10;

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[480px]"
      style={{ maxWidth: size }}
    >
      {/* Anneaux décoratifs */}
      <div className="absolute inset-[6%] rounded-full border border-white/10" />
      <div className="absolute inset-[18%] rounded-full border border-white/5" />
      <div className="absolute inset-[18%] rounded-full bg-white/[0.03] backdrop-blur-[2px]" />

      {/* Centre : logo */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
        {center}
      </div>

      {entries.map((entry, index) => {
        const angle = (-90 + (360 / count) * index) * (Math.PI / 180);
        const radius = twoRings ? (index % 2 === 0 ? 42 : 30) : 38;
        const x = 50 + radius * Math.cos(angle);
        const y = 50 + radius * Math.sin(angle);
        const Icon = entry.icon;

        return (
          <motion.button
            key={entry.id}
            type="button"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.03, type: "spring", stiffness: 220, damping: 20 }}
            onClick={entry.onSelect}
            disabled={entry.disabled}
            aria-label={entry.label}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-0.5",
              "text-center transition-all",
              compact ? "w-12 sm:w-14" : "w-[4.5rem] sm:w-20",
              entry.disabled
                ? "opacity-30 cursor-not-allowed"
                : "hover:scale-110 active:scale-95",
            )}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span
              className={cn(
                "relative flex items-center justify-center rounded-full",
                compact ? "h-8 w-8 sm:h-9 sm:w-9" : "h-12 w-12 sm:h-14 sm:w-14",
                "bg-white/10 border border-white/15 backdrop-blur-md shadow-lg",
                entry.disabled ? "text-slate-400" : "text-white hover:bg-white/20",
              )}
            >
              <Icon className={compact ? "h-4 w-4" : "h-6 w-6 sm:h-7 sm:w-7"} strokeWidth={1.6} />
              {!!entry.badge && entry.badge > 0 && (
                <span
                  aria-label={`${entry.badge} message(s) non lu(s)`}
                  className={cn(
                    "absolute -right-1 -top-1 flex items-center justify-center rounded-full bg-emerald-500 font-bold text-white shadow",
                    compact ? "h-4 min-w-4 px-1 text-[8px]" : "h-5 min-w-5 px-1 text-[10px]",
                  )}
                >
                  {entry.badge > 9 ? "9+" : entry.badge}
                </span>
              )}
            </span>
            <span
              className={cn(
                "font-bold uppercase tracking-wider leading-tight",
                compact ? "text-[7px] sm:text-[8px]" : "text-[9px] sm:text-[10px]",
                entry.disabled ? "text-slate-500" : "text-slate-200",
              )}
            >
              {entry.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
