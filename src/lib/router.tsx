/**
 * Navigation de FOLV2.
 *
 * Un écran est une valeur d'un type union ; le routeur tient une PILE.
 * Conséquence directe : le bouton retour ramène toujours à l'écran réellement
 * précédent, jamais à une destination codée en dur. C'est le défaut qui, dans
 * la version précédente, faisait ressortir un enfant dans le menu Groupe.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type Screen =
  | "splash"
  | "authSelect"
  | "registerSelect"
  | "login"
  | "adultRegister"
  | "bioZoeSelect"
  | "home"
  | "alphaMenu"
  | "omegaMenu"
  | "minorMenu"
  | "socialPage"
  | "groupPage"
  | "familyPage"
  | "familyRegister"
  | "familyLink"
  | "familyChat"
  | "dimensionDetail"
  | "radialSection"
  | "chatPage"
  | "countryDetail"
  | "adminReports";

interface RouterValue {
  screen: Screen;
  /** Paramètres d'écran (ex. pays sélectionné). */
  params: Record<string, string>;
  /** Profondeur de la pile : 0 = la racine de la session. */
  depth: number;
  navigate: (screen: Screen, params?: Record<string, string>) => void;
  /** Remplace l'écran courant sans empiler (ex. splash → accueil). */
  replace: (screen: Screen, params?: Record<string, string>) => void;
  /** Dépile : revient à l'écran précédent. */
  back: () => void;
  /** Vide la pile et repart de zéro (connexion, déconnexion). */
  reset: (screen: Screen, params?: Record<string, string>) => void;
}

const RouterContext = createContext<RouterValue | null>(null);

interface Entry {
  screen: Screen;
  params: Record<string, string>;
}

export function RouterProvider({
  initial = "splash",
  children,
}: {
  initial?: Screen;
  children: ReactNode;
}) {
  const [stack, setStack] = useState<Entry[]>([{ screen: initial, params: {} }]);
  const stackRef = useRef(stack);
  stackRef.current = stack;

  const navigate = useCallback(
    (screen: Screen, params: Record<string, string> = {}) => {
      setStack((current) => [...current, { screen, params }]);
    },
    [],
  );

  const replace = useCallback(
    (screen: Screen, params: Record<string, string> = {}) => {
      setStack((current) => {
        const next = current.slice(0, -1);
        return [...next, { screen, params }];
      });
    },
    [],
  );

  const back = useCallback(() => {
    setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
  }, []);

  const reset = useCallback(
    (screen: Screen, params: Record<string, string> = {}) => {
      setStack([{ screen, params }]);
    },
    [],
  );

  const value = useMemo<RouterValue>(() => {
    const top = stack[stack.length - 1];
    return {
      screen: top.screen,
      params: top.params,
      depth: stack.length,
      navigate,
      replace,
      back,
      reset,
    };
  }, [stack, navigate, replace, back, reset]);

  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
}

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) {
    throw new Error("useRouter doit être utilisé dans <RouterProvider>");
  }
  return value;
}
