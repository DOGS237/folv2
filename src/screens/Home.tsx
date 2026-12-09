import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ChevronRight,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  Heart,
} from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { savePathway } from "../lib/auth";
import { firebaseConfig } from "../lib/firebase";
import { isMinorProfile, pathwayOf } from "../lib/types";

/**
 * Accueil — PLACEHOLDER de la phase 1.
 *
 * Il valide ce qui doit l'être à ce stade : la session, le profil, le parcours,
 * et la déconnexion. Les menus réels (radial Bio/Zoé, messagerie, famille…)
 * arrivent aux phases suivantes ; les entrées ci-dessous les annoncent.
 */
export function Home() {
  const { t } = useTranslation();
  const { navigate } = useRouter();
  const { uid, profile, profileReady, signOut } = useSession();

  const minor = isMinorProfile(profile);
  const pathway = pathwayOf(profile);
  const displayName =
    profile?.user_name ||
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    t("home.guest", "Voyageur");

  const switchPathway = async () => {
    if (!uid) return;
    await savePathway(uid, pathway === "zoe" ? "bio" : "zoe");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="w-full max-w-lg mx-auto px-6 py-8 sm:px-10 sm:py-12 space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-500">
              {pathway === "zoe"
                ? t("home.pathwayZoe", "Zoé — accompagnement spirituel")
                : t("home.pathwayBio", "Bio — accompagnement bien-être")}
            </p>
            <h1 className="text-3xl font-display font-medium text-slate-900 mt-1">
              {t("home.hello", "Bonjour")}, {profileReady ? displayName : "…"}
            </h1>
            {minor && (
              <span className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-wider">
                <ShieldCheck size={13} />
                {t("home.minorAccount", "Compte enfant")}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="shrink-0 p-2.5 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 transition-colors"
            aria-label={t("common.logout", "Se déconnecter")}
          >
            <LogOut size={18} />
          </button>
        </header>

        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {t("home.nextSteps", "Prochaines étapes")}
          </h2>
          <FutureActivity
            icon={<MessageSquare size={20} />}
            title={t("home.chat", "Messagerie")}
            description={t(
              "home.chatDesc",
              "Conversations privées, famille, invitations.",
            )}
            phase="4"
            onClick={() => navigate("chatPage")}
          />
          <FutureActivity
            icon={<Users size={20} />}
            title={t("family.title", "Familles")}
            description={t(
              "home.familyDesc",
              "Inscrire un enfant, chat familial, rattacher un parent.",
            )}
            phase="3"
            onClick={() => navigate("familyPage")}
          />
          <FutureActivity
            icon={<Heart size={20} />}
            title={t("social.title", "Social")}
            description={t("home.socialDesc", "Communauté et partage.")}
            phase="5"
            onClick={() => navigate("socialPage")}
          />
        </section>

        <section className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 space-y-3">
          <div className="flex items-center gap-2 text-slate-700 font-semibold">
            <Sparkles size={18} className="text-gold-500" />
            {t("home.pathway", "Parcours")}
          </div>
          <p className="text-sm text-slate-500">
            {t(
              "home.pathwayHint",
              "Vous pouvez changer de parcours à tout moment.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void switchPathway()}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 hover:border-gold-400 transition-colors text-sm font-semibold text-slate-700"
          >
            {pathway === "zoe"
              ? t("home.switchToBio", "Passer au parcours Bio")
              : t("home.switchToZoe", "Passer au parcours Zoé")}
            <ChevronRight size={18} className="text-slate-400" />
          </button>
        </section>

        <details className="rounded-2xl bg-white/60 border border-slate-100 px-4 py-3 text-xs text-slate-500">
          <summary className="cursor-pointer font-semibold text-slate-600">
            {t("home.diagnostics", "Contrôle de session")}
          </summary>
          <dl className="mt-3 space-y-1.5 font-mono break-all">
            <div>projet : {firebaseConfig.projectId ?? "—"}</div>
            <div>uid : {uid ?? "—"}</div>
            <div>mode : {profile?.user_mode ?? "—"}</div>
            <div>isMinor : {String(profile?.isMinor ?? "—")}</div>
            <div>role : {profile?.role ?? "—"}</div>
            <div>family_of : {profile?.family_of ?? "—"}</div>
          </dl>
        </details>
      </div>
    </motion.div>
  );
}

function FutureActivity({
  icon,
  title,
  description,
  phase,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  phase: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-white border border-slate-100 shadow-sm text-left hover:border-gold-400 transition-all active:scale-[0.99]"
    >
      <span className="w-10 h-10 shrink-0 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-semibold text-slate-800">{title}</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            phase {phase}
          </span>
        </span>
        <span className="block text-xs text-slate-500 mt-0.5">
          {description}
        </span>
      </span>
      <ChevronRight size={18} className="text-slate-300 shrink-0" />
    </button>
  );
}
