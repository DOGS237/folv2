/**
 * Session de FOLV2 — source de vérité unique.
 *
 * Principe : Firebase Auth dit QUI est connecté ; le document `users/{uid}` dit
 * QUI est cette personne. Le reste de l'application lit ce contexte et rien
 * d'autre. Aucun état d'identité n'est recopié dans le stockage local.
 *
 * Cela supprime la classe de bugs la plus coûteuse de la version précédente :
 * un profil ne peut plus être « contaminé » par l'utilisateur précédent de
 * l'appareil, puisque le seul état persisté localement n'est plus l'identité.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { UserProfile } from "./types";

export type SessionStatus = "loading" | "signedOut" | "signedIn";

interface SessionValue {
  status: SessionStatus;
  uid: string | null;
  firebaseUser: User | null;
  /** Profil Firestore, `null` tant qu'il n'est pas chargé ou s'il n'existe pas. */
  profile: UserProfile | null;
  /** Vrai quand la première lecture du profil est terminée (ou a échoué). */
  profileReady: boolean;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const previousUid = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // Un changement d'utilisateur = nouveau profil, état remis à zéro.
      // (Aucune donnée du compte précédent ne doit survivre.)
      if (previousUid.current !== (user?.uid ?? null)) {
        setProfile(null);
        setProfileReady(false);
        previousUid.current = user?.uid ?? null;
      }

      setFirebaseUser(user);
      setStatus(user ? "signedIn" : "signedOut");
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (status !== "signedIn" || !firebaseUser) {
      return;
    }

    // Abonnement temps réel au profil : une modification faite ailleurs
    // (autre onglet, autre appareil) est reflétée sans rechargement.
    const unsubscribe = onSnapshot(
      doc(db, "users", firebaseUser.uid),
      (snapshot) => {
        setProfile(
          snapshot.exists() ? (snapshot.data() as UserProfile) : null,
        );
        setProfileReady(true);
      },
      (error) => {
        // Un échec de lecture ne doit pas bloquer l'application : on signale
        // l'absence de profil et le reste du code gère ce cas explicitement.
        console.warn("Lecture du profil impossible:", error);
        setProfile(null);
        setProfileReady(true);
      },
    );
    return unsubscribe;
  }, [status, firebaseUser]);

  const signOut = useCallback(async () => {
    setProfile(null);
    setProfileReady(false);
    previousUid.current = null;
    await firebaseSignOut(auth);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      uid: firebaseUser?.uid ?? null,
      firebaseUser,
      profile,
      profileReady,
      signOut,
    }),
    [status, firebaseUser, profile, profileReady, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("useSession doit être utilisé dans <SessionProvider>");
  }
  return value;
}
