/**
 * Non-lus des salons familiaux (groupe) — pour le badge de l'icône de chat.
 *
 * Il n'y a pas de compteur « unread » sur `familyChats` (seul le propriétaire
 * peut modifier le salon). On compare donc les messages à une marque de lecture
 * par salon, enregistrée sur le profil de chacun (`family_read_marks`), que
 * l'utilisateur peut écrire librement (règle `users/{uid}`).
 *
 * Un salon sans marque (première visite) reçoit une marque « maintenant » :
 * l'historique n'est pas compté, mais tout message arrivé ensuite l'est.
 */
import { doc, updateDoc, type Unsubscribe } from "firebase/firestore";
import { db } from "./firebase";
import {
  subscribeToFamilyMessages,
  subscribeToFamilyRooms,
} from "./familyChat";

/** Salons déjà initialisés pendant cette session (évite d'écrire en boucle). */
const initialisedRooms = new Set<string>();

function toMillis(value: unknown): number {
  const candidate = value as { toMillis?: () => number } | null | undefined;
  return typeof candidate?.toMillis === "function" ? candidate.toMillis() : 0;
}

export function subscribeToFamilyUnread(params: {
  uid: string;
  readMarks: Record<string, string> | undefined;
  onCount: (count: number) => void;
  onError?: (error: unknown) => void;
}): Unsubscribe {
  const { uid } = params;
  let readMarks: Record<string, string> = params.readMarks ?? {};

  const rooms = new Map<string, Unsubscribe>();
  const counts = new Map<string, number>();

  const emit = () => {
    let total = 0;
    counts.forEach((value) => {
      total += value;
    });
    params.onCount(total);
  };

  const detachRoom = (roomId: string) => {
    rooms.get(roomId)?.();
    rooms.delete(roomId);
    counts.delete(roomId);
  };

  const attachRoom = (roomId: string) => {
    if (rooms.has(roomId)) return;

    // Première visite d'un salon sans marque : la marque est posée à
    // « maintenant ». L'historique n'est pas compté ; les nouveaux messages le
    // seront (le message arrivé après cette pose a un horodatage plus récent).
    if (!readMarks[roomId]) {
      const key = `${uid}:${roomId}`;
      if (!initialisedRooms.has(key)) {
        initialisedRooms.add(key);
        const iso = new Date().toISOString();
        readMarks = { ...readMarks, [roomId]: iso };
        void updateDoc(doc(db, "users", uid), {
          [`family_read_marks.${roomId}`]: iso,
        }).catch(() => undefined);
      }
    }

    const unsubscribe = subscribeToFamilyMessages(
      roomId,
      (messages) => {
        const markIso = readMarks[roomId];
        const markMs = markIso ? Date.parse(markIso) : 0;
        let unread = 0;
        for (const message of messages) {
          if (message.senderId === uid) continue;
          if (markIso && toMillis(message.createdAt) > markMs) unread += 1;
        }
        counts.set(roomId, unread);
        emit();
      },
      params.onError,
    );
    rooms.set(roomId, unsubscribe);
  };

  const roomsUnsubscribe = subscribeToFamilyRooms(
    uid,
    (nextRooms) => {
      const present = new Set(nextRooms.map((room) => room.id));
      for (const roomId of [...rooms.keys()]) {
        if (!present.has(roomId)) detachRoom(roomId);
      }
      nextRooms.forEach((room) => attachRoom(room.id));
      emit();
    },
    params.onError,
  );

  return () => {
    roomsUnsubscribe();
    rooms.forEach((unsubscribe) => unsubscribe());
    rooms.clear();
    counts.clear();
  };
}
