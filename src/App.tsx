/**
 * FOLV2 — point d'entrée.
 *
 * Phase 1 : connexion, inscription adulte, choix du parcours, déconnexion.
 * Les écrans non encore construits affichent un panneau « phase à venir » :
 * naviguer ne casse jamais l'application.
 *
 * Voir docs/FEATURES.md pour l'état des phases et les vérifications attendues.
 */
import { useEffect } from "react";
import { SessionProvider, useSession } from "./lib/session";
import { RouterProvider, useRouter, type Screen } from "./lib/router";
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

/** Écrans qui exigent une session. */
const PROTECTED: Screen[] = [
  "bioZoeSelect",
  "adultRegister",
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

/** Phases restantes : l'écran annonce ce qui arrive. */
const PHASE_BY_SCREEN: Partial<Record<Screen, string>> = {
  chatPage: "4",
  familyChat: "3",
  socialPage: "5",
  groupPage: "5",
  countryDetail: "5",
  adminReports: "5",
};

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

function ScreenHost({ screen }: { screen: Screen }) {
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
      return <PathwayMenu pathway="minor" />;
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
  const { screen } = useRouter();
  const { status } = useSession();
  const { replace } = useRouter();

  // Session perdue (déconnexion, jeton expiré) : on ressort des écrans protégés.
  useEffect(() => {
    if (status === "signedOut" && PROTECTED.includes(screen)) {
      replace("authSelect");
    }
  }, [status, screen, replace]);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-brand-50">
      <ScreenHost screen={screen} />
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
