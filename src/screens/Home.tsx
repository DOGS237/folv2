import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { LogOut, MessageSquare, UserCog } from "lucide-react";
import { RadialMenu } from "../components/RadialMenu";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { MenuEntrancePortal, type PortalTheme } from "../components/MenuEntrancePortal";
import { CineFolModal } from "../components/CineFolModal";
import { GamificationWidget } from "../components/GamificationWidget";
import { ProfileEditModal } from "../components/ProfileEditModal";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { savePathway } from "../lib/auth";
import { subscribeToChats } from "../lib/chat";
import { subscribeToFamilyUnread } from "../lib/familyUnread";
import { isMinorProfile, pathwayOf } from "../lib/types";
import { ICONS, type RadialEntry } from "../lib/activities";
import { MINOR_ITEM_IDS, minorCompletedRounds } from "../lib/minorContent";
import type { LucideIcon } from "lucide-react";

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

  /**
   * Entre dans un espace : le portail s'ouvre, ET le parcours est enregistré.
   *
   * ⚠️ L'enregistrement est indispensable : sans lui, entrer dans Ωmega depuis
   *    le menu Bio ouvrait bien l'écran Ωmega, mais le retour à l'accueil
   *    réaffichait le menu **Bio** (avec son bouton αlpha) — comme si l'on
   *    n'avait pas changé d'espace. L'ancien `handleMenuNavigation` écrivait
   *    `user_mode` / `selected_pathway` ; ce comportement est rétabli ici.
   *
   *    Le menu enfant n'écrit rien : le type de compte n'est pas un choix de
   *    menu (un enfant reste rattaché à son parent par `family_of`).
   */
  const enter = (target: "alphaMenu" | "omegaMenu" | "minorMenu") => () => {
    pendingTarget.current = target;
    if (uid) {
      if (target === "alphaMenu") void savePathway(uid, "bio");
      else if (target === "omegaMenu") void savePathway(uid, "zoe");
    }
    setPortal(
      target === "alphaMenu" ? "bio" : target === "omegaMenu" ? "zoe" : "minor",
    );
  };

  // Ciné FOL : entrée active seulement si au moins un tour est terminé,
  // exactement comme dans l'application d'origine.
  const [showCinema, setShowCinema] = useState(false);

  const hasCompletedQuiz = useMemo(() => {
    const data = (profile ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(data)) {
      if (/^(alpha|omega)_.*_round_\d+_score$/.test(key)) {
        if (typeof data[key] === "number") return true;
      }
    }
    const minorMap = data["minor_completed_rounds"];
    if (minorMap && typeof minorMap === "object") {
      for (const rounds of Object.values(minorMap as Record<string, unknown>)) {
        if (rounds && typeof rounds === "object") {
          if (Object.values(rounds as Record<string, unknown>).some((value) => value === true)) {
            return true;
          }
        }
      }
    }
    return MINOR_ITEM_IDS.some((itemId) => minorCompletedRounds(profile, itemId) > 0);
  }, [profile]);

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

  // Non-lus des salons familiaux (groupe) : messages arrivés après ma dernière
  // lecture (marque enregistrée sur le profil).
  const [familyUnread, setFamilyUnread] = useState(0);
  const familyReadMarks = profile?.family_read_marks;
  useEffect(() => {
    if (!uid) {
      setFamilyUnread(0);
      return;
    }
    return subscribeToFamilyUnread({
      uid,
      readMarks: familyReadMarks,
      onCount: setFamilyUnread,
      onError: (error) =>
        console.warn("Compteur de non-lus du groupe indisponible:", error),
    });
  }, [uid, familyReadMarks]);

  /** Total affiché sur l'icône de chat et sur l'entrée de messagerie du menu. */
  const totalUnread = unreadMessages + familyUnread;

  const entries = useMemo<RadialEntry[]>(() => {
    // ═══════════════════════════════════════════════════════════════════════
    // REPRODUCTION EXACTE du menu principal de l'application d'origine.
    //
    // Mêmes listes (14 / 12 / 9 entrées), mêmes entrées actives ou grisées,
    // mêmes destinations. Rien n'est ajouté, rien n'est réordonné.
    // ═══════════════════════════════════════════════════════════════════════
    type Def = {
      id: string;
      labelKey: string;
      fallback: string;
      icon: LucideIcon;
      color: string;
      action?: () => void;
    };

    const toEntry = (def: Def, active: boolean): RadialEntry => ({
      id: def.id,
      label: t(def.labelKey, def.fallback),
      icon: def.icon,
      color: def.color,
      // Une entrée inactive n'a volontairement aucune action.
      onSelect: def.action ?? (() => undefined),
      disabled: !active,
    });

    const cinema: Def = {
      id: "cinema",
      labelKey: "home.menu.cinema",
      fallback: "Ciné FOL",
      icon: ICONS.Clapperboard,
      color: "text-orange-400",
      action: () => setShowCinema(true),
    };

    // Les autres entrées de l'ancien menu n'avaient AUCUNE destination : elles
    // restent grisées et inertes ici aussi.

    // ── Parcours enfant : MINOR_MENU_ITEMS (9 entrées) ─────────────────────
    if (minor || pathway === "minor") {
      const defs: Def[] = [
        {
          id: "debut",
          labelKey: "home.menu.debut",
          fallback: "DÉBUT",
          icon: ICONS.Smile,
          color: "text-amber-400",
          action: enter("minorMenu"),
        },
        {
          id: "soins",
          labelKey: "home.menu.soins",
          fallback: "SOINS",
          icon: ICONS.HeartPulse,
          color: "text-pink-400",
        },
        {
          id: "parole",
          labelKey: "home.menu.provisions",
          fallback: "PROVISIONS",
          icon: ICONS.BookOpen,
          color: "text-indigo-400",
        },
        {
          id: "tabernacle",
          labelKey: "home.menu.parcours",
          fallback: "PARCOURS",
          icon: ICONS.Church,
          color: "text-yellow-400",
        },
        cinema,
        {
          id: "tresor",
          labelKey: "home.menu.tresors",
          fallback: "TRÉSORS",
          icon: ICONS.Gem,
          color: "text-emerald-400",
        },
        {
          id: "dimension",
          labelKey: "home.menu.entrainement",
          fallback: "ENTRAÎNEMENT",
          icon: ICONS.Hexagon,
          color: "text-purple-400",
        },
        {
          id: "zoe",
          labelKey: "home.menu.omega2",
          fallback: "OMÉGA",
          icon: ICONS.Sparkles,
          color: "text-gold-400",
        },
        {
          id: "chat",
          labelKey: "home.menu.chat",
          fallback: "Chat",
          icon: ICONS.MessageSquare,
          color: "text-emerald-400",
          action: () => navigate("chatPage"),
        },
      ];
      const active = new Set(["debut", "chat"]);
      if (hasCompletedQuiz) active.add("cinema");
      return defs.map((def) => toEntry(def, active.has(def.id)));
    }

    // ── Parcours Zoé : ZOE_MENU_ITEMS (12 entrées) ─────────────────────────
    if (pathway === "zoe") {
      const defs: Def[] = [
        {
          id: "zoe",
          labelKey: "home.menu.omega",
          fallback: "Ωmega",
          icon: ICONS.Sparkles,
          color: "text-gold-400",
          action: enter("omegaMenu"),
        },
        {
          id: "parole",
          labelKey: "home.menu.parole",
          fallback: "Provision",
          icon: ICONS.BookOpen,
          color: "text-slate-200",
        },
        {
          id: "dimension",
          labelKey: "home.menu.entrainement",
          fallback: "Entraînement",
          icon: ICONS.Hexagon,
          color: "text-purple-400",
        },
        {
          id: "groupe",
          labelKey: "home.menu.groupe",
          fallback: "Groupe",
          icon: ICONS.Users,
          color: "text-indigo-400",
          action: () => navigate("groupPage"),
        },
        {
          id: "social",
          labelKey: "home.menu.social",
          fallback: "Social",
          icon: ICONS.MessageCircleHeart,
          color: "text-pink-400",
          action: () => navigate("socialPage"),
        },
        {
          id: "coaching",
          labelKey: "home.menu.coaching",
          fallback: "Coaching",
          icon: ICONS.Compass,
          color: "text-teal-400",
        },
        {
          id: "tabernacle",
          labelKey: "home.menu.parcours",
          fallback: "Parcours",
          icon: ICONS.Church,
          color: "text-gold-400",
        },
        {
          id: "tresor",
          labelKey: "home.menu.tresor",
          fallback: "Trésor",
          icon: ICONS.Gem,
          color: "text-emerald-400",
        },
        cinema,
        {
          id: "coeur",
          labelKey: "home.menu.coeur",
          fallback: "Entraînement Ω",
          icon: ICONS.HeartPulse,
          color: "text-red-400",
        },
        {
          id: "miroir",
          labelKey: "home.menu.therapie",
          fallback: "Thérapie",
          icon: ICONS.Focus,
          color: "text-slate-300",
        },
        {
          id: "chat",
          labelKey: "home.menu.chat",
          fallback: "Chat",
          icon: ICONS.MessageSquare,
          color: "text-emerald-400",
          action: () => navigate("chatPage"),
        },
      ];
      const active = new Set(["zoe", "social", "groupe", "chat"]);
      if (hasCompletedQuiz) active.add("cinema");
      return defs.map((def) => toEntry(def, active.has(def.id)));
    }

    // ── Parcours Bio : MENU_ITEMS (14 entrées, sans « Chat ») ──────────────
    const defs: Def[] = [
      {
        id: "bio",
        labelKey: "home.menu.alpha",
        fallback: "αlpha",
        icon: ICONS.UserCircle,
        color: "text-blue-400",
        action: enter("alphaMenu"),
      },
      {
        id: "tabernacle",
        labelKey: "home.menu.parcours",
        fallback: "Parcours",
        icon: ICONS.Church,
        color: "text-gold-400",
      },
      {
        id: "parole",
        labelKey: "home.menu.parole",
        fallback: "Provision",
        icon: ICONS.BookOpen,
        color: "text-slate-200",
      },
      {
        id: "dimension",
        labelKey: "home.menu.entrainement",
        fallback: "Entraînement α",
        icon: ICONS.Hexagon,
        color: "text-purple-400",
      },
      {
        id: "groupe",
        labelKey: "home.menu.groupe",
        fallback: "Groupe",
        icon: ICONS.Users,
        color: "text-indigo-400",
        action: () => navigate("groupPage"),
      },
      {
        id: "social",
        labelKey: "home.menu.social",
        fallback: "Social",
        icon: ICONS.MessageCircleHeart,
        color: "text-pink-400",
        action: () => navigate("socialPage"),
      },
      {
        id: "coaching",
        labelKey: "home.menu.coaching",
        fallback: "Coaching",
        icon: ICONS.Compass,
        color: "text-teal-400",
      },
      {
        id: "zoe",
        labelKey: "home.menu.omega",
        fallback: "Ωmega",
        icon: ICONS.Sparkles,
        color: "text-gold-400",
        action: enter("omegaMenu"),
      },
      {
        id: "bio-zoe",
        labelKey: "home.menu.bioZoe",
        fallback: "α-Ω",
        icon: ICONS.Dna,
        color: "text-cyan-400",
      },
      {
        id: "tresor",
        labelKey: "home.menu.tresor",
        fallback: "Trésor",
        icon: ICONS.Gem,
        color: "text-emerald-400",
      },
      cinema,
      {
        id: "coeur",
        labelKey: "home.menu.coeur",
        fallback: "Entraînement Ω",
        icon: ICONS.HeartPulse,
        color: "text-red-400",
      },
      {
        id: "miroir",
        labelKey: "home.menu.therapie",
        fallback: "Thérapie",
        icon: ICONS.Focus,
        color: "text-slate-300",
      },
      {
        id: "croissance",
        labelKey: "home.menu.croissance",
        fallback: "Croissance",
        icon: ICONS.TrendingUp,
        color: "text-green-400",
      },
    ];
    const active = new Set(["bio", "social", "groupe"]);
    if (hasCompletedQuiz) active.add("cinema");
    return defs.map((def) => toEntry(def, active.has(def.id)));
  }, [minor, pathway, navigate, t, hasCompletedQuiz]);

  // Pastille de notification sur l'entrée de messagerie : « Chat » quand le
  // menu en a une (Zoé, enfant), sinon « Social » (le menu Bio n'a pas de
  // « Chat », la messagerie y passe par Social).
  const menuEntries = useMemo<RadialEntry[]>(() => {
    if (totalUnread <= 0) return entries;
    const hasChatEntry = entries.some((entry) => entry.id === "chat");
    return entries.map((entry) =>
      entry.id === (hasChatEntry ? "chat" : "social")
        ? { ...entry, badge: totalUnread }
        : entry,
    );
  }, [entries, totalUnread]);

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
            <button
              type="button"
              onClick={() => navigate("chatPage")}
              className="relative rounded-full border border-white/20 bg-white/10 p-2 text-slate-200 transition-colors hover:text-gold-300"
              aria-label={t("home.messaging", "Messagerie")}
            >
              <MessageSquare size={16} />
              {totalUnread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-white">
                  {totalUnread > 9 ? "9+" : totalUnread}
                </span>
              )}
            </button>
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
            entries={menuEntries}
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

      {/* Ciné FOL */}
      {showCinema && (
        <CineFolModal
          minor={minor || pathway === "minor"}
          onClose={() => setShowCinema(false)}
        />
      )}

      {/* Édition du profil */}
      {showProfileEdit && (
        <ProfileEditModal onClose={() => setShowProfileEdit(false)} />
      )}
    </motion.div>
  );
}
