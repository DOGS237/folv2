/**
 * FOLV2 — point d'entrée.
 *
 * Phase 1 : connexion, inscription adulte, choix du parcours, déconnexion.
 * Les écrans non encore construits affichent un panneau « phase à venir » :
 * naviguer ne casse jamais l'application.
 *
 * Voir docs/FEATURES.md pour l'état des phases et les vérifications attendues.
 */
import { useEffect, useRef, useState } from "react";
import { SessionProvider, useSession } from "./lib/session";
import { RouterProvider, useRouter, type Screen } from "./lib/router";
import {
  consumePendingSponsor,
  readJoinTokenFromUrl,
  rememberPendingSponsor,
} from "./lib/sponsors";
import { Splash } from "./screens/Splash";
import { AuthSelect } from "./screens/AuthSelect";
import { Login } from "./screens/Login";
import { RegisterSelect } from "./screens/RegisterSelect";
import { AdultRegister } from "./screens/AdultRegister";
import { BioZoeSelect } from "./screens/BioZoeSelect";
import { Home } from "./screens/Home";
import { PathwayMenu } from "./screens/PathwayMenu";
import { FamilyPage } from "./screens/FamilyPage";
import { FamilyRegister } from "./screens/FamilyRegister";
import { FamilyLinkPage } from "./screens/FamilyLinkPage";
import { FamilyChatPage } from "./screens/FamilyChatPage";
import { ChatPage } from "./screens/ChatPage";
import { GroupPage } from "./screens/GroupPage";
import { SocialPage } from "./screens/SocialPage";
import { CountryDetailPage } from "./screens/CountryDetailPage";
import { AdminReportsPage } from "./screens/AdminReportsPage";
import { DimensionDetailPage } from "./screens/DimensionDetailPage";
import { RadialSectionPage } from "./screens/RadialSectionPage";
import type { RadialSectionId } from "./lib/sections";
import { MinorActivitiesPage } from "./screens/MinorActivitiesPage";
import { startPresence } from "./lib/presence";
import { publishMyDirectoryProfile } from "./lib/directory";

/**
 * Écrans qui exigent une session.
 *
 * ⚠️ `adultRegister` et `bioZoeSelect` n'y figurent PAS : ce sont des écrans
 *    d'inscription, ouverts AVANT toute session. Les y mettre faisait renvoyer
 *    immédiatement à l'accueil dès qu'on cliquait sur « Pour moi » — le
 *    parcours d'inscription était donc impossible.
 */
const PROTECTED: Screen[] = [
  "home",
  "minorMenu",
  "alphaMenu",
  "omegaMenu",
  "socialPage",
  "groupPage",
  "familyPage",
  "familyRegister",
  "familyLink",
  "familyChat",
  "chatPage",
  "countryDetail",
  "adminReports",
];

/**
 * Écrans du parcours d'inscription : la fiche `users/{uid}` peut y être en
 * cours d'écriture (inscription e-mail) ou pas encore créée (Google). Le
 * contrôle « compte fantôme » ne doit pas fermer la session pendant ce temps.
 */
const SIGNUP_SCREENS: Screen[] = [
  "registerSelect",
  "adultRegister",
  "bioZoeSelect",
  "familyRegister",
  "familyLink",
];

/** Phases restantes : l'écran annonce ce qui arrive.
 *  Tous les écrans prévus sont désormais construits ; cette table ne sert plus
 *  qu'aux écrans de contenu à venir (phases suivantes). */
const PHASE_BY_SCREEN: Partial<Record<Screen, string>> = {};

const LABEL_BY_SCREEN: Partial<Record<Screen, string>> = {
  alphaMenu: "Menu Bio",
  omegaMenu: "Menu Zoé",
  chatPage: "Messagerie",
  familyPage: "Espace Famille",
  familyRegister: "Inscrire un enfant",
  familyLink: "Rattacher un parent",
  familyChat: "Chat familial",
  socialPage: "Social",
  groupPage: "Groupe",
  countryDetail: "Fiche pays",
  adminReports: "Signalements",
};

function ScreenHost({
  screen,
  params,
}: {
  screen: Screen;
  params: Record<string, string>;
}) {
  switch (screen) {
    case "splash":
      return <Splash />;
    case "authSelect":
      return <AuthSelect />;
    case "login":
      return <Login />;
    case "registerSelect":
      return <RegisterSelect />;
    case "adultRegister":
      return <AdultRegister />;
    case "bioZoeSelect":
      return <BioZoeSelect />;
    case "home":
      return <Home />;
    case "minorMenu":
      return <MinorActivitiesPage />;
    case "alphaMenu":
      return <PathwayMenu pathway="bio" />;
    case "omegaMenu":
      return <PathwayMenu pathway="zoe" />;
    case "familyPage":
      return <FamilyPage />;
    case "familyRegister":
      return <FamilyRegister />;
    case "familyLink":
      return <FamilyLinkPage />;
    case "familyChat":
      return <FamilyChatPage />;
    case "chatPage":
      return <ChatPage />;
    case "dimensionDetail":
      return <DimensionDetailPage />;
    case "radialSection":
      return (
        <RadialSectionPage
          section={(params.section || "tresor") as RadialSectionId}
        />
      );
    case "groupPage":
      return <GroupPage />;
    case "socialPage":
      return <SocialPage />;
    case "countryDetail":
      return <CountryDetailPage />;
    case "adminReports":
      return <AdminReportsPage />;
    default: {
      const phase = PHASE_BY_SCREEN[screen] ?? "?";
      const label = LABEL_BY_SCREEN[screen] ?? screen;
      return <PhasePlaceholder label={label} phase={phase} />;
    }
  }
}

function PhasePlaceholder({ label, phase }: { label: string; phase: string }) {
  const { back, depth } = useRouter();
  return (
    <div className="absolute inset-0 overflow-y-auto bg-brand-50">
      <div className="w-full max-w-lg mx-auto px-6 py-10 sm:px-10 space-y-5 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-500">
          Phase {phase}
        </p>
        <h2 className="text-2xl font-display font-medium text-slate-900">
          {label}
        </h2>
        <p className="text-slate-600">
          Cet écran est en cours de reconstruction. Il sera branché à la phase{" "}
          {phase} du plan.
        </p>
        <button
          type="button"
          onClick={back}
          disabled={depth <= 1}
          className="mx-auto rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40"
        >
          Retour
        </button>
      </div>
    </div>
  );
}

function Shell() {
  const { screen, params, navigate } = useRouter();
  const { status, uid, profile, profileReady, signOut } = useSession();
  const { replace } = useRouter();
  const [joinNotice, setJoinNotice] = useState<{ ownerName: string } | null>(
    null,
  );

  // Session perdue (déconnexion, jeton expiré) : on ressort des écrans protégés.
  useEffect(() => {
    if (status === "signedOut" && PROTECTED.includes(screen)) {
      replace("authSelect");
    }
  }, [status, screen, replace]);

  // « Compte fantôme » : la base a pu être vidée (ou le compte supprimé) alors
  // qu'un navigateur restait ouvert avec un jeton encore valide. Firebase Auth
  // dit alors encore « connecté » (le jeton vit jusqu'à ~1 h) mais le document
  // `users/{uid}` n'existe plus. On ferme la session au lieu de laisser une
  // coquille vide dans l'application.
  //
  // ⚠️ Pendant l'inscription, la fiche `users/{uid}` est en cours d'écriture :
  //    l'abonnement temps réel peut d'abord annoncer « document absent ».
  //    Sans cette exemption, la session du nouvel inscrit était fermée avant
  //    même la fin du questionnaire — et « Entrer dans le jeu » ne réagissait
  //    plus (bouton bloqué, pas de menu principal). On lui laisse aussi un
  //    court délai pour que la fiche créée arrive.
  useEffect(() => {
    if (status !== "signedIn" || !profileReady || profile) return;
    if (SIGNUP_SCREENS.includes(screen)) return;
    const timer = window.setTimeout(() => {
      void signOut();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [status, profileReady, profile, signOut, screen]);

  // Présence : annoncée tant que la session est ouverte ET que le profil existe
  // (un compte supprimé ne doit pas réécrire de trace dans `presence`).
  const hasProfile = profileReady && !!profile;
  useEffect(() => {
    if (status !== "signedIn" || !uid || !hasProfile) return;
    return startPresence(uid);
  }, [status, uid, hasProfile]);

  // Publication de la fiche publique (annuaire) : c'est elle qui rend la
  // personne trouvable et qui fournit son nom aux listes de membres. Un compte
  // enfant n'est jamais publié (la fonction le refuse et nettoie au besoin).
  const publishedKey = useRef<string | null>(null);
  useEffect(() => {
    if (status !== "signedIn" || !uid || !profile) return;
    const key = [
      uid,
      profile.user_name ?? "",
      profile.user_photo_url ?? "",
      profile.user_mode ?? "",
    ].join("|");
    if (publishedKey.current === key) return;
    publishedKey.current = key;
    void publishMyDirectoryProfile(uid, profile).catch((error) =>
      console.warn("Publication dans l'annuaire impossible:", error),
    );
  }, [status, uid, profile]);

  // Lien d'invitation : on mémorise le code de `?join=` puis on nettoie l'URL,
  // pour qu'un rechargement ne le rejoue pas.
  useEffect(() => {
    const token = readJoinTokenFromUrl();
    if (!token) return;
    rememberPendingSponsor(token);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("join");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // sans conséquence : le code reste mémorisé
    }
  }, []);

  // Dès qu'une session existe, l'invitation mémorisée est consommée une fois.
  useEffect(() => {
    if (status !== "signedIn" || !uid) return;
    void consumePendingSponsor(uid).then((joined) => {
      if (!joined) return;
      try {
        const raw = sessionStorage.getItem("folv2_join_notice");
        if (raw) {
          setJoinNotice(JSON.parse(raw) as { ownerName: string });
          sessionStorage.removeItem("folv2_join_notice");
        } else {
          setJoinNotice({ ownerName: "" });
        }
      } catch {
        setJoinNotice({ ownerName: "" });
      }
    });
  }, [status, uid]);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-brand-50">
      <ScreenHost screen={screen} params={params} />

      {joinNotice && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[120] flex justify-center px-3">
          <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-emerald-600 px-4 py-3 text-white shadow-xl">
            <p className="text-sm font-medium leading-snug">
              {joinNotice.ownerName
                ? `Vous avez rejoint la famille de ${joinNotice.ownerName}.`
                : "Vous avez rejoint la famille."}
            </p>
            <button
              type="button"
              onClick={() => {
                setJoinNotice(null);
                navigate("familyChat");
              }}
              className="shrink-0 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-bold hover:bg-white/30"
            >
              Voir
            </button>
            <button
              type="button"
              onClick={() => setJoinNotice(null)}
              aria-label="Fermer"
              className="shrink-0 rounded-lg px-2 py-1 text-lg leading-none hover:bg-white/20"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <RouterProvider initial="splash">
        <Shell />
      </RouterProvider>
    </SessionProvider>
  );
}
