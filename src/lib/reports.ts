/**
 * Modération — lecture et traitement des signalements.
 *
 * Un signalement est créé par tout utilisateur connecté (`reports/{id}`) et ne
 * peut être lu que par un administrateur, désigné par un document
 * `admins/{uid}` créé manuellement depuis la console Firebase.
 *
 * ⚠️ Champs identiques à l'application existante (`reportedUid`,
 *    `reportedName`, `reason`, `status`, `handledBy`, `handledAt`) : les
 *    signalements déjà enregistrés restent lisibles et traitables.
 */
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";

export type ReportStatus = "pending" | "resolved" | "dismissed";

export interface ReportEntry {
  id: string;
  reporterUid: string;
  reportedUid: string;
  reportedName: string;
  reason: string;
  status: ReportStatus;
  createdAt: Date | null;
  handledBy: string | null;
  handledAt: Date | null;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  const candidate = value as { toDate?: () => Date };
  if (typeof candidate.toDate === "function") return candidate.toDate();
  if (value instanceof Date) return value;
  return null;
}

/** L'utilisateur connecté est-il administrateur ? */
export async function isCurrentUserAdmin(uid: string): Promise<boolean> {
  if (!uid) return false;
  try {
    const snapshot = await getDoc(doc(db, "admins", uid));
    return snapshot.exists();
  } catch (error) {
    console.warn("Vérification du rôle administrateur impossible:", error);
    return false;
  }
}

/** Écoute les signalements, du plus récent au plus ancien (administrateurs). */
export function subscribeToReports(
  callback: (reports: ReportEntry[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const reportsQuery = query(
    collection(db, "reports"),
    orderBy("createdAt", "desc"),
    limit(100),
  );

  return onSnapshot(
    reportsQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((entry) => {
          const data = entry.data() as Record<string, any>;
          return {
            id: entry.id,
            reporterUid: data.reporterUid || "",
            reportedUid: data.reportedUid || data.targetUid || "",
            reportedName: data.reportedName || "",
            reason: data.reason || "",
            status: (data.status as ReportStatus) || "pending",
            createdAt: toDate(data.createdAt),
            handledBy: data.handledBy || null,
            handledAt: toDate(data.handledAt),
          } satisfies ReportEntry;
        }),
      );
    },
    (error) => {
      console.error("Écoute des signalements impossible:", error);
      onError?.(error);
      callback([]);
    },
  );
}

/** Marque un signalement comme traité (ou rejeté). */
export async function handleReport(params: {
  reportId: string;
  adminUid: string;
  status: Exclude<ReportStatus, "pending">;
}): Promise<void> {
  await updateDoc(doc(db, "reports", params.reportId), {
    status: params.status,
    handledBy: params.adminUid,
    handledAt: serverTimestamp(),
  });
}
