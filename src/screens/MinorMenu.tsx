import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { LogOut, MessageSquare, Sparkles } from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { pathwayOf } from "../lib/types";

/**
 * Menu enfant — PLACEHOLDER de la phase 1.
 *
 * Un compte enfant est identifié par `role: "child"` ET `family_of` (voir
 * `src/lib/types.ts`). Son menu ne donne accès qu'à ce qui lui est destiné.
 * Les activités réelles arrivent en phase 5, le chat familial en phase 3.
 */
export function MinorMenu() {
  const { t } = useTranslation();
  const { navigate } = useRouter();
  const { profile, signOut } = useSession();

  const displayName =
    profile?.user_name ||
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    t("home.guest", "Voyageur");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-gradient-to-b from-emerald-50 via-brand-50 to-white"
    >
      <div className="w-full max-w-lg mx-auto px-6 py-8 sm:px-10 sm:py-12 space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-600">
              {t("minor.badge", "Espace enfant")}
            </p>
            <h1 className="text-3xl font-display font-medium text-slate-900 mt-1">
              {t("home.hello", "Bonjour")}, {displayName}
            </h1>
            <p className="text-xs text-slate-500 mt-2 font-mono break-all">
              {t("minor.pathway", "Parcours")} : {pathwayOf(profile)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="shrink-0 p-2.5 rounded-full bg-white border border-emerald-200 text-slate-500 hover:text-rose-600 transition-colors"
            aria-label={t("common.logout", "Se déconnecter")}
          >
            <LogOut size={18} />
          </button>
        </header>

        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {t("minor.mySpace", "Mon espace")}
          </h2>
          <button
            type="button"
            onClick={() => navigate("familyChat")}
            className="w-full flex items-center gap-3 p-4 rounded-2xl bg-white border border-slate-100 shadow-sm text-left hover:border-emerald-300 transition-all active:scale-[0.99]"
          >
            <span className="w-10 h-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageSquare size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-semibold text-slate-800">
                {t("familyChat.title", "Chat familial")}
              </span>
              <span className="block text-xs text-slate-500 mt-0.5">
                {t(
                  "minor.familyChatDesc",
                  "Discuter avec ta famille — disponible en phase 3.",
                )}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/60 border border-dashed border-slate-200 text-slate-400">
            <Sparkles size={20} />
            <span className="text-sm">
              {t(
                "minor.activitiesComing",
                "Les activités enfant arrivent en phase 5.",
              )}
            </span>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
