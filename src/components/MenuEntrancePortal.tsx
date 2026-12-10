import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { cn } from "../lib/utils";

export type PortalTheme = "bio" | "zoe" | "minor";

const THEMES: Record<
  PortalTheme,
  { left: string; right: string; glow: string; label: string }
> = {
  bio: {
    left: "from-sky-500 via-blue-600 to-indigo-800",
    right: "from-emerald-400 via-teal-500 to-cyan-700",
    glow: "shadow-[0_0_120px_rgba(56,189,248,0.45)]",
    label: "αlpha",
  },
  zoe: {
    left: "from-amber-300 via-gold-400 to-yellow-600",
    right: "from-fuchsia-400 via-purple-500 to-indigo-700",
    glow: "shadow-[0_0_120px_rgba(250,204,21,0.45)]",
    label: "Ωmega",
  },
  minor: {
    left: "from-emerald-300 via-green-400 to-teal-500",
    right: "from-lime-300 via-emerald-400 to-cyan-500",
    glow: "shadow-[0_0_120px_rgba(16,185,129,0.45)]",
    label: "Espace enfant",
  },
};

/**
 * Portail d'entrée : deux portes se referment puis s'ouvrent sur l'espace
 * choisi, avec la lumière du parcours au centre.
 *
 * Repris de l'application existante (`MenuEntrancePortal`) en version allégée :
 * même rôle (transition d'entrée dans un parcours), sans dépendance à l'ancien
 * système d'écrans. La durée est courte pour ne pas ralentir la navigation.
 */
export function MenuEntrancePortal({
  theme,
  onComplete,
}: {
  theme: PortalTheme;
  onComplete: () => void;
}) {
  const config = THEMES[theme];
  const [phase, setPhase] = useState<"closing" | "opening">("closing");

  useEffect(() => {
    const toOpening = window.setTimeout(() => setPhase("opening"), 520);
    const toComplete = window.setTimeout(onComplete, 1180);
    return () => {
      window.clearTimeout(toOpening);
      window.clearTimeout(toComplete);
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#05030f]"
    >
      {/* Lumière centrale */}
      <motion.div
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{
          opacity: phase === "opening" ? 0.95 : 0.45,
          scale: phase === "opening" ? 1.4 : 1,
        }}
        transition={{ duration: 0.7, ease: "easeInOut" }}
        className={cn(
          "absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 blur-3xl",
          config.glow,
        )}
      />

      {/* Porte gauche */}
      <motion.div
        initial={{ x: 0 }}
        animate={{ x: phase === "opening" ? "-102%" : "0%" }}
        transition={{ duration: 0.62, ease: [0.7, 0, 0.3, 1] }}
        className={cn(
          "absolute inset-y-0 left-0 w-1/2 border-r border-white/20 bg-gradient-to-br",
          config.left,
        )}
      >
        <div className="absolute inset-0 bg-black/25" />
      </motion.div>

      {/* Porte droite */}
      <motion.div
        initial={{ x: 0 }}
        animate={{ x: phase === "opening" ? "102%" : "0%" }}
        transition={{ duration: 0.62, ease: [0.7, 0, 0.3, 1] }}
        className={cn(
          "absolute inset-y-0 right-0 w-1/2 border-l border-white/20 bg-gradient-to-bl",
          config.right,
        )}
      >
        <div className="absolute inset-0 bg-black/25" />
      </motion.div>

      {/* Libellé du parcours */}
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: [0, 1, 1, 0], y: 0 }}
        transition={{ duration: 1.1, times: [0, 0.25, 0.65, 1] }}
        className="absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 text-center font-display text-2xl uppercase tracking-[0.35em] text-white drop-shadow-lg"
      >
        {config.label}
      </motion.p>
    </motion.div>
  );
}
