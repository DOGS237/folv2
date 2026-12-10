import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { LogOut, UserCog } from "lucide-react";
import { RadialMenu } from "../components/RadialMenu";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { MenuEntrancePortal, type PortalTheme } from "../components/MenuEntrancePortal";
import { GamificationWidget } from "../components/GamificationWidget";
import { ProfileEditModal } from "../components/ProfileEditModal";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { savePathway } from "../lib/auth";
import { subscribeToChats } from "../lib/chat";
import { isMinorProfile, pathwayOf } from "../lib/types";
import { ICONS, type RadialEntry } from "../lib/activities";

const LOGO = "https://i.ibb.co/7NXK5W4F/Logo-Icone.png";

/**
 * Accueil : menu radial.
 *
 * Le même composant sert les trois parcours ; seules les entrées changent.
 * C'est la structure de l'application existante, avec une navigation à pile :
 * chaque entrée ouvre un écran, et le retour ramène ici.
 */
export function Home() {
  const { t } = useTranslation();
  const { navigate } = useRouter();
  const { uid, profile, signOut } = useSession();

  const minor = isMinorProfile(profile);
  const pathway = pathwayOf(profile);
  const displayName =
    profile?.user_name ||
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    t("home.guest", "Voyageur");

  // Entrées non construites : elles annoncent leur phase au lieu de naviguer.
  const [notice, setNotice] = useState<string | null>(null);

  // Portail d'entrée (transition vers un parcours) et édition du profil.
  const [portal, setPortal] = useState<PortalTheme | null>(null);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const pendingTarget = useRef<"alphaMenu" | "omegaMenu" | "minorMenu" | null>(
    null,
  );

  /** Ouvre le portail du parcours, puis l'écran visé une fois l'animation finie. */
  const enter = (target: "alphaMenu" | "omegaMenu" | "minorMenu") => () => {
    pendingTarget.current = target;
    setPortal(
      target === "alphaMenu" ? "bio" : target === "omegaMenu" ? "zoe" : "minor",
    );
  };

  // Badge de messages non lus (compteur calculé depuis les conversations).
  const [unreadMessages, setUnreadMessages] = useState(0);
  useEffect(() => {
    if (!uid) return;
    return subscribeToChats(
      uid,
      (chats) =>
        setUnreadMessages(
          chats.reduce((total, chat) => total + (chat.unread || 0), 0),
        ),
      (error) => console.warn("Compteur de non-lus indisponible:", error),
    );
  }, [uid]);

  const entries = useMemo<RadialEntry[]>(() => {
    const chat: RadialEntry = {
      id: "chat",
      label: t("home.menu.chat", "Chat"),
      icon: ICONS.MessageSquare,
      color: "text-emerald-400",
      onSelect: () => navigate("chatPage"),
    };

    const switchPathway = (target: "bio" | "zoe") => async () => {
      if (uid) await savePathway(uid, target);
    };

    // Contenu absent de l'application d'origine : on le dit, sans promesse de
    // date. Les autres entrees ouvrent le contenu reellement porte.
    const notPorted = (label: string) => () =>
      setNotice(
        t(
          "phase.contentMissing",
          "{{label}} : ce contenu n'existe pas dans l'application d'origine.",
          { label },
        ),
      );

    const openDimension = (pathway: "alpha" | "omega", dimension: string) => () =>
      navigate("dimensionDetail", { pathway, dimension });

    if (minor || pathway === "minor") {
      return [
        {
          id: "debut",
          label: t("home.menu.debut", "DÉBUT"),
          icon: ICONS.Smile,
          color: "text-amber-400",
          onSelect: enter("minorMenu"),
        },
        {
          id: "soins",
          label: t("home.menu.soins", "SOINS"),
          icon: ICONS.HeartPulse,
          color: "text-pink-400",
          onSelect: enter("minorMenu"),
        },
        {
          id: "provisions",
          label: t("home.menu.provisions", "PROVISIONS"),
          icon: ICONS.BookOpen,
          color: "text-indigo-400",
          onSelect: enter("minorMenu"),
        },
        {
          id: "parcours",
          label: t("home.menu.parcours", "PARCOURS"),
          icon: ICONS.Church,
          color: "text-yellow-400",
          onSelect: enter("minorMenu"),
        },
        {
          id: "cinema",
          label: t("home.menu.cinema", "Ciné FOL"),
          icon: ICONS.Clapperboard,
          color: "text-orange-400",
          onSelect: notPorted(t("home.menu.cinema", "Ciné FOL")),
        },
        {
          id: "tresors",
          label: t("home.menu.tresors", "TRÉSORS"),
          icon: ICONS.Gem,
          color: "text-emerald-400",
          onSelect: enter("minorMenu"),
        },
        {
          id: "entrainement",
          label: t("home.menu.entrainement", "ENTRAÎNEMENT"),
          icon: ICONS.Hexagon,
          color: "text-purple-400",
          onSelect: enter("minorMenu"),
        },
        {
          id: "famille",
          label: t("familyChat.title", "Ma famille"),
          icon: ICONS.Users,
          color: "text-emerald-400",
          onSelect: () => navigate("familyChat"),
        },
        chat,
      ];
    }

    if (pathway === "zoe") {
      return [
        {
          id: "omega",
          label: t("home.menu.omega", "Ωmega"),
          icon: ICONS.Sparkles,
          color: "text-gold-400",
          onSelect: enter("omegaMenu"),
        },
        {
          id: "parole",
          label: t("home.menu.parole", "Provision"),
          icon: ICONS.BookOpen,
          color: "text-slate-200",
          onSelect: openDimension("omega", "parole"),
        },
        {
          id: "entrainement",
          label: t("home.menu.coeur", "Entraînement Ω"),
          icon: ICONS.HeartPulse,
          color: "text-red-400",
          onSelect: enter("omegaMenu"),
        },
        {
          id: "social",
          label: t("home.menu.social", "Social"),
          icon: ICONS.MessageCircleHeart,
          color: "text-pink-400",
          onSelect: () => navigate("socialPage"),
        },
        {
          id: "groupe",
          label: t("home.menu.groupe", "Groupe"),
          icon: ICONS.Users,
          color: "text-indigo-400",
          onSelect: () => navigate("groupPage"),
        },
        {
          id: "cinema",
          label: t("home.menu.cinema", "Ciné FOL"),
          icon: ICONS.Clapperboard,
          color: "text-orange-400",
          onSelect: notPorted(t("home.menu.cinema", "Ciné FOL")),
        },
        {
          id: "familles",
          label: t("family.title", "Familles"),
          icon: ICONS.Users,
          color: "text-emerald-400",
          onSelect: () => navigate("familyPage"),
        },
        chat,
        {
          id: "alpha",
          label: t("home.menu.alpha", "αlpha"),
          icon: ICONS.UserCircle,
          color: "text-blue-400",
          onSelect: () => void switchPathway("bio")(),
        },
      ];
    }

    return [
      {
        id: "alpha",
        label: t("home.menu.alpha", "αlpha"),
        icon: ICONS.UserCircle,
        color: "text-blue-400",
        onSelect: enter("alphaMenu"),
      },
      {
        id: "parole",
        label: t("home.menu.parole", "Provision"),
        icon: ICONS.BookOpen,
        color: "text-slate-200",
        onSelect: openDimension("alpha", "parole"),
      },
      {
        id: "dimension",
        label: t("home.menu.entrainement", "Entraînement α"),
        icon: ICONS.Hexagon,
        color: "text-purple-400",
        onSelect: enter("alphaMenu"),
      },
      {
        id: "social",
        label: t("home.menu.social", "Social"),
        icon: ICONS.MessageCircleHeart,
        color: "text-pink-400",
        onSelect: () => navigate("socialPage"),
      },
      {
        id: "groupe",
        label: t("home.menu.groupe", "Groupe"),
        icon: ICONS.Users,
        color: "text-indigo-400",
        onSelect: () => navigate("groupPage"),
      },
      {
        id: "cinema",
        label: t("home.menu.cinema", "Ciné FOL"),
        icon: ICONS.Clapperboard,
        color: "text-orange-400",
        onSelect: notPorted(t("home.menu.cinema", "Ciné FOL")),
      },
      {
        id: "familles",
        label: t("family.title", "Familles"),
        icon: ICONS.Users,
        color: "text-emerald-400",
        onSelect: () => navigate("familyPage"),
      },
      chat,
      {
        id: "zoe",
        label: t("home.menu.omega", "Ωmega"),
        icon: ICONS.Sparkles,
        color: "text-gold-400",
        onSelect: () => void switchPathway("zoe")(),
      },
    ];
  }, [minor, pathway, navigate, t, uid]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-hidden bg-[#0b071e]"
    >
      {/* Vidéo de fond */}
      <video
        className="absolute inset-0 h-full w-full object-cover opacity-60"
        src="/folZOEBG.mp4"
        autoPlay
        muted
        loop
        playsInline
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0b071e]/70 via-[#0b071e]/50 to-[#0b071e]/90" />

      <div className="relative z-10 flex h-full min-h-[100dvh] flex-col">
        {/* En-tête */}
        <header className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold-400">
              {minor || pathway === "minor"
                ? t("minor.badge", "Espace enfant")
                : pathway === "zoe"
                  ? t("home.pathwayZoe", "Zoé — accompagnement spirituel")
                  : t("home.pathwayBio", "Bio — accompagnement bien-être")}
            </p>
            <h1 className="truncate text-lg font-semibold text-white">
              {t("home.hello", "Bonjour")}, {displayName}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {unreadMessages > 0 && (
              <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadMessages}
              </span>
            )}
            <LanguageSwitcher variant="light" />
            <button
              type="button"
              onClick={() => setShowProfileEdit(true)}
              className="rounded-full border border-white/20 bg-white/10 p-2 text-slate-200 hover:text-gold-300 transition-colors"
              aria-label={t("home.editProfile", "Modifier mon profil")}
            >
              <UserCog size={16} />
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-full border border-white/20 bg-white/10 p-2 text-slate-200 hover:text-rose-300 transition-colors"
              aria-label={t("common.logout", "Se déconnecter")}
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* Progression (gamification calculée depuis le profil) */}
        <div className="px-5 pb-1">
          <GamificationWidget
            profile={profile}
            pathway={
              minor || pathway === "minor"
                ? "minor"
                : pathway === "zoe"
                  ? "omega"
                  : "alpha"
            }
          />
        </div>

        {/* Menu radial */}
        <div className="flex flex-1 items-center justify-center px-4 pb-8">
          <RadialMenu
            entries={entries}
            center={
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-md shadow-[0_0_30px_rgba(250,204,21,0.25)]"
                aria-label={t("home.title", "Accueil")}
              >
                <img
                  src={LOGO}
                  alt="Fontaine de Vie"
                  className="h-14 w-14 sm:h-16 sm:w-16 object-contain"
                />
              </button>
            }
          />
        </div>

        {notice && (
          <div className="absolute inset-x-0 bottom-0 z-20 p-4">
            <div className="mx-auto max-w-md rounded-2xl border border-white/15 bg-[#0b071e]/95 px-4 py-3 text-sm text-slate-200 shadow-xl backdrop-blur">
              <div className="flex items-start justify-between gap-3">
                <p>{notice}</p>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="shrink-0 text-slate-400 hover:text-white"
                  aria-label={t("common.close", "Fermer")}
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Portail d'entrée dans un parcours */}
      {portal && (
        <MenuEntrancePortal
          theme={portal}
          onComplete={() => {
            const target = pendingTarget.current;
            pendingTarget.current = null;
            setPortal(null);
            if (target) navigate(target);
          }}
        />
      )}

      {/* Édition du profil */}
      {showProfileEdit && (
        <ProfileEditModal onClose={() => setShowProfileEdit(false)} />
      )}
    </motion.div>
  );
}
