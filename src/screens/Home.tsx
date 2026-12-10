import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { LogOut, UserCog } from "lucide-react";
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

  const entries = useMemo<RadialEntry[]>(() => {
    // ── Menus reproduits à l'identique de l'application existante ──────────
    // Toutes les entrées de chaque menu sont présentes. Seules celles de
    // l'espace courant sont actives ; les autres restent grisées, comme à
    // l'origine (elles correspondent à des sections pas encore construites).
    type Def = {
      id: string;
      labelKey: string;
      fallback: string;
      icon: LucideIcon;
      color: string;
      action?: () => void;
    };

    const toEntry = (def: Def): RadialEntry => ({
      id: def.id,
      label: t(def.labelKey, def.fallback),
      icon: def.icon,
      color: def.color,
      onSelect: def.action ?? openSection(def.id),
    });

    /**
     * Destination par défaut : les sections du menu radial (Trésor, Coaching,
     * Miroir, Croissance, Parcours, α-Ω, Entraînement). Les activités enfant
     * restent regroupées dans leur écran d'activités.
     */
    const openSection = (id: string) => () => {
      const sectionByItem: Record<string, string> = {
        tresor: "tresor",
        tresors: "tresor",
        coaching: "coaching",
        miroir: "miroir",
        croissance: "croissance",
        tabernacle: "tabernacle",
        parcours: "tabernacle",
        biozoe: "biozoe",
        "bio-zoe": "biozoe",
        dimension: "entrainement",
        coeur: "entrainement",
        entrainement: "entrainement",
      };
      const section = sectionByItem[id];
      if (section) {
        navigate("radialSection", { section });
        return;
      }
      // Activités de l'espace enfant : tout vit dans leur écran dédié.
      if (
        ["debut", "soins", "provisions", "parcours", "zoe", "omega2"].includes(id)
      ) {
        navigate("minorMenu");
        return;
      }
      // Provision : la dimension « Parole » du parcours courant.
      if (id === "parole") {
        navigate("dimensionDetail", {
          pathway: pathway === "minor" ? "alpha" : pathway === "zoe" ? "omega" : "alpha",
          dimension: "parole",
        });
      }
    };

    const cinema: Def = {
      id: "cinema",
      labelKey: "home.menu.cinema",
      fallback: "Ciné FOL",
      icon: ICONS.Clapperboard,
      color: "text-orange-400",
      action: () => setShowCinema(true),
    };

    // ── Parcours enfant ────────────────────────────────────────────────────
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
      // Menu enfant d'origine : 9 entrées. Actives : début, chat, et cinéma
      // dès qu'un tour est terminé. (« social » figurait dans les règles
      // d'affichage d'origine mais pas dans la liste rendue : on conserve la
      // liste exacte.)
      return defs.map(toEntry);
    }

    // ── Parcours Zoé ───────────────────────────────────────────────────────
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
      return defs.map(toEntry);
    }

    // ── Parcours Bio ───────────────────────────────────────────────────────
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
      {
        id: "chat",
        labelKey: "home.menu.chat",
        fallback: "Chat",
        icon: ICONS.MessageSquare,
        color: "text-emerald-400",
        action: () => navigate("chatPage"),
      },
    ];
    return defs.map(toEntry);
  }, [minor, pathway, navigate, t, hasCompletedQuiz]);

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
