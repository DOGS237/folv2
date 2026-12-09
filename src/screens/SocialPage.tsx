import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronRight, Globe2, MapPin, MessageSquare } from "lucide-react";
import { useRouter } from "../lib/router";

const COUNTRIES = [
  "cameroon",
  "chad",
  "drc",
  "car",
  "ivoryCoast",
  "canada",
] as const;

/**
 * Social : point d'entrée de la messagerie privée et des espaces par pays.
 * Les contenus par pays (membres, photos, vidéos, formations) arrivent avec la
 * phase de contenu ; la navigation, elle, est complète.
 */
export function SocialPage() {
  const { t } = useTranslation();
  const { back, navigate, depth } = useRouter();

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
          <span className="inline-flex items-center gap-2 rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-700">
            <Globe2 size={14} />
            {t("social.title", "Social")}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900 sm:text-4xl">
          {t("social.title", "Social")}
        </h1>

        <button
          type="button"
          onClick={() => navigate("chatPage")}
          className="group mt-6 flex w-full items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <MessageSquare size={22} strokeWidth={1.7} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">
                {t("social.messaging", "Messagerie privée")}
              </span>
              <ChevronRight size={16} className="shrink-0 text-slate-300" />
            </span>
            <span className="mt-1 block text-xs text-slate-500">
              {t(
                "social.messagingDesc",
                "Discutez en privé, d'une personne à une autre.",
              )}
            </span>
          </span>
        </button>

        <h2 className="mt-8 text-xs font-bold uppercase tracking-wider text-slate-400">
          {t("social.countriesTitle", "Communautés par pays")}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {COUNTRIES.map((country) => (
            <button
              key={country}
              type="button"
              onClick={() => navigate("countryDetail", { country })}
              className="flex items-center gap-2 rounded-2xl border border-slate-100 bg-white p-3 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
            >
              <MapPin size={16} className="shrink-0 text-pink-500" />
              <span className="truncate text-sm font-medium text-slate-800">
                {t(`social.countries.${country}`, country)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
