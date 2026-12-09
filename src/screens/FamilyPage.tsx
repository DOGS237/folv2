import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ChevronRight,
  Link2,
  MessageSquare,
  UserPlus,
  Users,
} from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { cn } from "../lib/utils";

/**
 * Espace Famille : point d'entrée des activités familiales.
 * Le chat familial et les invitations arrivent à la seconde moitié de la
 * phase 3 ; l'inscription d'un enfant et les codes de rattachement sont ici.
 */
export function FamilyPage() {
  const { t } = useTranslation();
  const { navigate, back, depth } = useRouter();
  const { profile } = useSession();

  const activities = [
    {
      id: "chat",
      icon: MessageSquare,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
      title: t("family.activities.chat.title", "Chat familial"),
      description: t(
        "family.activities.chat.description",
        "Le salon de votre famille, et les conversations privées.",
      ),
      onClick: () => navigate("familyChat"),
    },
    {
      id: "register",
      icon: UserPlus,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      title: t("family.activities.register.title", "Inscrire un enfant"),
      description: t(
        "family.activities.register.description",
        "Créez un compte sécurisé pour votre enfant sur la plateforme.",
      ),
      onClick: () => navigate("familyRegister"),
    },
    {
      id: "link",
      icon: Link2,
      color: "text-amber-600",
      bg: "bg-amber-50",
      title: t("family.activities.link.title", "Rattacher un parent"),
      description: t(
        "family.activities.link.description",
        "Reliez un enfant déjà inscrit à un second parent, avec un code.",
      ),
      onClick: () => navigate("familyLink"),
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
            {t("family.badge", "Espace Famille")}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900 sm:text-4xl">
          {t("family.title", "Familles")}
        </h1>
        <p className="mt-2 text-slate-600">
          {t(
            "family.subtitle",
            "Retrouvez toutes les activités dédiées à votre famille.",
          )}
        </p>

        {profile?.user_name && (
          <p className="mt-3 text-xs font-mono text-slate-400">
            {t("family.connectedAs", "Connecté en tant que")} {profile.user_name}
          </p>
        )}

        <div className="mt-6 space-y-3">
          {activities.map((activity) => {
            const Icon = activity.icon;
            return (
              <button
                key={activity.id}
                type="button"
                onClick={activity.onClick}
                className="group flex w-full items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
              >
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                    activity.bg,
                    activity.color,
                  )}
                >
                  <Icon size={22} strokeWidth={1.7} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {activity.title}
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                    {activity.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-8 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
          {t("family.footer", "DES ACTIVITÉS POUR GRANDIR EN FAMILLE")}
        </p>
      </div>
    </motion.div>
  );
}
