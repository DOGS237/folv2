import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Building2, ChevronRight, HeartHandshake, Users } from "lucide-react";
import { useRouter } from "../lib/router";
import { cn } from "../lib/utils";

/**
 * Espace Groupes : carrefour entre la famille, la communauté et les
 * organisations. « Entreprise » n'est pas encore construit et le dit
 * explicitement plutôt que d'ouvrir un écran vide.
 */
export function GroupPage() {
  const { t } = useTranslation();
  const { back, navigate, depth } = useRouter();

  const sections = [
    {
      id: "families",
      icon: Users,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
      title: t("group.families.title", "Familles"),
      description: t(
        "group.families.description",
        "Inscrivez vos enfants ; les adultes rejoignent votre famille par un lien de parrainage.",
      ),
      onClick: () => navigate("familyPage"),
    },
    {
      id: "community",
      icon: HeartHandshake,
      color: "text-pink-600",
      bg: "bg-pink-50",
      title: t("group.community.title", "Communauté"),
      description: t(
        "group.community.description",
        "Rejoignez une communauté qui grandit ensemble.",
      ),
      onClick: () => navigate("socialPage"),
    },
    {
      id: "enterprise",
      icon: Building2,
      color: "text-slate-500",
      bg: "bg-slate-100",
      title: t("group.enterprise.title", "Entreprise"),
      description: t(
        "group.enterprise.description",
        "Outils et parcours de développement pour votre organisation.",
      ),
      soon: true,
    },
  ];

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
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            <Users size={14} />
            {t("group.badge", "Espace Groupes")}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900 sm:text-4xl">
          {t("group.title", "Groupes & Communauté")}
        </h1>
        <p className="mt-2 text-slate-600">
          {t("group.subtitle", "Choisissez un espace pour grandir ensemble.")}
        </p>

        <div className="mt-6 space-y-3">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                type="button"
                onClick={section.onClick}
                disabled={section.soon}
                className={cn(
                  "group flex w-full items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition-all",
                  section.soon
                    ? "cursor-not-allowed opacity-60"
                    : "hover:border-gold-400 active:scale-[0.99]",
                )}
              >
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                    section.bg,
                    section.color,
                  )}
                >
                  <Icon size={22} strokeWidth={1.7} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {section.title}
                    </span>
                    {section.soon ? (
                      <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {t("group.comingSoonBadge", "Bientôt")}
                      </span>
                    ) : (
                      <ChevronRight
                        size={16}
                        className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5"
                      />
                    )}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                    {section.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-8 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
          {t("group.footer", "UN ESPACE POUR CHAQUE CERCLE DE VIE")}
        </p>
      </div>
    </motion.div>
  );
}
