/**
 * Chat familial (`familyChats/{roomId}` + sous-collection `messages`).
 *
 * Un salon par famille, dont l'identifiant est l'UID du parent qui a inscrit
 * les membres. Le salon ne peut être créé/modifié que par ce propriétaire ;
 * les adultes invités s'y ajoutent eux-mêmes avec un jeton (voir `sponsors.ts`).
 *
 * Les règles Firestore publiées correspondent exactement à ces écritures :
 *  · création : `ownerUid == me()` et `me() in members` ;
 *  · mise à jour propriétaire : `me() == ownerUid` ;
 *  · adhésion parrainée : un adulte s'ajoute avec `joinToken` valide.
 */
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type { FamilyMessage, FamilyRoom } from "./types";

export const FAMILY_ROOMS_COLLECTION = "familyChats";
const MESSAGES_PAGE_SIZE = 50;

export interface FamilyRoomSummary extends FamilyRoom {
  id: string;
}

export interface FamilyChatMessage extends FamilyMessage {
  id: string;
}

/**
 * Prépare le salon du propriétaire : membres (lui + ses enfants) et noms.
 *
 * `arrayUnion` plutôt qu'une réécriture du tableau : un adulte invité qui vient
 * de rejoindre ne doit jamais être éjecté par un passage du propriétaire.
 *
 * Les noms des adultes entrés par invitation sont relus dans l'annuaire public
 * (et non dans un état local) : c'est ce qui évite qu'un enfant de la famille
 * apparaisse sous le nom d'un adulte invité.
 */
export async function ensureFamilyRoom(params: {
  ownerUid: string;
  ownerName: string;
}): Promise<void> {
  const childrenSnapshot = await getDocs(
    collection(db, "families", params.ownerUid, "children"),
  );

  const members: string[] = [params.ownerUid];
  const memberNames: Record<string, string> = {
    [params.ownerUid]: params.ownerName || "Parent",
  };

  childrenSnapshot.docs.forEach((entry) => {
    const data = entry.data() as Record<string, unknown>;
    members.push(entry.id);
    memberNames[entry.id] = (data.childName as string) || "Enfant";
  });

  const roomRef = doc(db, FAMILY_ROOMS_COLLECTION, params.ownerUid);
  const existingSnapshot = await getDoc(roomRef);
  const existing = existingSnapshot.exists()
    ? (existingSnapshot.data() as Record<string, unknown>)
    : {};
  const previousMembers: string[] = Array.isArray(existing.members)
    ? (existing.members as string[])
    : [];

  // Rafraîchit le nom des adultes déjà membres (invités), depuis l'annuaire.
  const sponsoredAdults = previousMembers.filter(
    (uid) => uid && uid !== params.ownerUid && !memberNames[uid],
  );
  for (const uid of sponsoredAdults.slice(0, 20)) {
    try {
      const directorySnapshot = await getDoc(doc(db, "directory", uid));
      const name = directorySnapshot.exists()
        ? (directorySnapshot.data().name as string)
        : "";
      if (typeof name === "string" && name.trim()) {
        memberNames[uid] = name.trim();
      }
    } catch (error) {
      console.warn("Lecture du nom d'un membre impossible:", error);
    }
  }

  // 1. Composition du salon.
  await setDoc(
    roomRef,
    {
      ownerUid: params.ownerUid,
      ownerName: params.ownerName || "",
      members: arrayUnion(...members),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  // 2. Noms, un par un : une adhésion concurrente ne peut plus les écraser.
  const namesPatch: Record<string, string> = {};
  Object.entries(memberNames).forEach(([uid, name]) => {
    namesPatch[`memberNames.${uid}`] = name;
  });
  if (Object.keys(namesPatch).length > 0) {
    await updateDoc(roomRef, namesPatch);
  }
}

/** Salons dont l'utilisateur est membre. */
export function subscribeToFamilyRooms(
  uid: string,
  callback: (rooms: FamilyRoomSummary[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const roomsQuery = query(
    collection(db, FAMILY_ROOMS_COLLECTION),
    where("members", "array-contains", uid),
    limit(10),
  );
  return onSnapshot(
    roomsQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((entry) => ({
          id: entry.id,
          ...(entry.data() as Omit<FamilyRoom, "members"> & {
            members?: string[];
          }),
          members: (entry.data().members as string[]) || [],
        })) as FamilyRoomSummary[],
      );
    },
    (error) => onError?.(error),
  );
}

/** Messages d'un salon, du plus ancien au plus récent. */
export function subscribeToFamilyMessages(
  roomId: string,
  callback: (messages: FamilyChatMessage[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const messagesQuery = query(
    collection(db, FAMILY_ROOMS_COLLECTION, roomId, "messages"),
    orderBy("createdAt", "desc"),
    limit(MESSAGES_PAGE_SIZE),
  );
  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const messages = snapshot.docs.map((entry) => ({
        id: entry.id,
        ...(entry.data() as Omit<FamilyMessage, "senderId" | "text">),
        senderId: entry.data().senderId as string,
        text: entry.data().text as string,
      }));
      callback(messages.reverse());
    },
    (error) => onError?.(error),
  );
}

/** Envoie un message dans le salon (avec citation éventuelle d'un message). */
export async function sendFamilyMessage(params: {
  roomId: string;
  senderId: string;
  text: string;
  replyTo?: { messageId: string; senderId: string; text: string } | null;
}): Promise<void> {
  const text = params.text.trim();
  if (!text) return;
  await addDoc(
    collection(db, FAMILY_ROOMS_COLLECTION, params.roomId, "messages"),
    {
      senderId: params.senderId,
      text,
      replyTo: params.replyTo ?? null,
      createdAt: serverTimestamp(),
    },
  );
}

/**
 * Marque un salon familial comme lu jusqu'à `iso`.
 *
 *  · `users/{uid}.family_read_marks` : lu par MOI (badge de non-lus) ;
 *  · `presence/{uid}.family_read_marks` : même marque, mais lisible par les
 *    autres membres (les règles autorisent la lecture de `presence` à tout
 *    compte connecté, y compris les enfants) → accusé « Lu » / « Lu par … ».
 */
export async function markFamilyRoomRead(
  uid: string,
  roomId: string,
  iso: string,
): Promise<void> {
  await updateDoc(doc(db, "users", uid), {
    [`family_read_marks.${roomId}`]: iso,
  });
  await setDoc(
    doc(db, "presence", uid),
    { family_read_marks: { [roomId]: iso } },
    { merge: true },
  );
}

/**
 * Écoute les marques de lecture des membres d'un salon (via `presence`).
 * Renvoie `{ [memberUid]: ISO }` — l'heure jusqu'à laquelle chaque membre a lu.
 */
export function subscribeToFamilyReads(
  roomId: string,
  memberUids: string[],
  callback: (reads: Record<string, string>) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const reads: Record<string, string> = {};
  const unsubscribeAll = memberUids.map((memberUid) =>
    onSnapshot(
      doc(db, "presence", memberUid),
      (snapshot) => {
        const raw = snapshot.exists()
          ? (snapshot.data()?.family_read_marks as Record<string, unknown> | undefined)
          : undefined;
        const value = raw?.[roomId];
        if (typeof value === "string" && value) reads[memberUid] = value;
        else delete reads[memberUid];
        callback({ ...reads });
      },
      (error) => onError?.(error),
    ),
  );
  return () => unsubscribeAll.forEach((unsubscribe) => unsubscribe());
}
