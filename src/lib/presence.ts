/**
 * Présence (`presence/{uid}`) : « en ligne » + dernière activité.
 *
 * Collection séparée car elle doit inclure les comptes enfants (absents de
 * l'annuaire). Elle ne contient rien de sensible.
 */
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";

/** Annonce l'utilisateur comme en ligne ; renvoie la fonction de nettoyage. */
export function startPresence(uid: string): () => void {
  const presenceRef = doc(db, "presence", uid);

  const markOnline = () =>
    void setDoc(
      presenceRef,
      { online: true, lastSeen: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true },
    ).catch((error) => console.warn("Présence non enregistrée:", error));

  const markOffline = () =>
    void setDoc(
      presenceRef,
      { online: false, lastSeen: serverTimestamp() },
      { merge: true },
    ).catch(() => undefined);

  markOnline();
  window.addEventListener("beforeunload", markOffline);

  return () => {
    window.removeEventListener("beforeunload", markOffline);
    markOffline();
  };
}

export interface PresenceInfo {
  online: boolean;
  lastSeen: Date | null;
}

/** Écoute la présence d'une personne. */
export function subscribeToPresence(
  uid: string,
  callback: (info: PresenceInfo) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, "presence", uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        callback({ online: false, lastSeen: null });
        return;
      }
      const data = snapshot.data();
      const rawLastSeen = data.lastSeen as { toDate?: () => Date } | null;
      callback({
        online: data.online === true,
        lastSeen: rawLastSeen?.toDate?.() ?? null,
      });
    },
    (error) => onError?.(error),
  );
}
