import { useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronRight, Sparkles } from "lucide-react";
import { useRouter } from "../lib/router";
import {
  BIO_DIMENSIONS,
  MINOR_ACTIVITIES,
  ZOE_DIMENSIONS,
  type Dimension,
} from "../lib/activities";
import { cn } from "../lib/utils";

type Pathway = "bio" | "zoe" | "minor";

const CONFIG: Record<
  Pathway,
  { title: string; subtitle: string; dimensions: Dimension[]; accent: string }
> = {
  bio: {
    title: "αlpha",
    subtitle:
      "Les dix dimensions du parcours Bio : choisissez celle que vous voulez travailler.",
    dimensions: BIO_DIMENSIONS,
    accent: "from-blue-500/15 to-cyan-500/10",
  },
  zoe: {
    title: "Ωmega",
    subtitle:
      "Les dix dimensions du parcours Zoé : choisissez celle que vous voulez travailler.",
    dimensions: ZOE_DIMENSIONS,
    accent: "from-gold-400/15 to-amber-500/10",
  },
  minor: {
    title: "Espace enfant",
    subtitle: "Tes activités : commence par DÉBUT si c'est ta première visite.",
    dimensions: MINOR_ACTIVITIES,
    accent: "from-emerald-500/15 to-teal-500/10",
  },
};

/**
 * Liste des activités d'un parcours.
 *
 * La structure (une carte par dimension) est celle de l'application existante ;
 * les contenus détaillés de chaque dimension arrivent en phase 5. En attendant,
 * une sélection l'indique clairement plutôt que d'ouvrir un écran vide.
 */
export function PathwayMenu({ pathway }: { pathway: Pathway }) {
  const { t } = useTranslation();
  const { back, depth } = useRouter();
  const config = CONFIG[pathway];
  const [selected, setSelected] = useState<Dimension | null>(null);
  const { navigate } = useRouter();

  /**
   * Les parcours Alpha/Oméga ouvrent la dimension (contenu porté depuis
   * l'application existante). Le parcours enfant n'a pas encore de contenu :
   * il reste sur la notice explicite.
   */
  const openDimension = (dimension: Dimension) => {
    if (pathway === "minor") {
      setSelected(dimension);
      return;
    }
    navigate("dimensionDetail", {
      pathway: pathway === "bio" ? "alpha" : "omega",
      dimension: dimension.id,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="mx-auto w-full max-w-2xl px-5 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            disabled={depth <= 1}
            className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-900 disabled:opacity-40 transition-colors"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <div
            className={cn(
              "flex items-center gap-2 rounded-full bg-gradient-to-r px-3 py-1.5",
              config.accent,
            )}
          >
            <Sparkles size={14} className="text-gold-500" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {t("home.menu.parcours", "Parcours")} {pathway}
            </span>
          </div>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900 sm:text-4xl">
          {config.title}
        </h1>
        <p className="mt-2 max-w-xl text-slate-600">{config.subtitle}</p>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {config.dimensions.map((dimension) => {
            const Icon = dimension.icon;
            return (
              <button
                key={dimension.id}
                type="button"
                onClick={() => openDimension(dimension)}
                className="group flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
              >
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50",
                    dimension.color,
                  )}
                >
                  <Icon size={22} strokeWidth={1.7} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold uppercase tracking-wide text-slate-800">
                      {dimension.label}
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                    {dimension.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {selected.label}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{selected.description}</p>
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800">
              {t(
                "phase.contentSoon",
                "{{label}} — contenu disponible en phase {{phase}}.",
                { label: selected.label, phase: "5" },
              )}
            </p>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white"
            >
              {t("common.close", "Fermer")}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
