import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  CalendarDays,
  Image as ImageIcon,
  MapPin,
  Newspaper,
  Users,
  Video,
  GraduationCap,
  HandCoins,
} from "lucide-react";
import { useRouter } from "../lib/router";

const SECTIONS = [
  { id: "members", icon: Users, labelKey: "countryDetail.members", fallback: "Membres" },
  { id: "photos", icon: ImageIcon, labelKey: "countryDetail.photos", fallback: "Photos" },
  { id: "videos", icon: Video, labelKey: "countryDetail.videos", fallback: "Vidéos" },
  {
    id: "events",
    icon: CalendarDays,
    labelKey: "countryDetail.events",
    fallback: "Événements",
  },
  {
    id: "news",
    icon: Newspaper,
    labelKey: "countryDetail.news",
    fallback: "Actualités",
  },
  {
    id: "trainings",
    icon: GraduationCap,
    labelKey: "countryDetail.trainings",
    fallback: "Formations",
  },
  {
    id: "support",
    icon: HandCoins,
    labelKey: "countryDetail.support",
    fallback: "Soutenir",
  },
] as const;

/**
 * Fiche pays. Les sections sont listées avec leur nature ; leurs contenus
 * (membres, médias, formations) arrivent avec la phase de contenu. Aucune
 * section ne mène à un écran vide : chacune annonce son état.
 */
export function CountryDetailPage() {
  const { t } = useTranslation();
  const { back, depth, params } = useRouter();
  const country = params.country || "";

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
            aria-label={t("countryDetail.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <span className="inline-flex items-center gap-2 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-700">
            <MapPin size={14} />
            {t("social.countriesTitle", "Communautés par pays")}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900">
          {country
            ? t(`social.countries.${country}`, country)
            : t("countryDetail.title", "Pays")}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          {t(
            "countryDetail.comingSoon",
            "Les contenus de cette communauté sont en cours de préparation.",
          )}
        </p>

        <div className="mt-6 space-y-2">
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <div
                key={section.id}
                className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 opacity-70"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
                  <Icon size={18} strokeWidth={1.7} />
                </span>
                <span className="flex-1 text-sm font-medium text-slate-700">
                  {t(section.labelKey, section.fallback)}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t("group.comingSoonBadge", "Bientôt")}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
