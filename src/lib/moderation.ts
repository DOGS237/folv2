/**
 * Blocages et signalements.
 *
 * `blocks/{bloqueur}_{bloqué}` : un utilisateur ne voit que SA liste de
 * blocages (règle Firestore sur `resource.data.blocker`). Un blocage subi est
 * donc invisible — c'est voulu, mais cela explique qu'un refus d'écriture
 * puisse survenir « sans raison apparente ».
 */
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  addDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";

export const BLOCKS_COLLECTION = "blocks";
export const REPORTS_COLLECTION = "reports";

/** Marque ou retire un blocage. */
export async function setBlocked(params: {
  myUid: string;
  otherUid: string;
  blocked: boolean;
}): Promise<void> {
  const blockId = `${params.myUid}_${params.otherUid}`;
  if (params.blocked) {
    await setDoc(doc(db, BLOCKS_COLLECTION, blockId), {
      blocker: params.myUid,
      blocked: params.otherUid,
      createdAt: serverTimestamp(),
    });
  } else {
    await deleteDoc(doc(db, BLOCKS_COLLECTION, blockId));
  }
}

/** Liste des UID que J'AI bloqués (les seuls que les règles me laissent voir). */
export function subscribeToBlockedUids(
  myUid: string,
  callback: (uids: string[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const blocksQuery = query(
    collection(db, BLOCKS_COLLECTION),
    where("blocker", "==", myUid),
  );
  return onSnapshot(
    blocksQuery,
    (snapshot) => {
      callback(
        snapshot.docs
          .map((entry) => entry.data().blocked as string)
          .filter(Boolean),
      );
    },
    (error) => onError?.(error),
  );
}

/** Envoie un signalement à la modération. */
export async function reportUser(params: {
  reporterUid: string;
  targetUid: string;
  targetName?: string;
  reason: string;
}): Promise<void> {
  await addDoc(collection(db, REPORTS_COLLECTION), {
    reporterUid: params.reporterUid,
    // Noms de champs de l'application existante : les signalements déjà
    // enregistrés et l'écran de modération restent compatibles.
    reportedUid: params.targetUid,
    reportedName: params.targetName || "",
    reason: params.reason,
    status: "pending",
    createdAt: serverTimestamp(),
  });
}
