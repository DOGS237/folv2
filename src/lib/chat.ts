/**
 * Messagerie privée (`chats/{chatId}` + `messages`).
 *
 * L'identifiant de conversation est déterministe et symétrique :
 * les deux UID triés, joints par « __ ». Deux personnes ne peuvent donc pas
 * créer deux conversations parallèles, et le document est unique.
 *
 * Champs écrits (identiques à l'application existante, aucune migration) :
 *  · `participants` : les deux UID triés ;
 *  · `participantNames` / `participantPhotos` : dénormalisés pour afficher la
 *    liste sans lire le profil d'autrui (interdit par les règles) ;
 *  · `unread` : compteur par UID ;
 *  · `lastMessage` : aperçu dans la liste.
 */
import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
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
import { chatIdOf, type ChatReply, type ChatSummary } from "./types";

export const CHATS_COLLECTION = "chats";
export const MESSAGES_PAGE_SIZE = 50;

export interface ChatListItem {
  id: string;
  otherUid: string;
  otherName: string;
  otherPhoto: string | null;
  unread: number;
  lastMessage:
    | { text: string; senderId: string; at: unknown }
    | null;
  updatedAt: unknown;
  /** Accusés de lecture : `{ [uid]: Timestamp }` — dernière lecture de chaque participant. */
  readAt: Record<string, unknown>;
}

export interface MessageItem {
  id: string;
  senderId: string;
  text: string;
  replyTo: ChatReply | null;
  createdAt: unknown;
}

/**
 * Ouvre (ou crée) la conversation avec `otherUid`.
 * `merge: true` : une conversation existante n'est pas écrasée.
 *
 * ⚠️ Seul MON compteur de non-lus est remis à zéro (`unread: { [moi]: 0 }`).
 *    L'écriture initiale remettait AUSSI celui de l'autre participant : à
 *    chaque ouverture d'une conversation existante, le badge de non-lus de
 *    l'interlocuteur disparaissait alors qu'il n'avait rien lu. Le `merge`
 *    étant profond sur les cartes, ne toucher qu'à ma clé laisse l'autre
 *    intacte.
 */
export async function openChat(params: {
  myUid: string;
  myName: string;
  myPhoto?: string | null;
  otherUid: string;
  otherName: string;
  otherPhoto?: string | null;
}): Promise<string> {
  const chatId = chatIdOf(params.myUid, params.otherUid);
  await setDoc(
    doc(db, CHATS_COLLECTION, chatId),
    {
      participants: [params.myUid, params.otherUid].sort(),
      participantNames: {
        [params.myUid]: params.myName,
        [params.otherUid]: params.otherName,
      },
      participantPhotos: {
        [params.myUid]: params.myPhoto || null,
        [params.otherUid]: params.otherPhoto || null,
      },
      unread: { [params.myUid]: 0 },
      // Ouverture de la conversation = lecture : l'interlocuteur voit « Lu ».
      readAt: { [params.myUid]: serverTimestamp() },
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    },
    { merge: true },
  );
  return chatId;
}

/** Conversations de l'utilisateur, la plus récente d'abord. */
export function subscribeToChats(
  uid: string,
  callback: (chats: ChatListItem[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const chatsQuery = query(
    collection(db, CHATS_COLLECTION),
    where("participants", "array-contains", uid),
    limit(50),
  );

  return onSnapshot(
    chatsQuery,
    (snapshot) => {
      const chats = snapshot.docs.map((entry) => {
        const data = entry.data() as Record<string, any>;
        const participants: string[] = data.participants || [];
        const otherUid =
          participants.find((participant) => participant !== uid) ||
          participants[0] ||
          "";
        return {
          id: entry.id,
          otherUid,
          otherName: data.participantNames?.[otherUid] || "Utilisateur",
          otherPhoto: data.participantPhotos?.[otherUid] || null,
          unread: data.unread?.[uid] || 0,
          lastMessage: data.lastMessage || null,
          updatedAt: data.updatedAt || null,
          readAt:
            data.readAt && typeof data.readAt === "object"
              ? (data.readAt as Record<string, unknown>)
              : {},
        } satisfies ChatListItem;
      });
      chats.sort((a, b) => {
        const at = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const bt = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return bt - at;
      });
      callback(chats);
    },
    (error) => onError?.(error),
  );
}

/** Nombre total de messages non lus (badge de l'accueil). */
export function useUnreadTotal(
  uid: string | null,
  onChange: (total: number) => void,
): Unsubscribe {
  if (!uid) return () => undefined;
  return subscribeToChats(uid, (chats) => {
    onChange(chats.reduce((total, chat) => total + (chat.unread || 0), 0));
  });
}

/** Messages d'une conversation, du plus ancien au plus récent. */
export function subscribeToMessages(
  chatId: string,
  callback: (messages: MessageItem[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const messagesQuery = query(
    collection(db, CHATS_COLLECTION, chatId, "messages"),
    orderBy("createdAt", "desc"),
    limit(MESSAGES_PAGE_SIZE),
  );

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const messages = snapshot.docs.map((entry) => {
        const data = entry.data() as Record<string, any>;
        return {
          id: entry.id,
          senderId: data.senderId || "",
          text: data.text || "",
          replyTo: data.replyTo || null,
          createdAt: data.createdAt || null,
        } satisfies MessageItem;
      });
      callback(messages.reverse());
    },
    (error) => onError?.(error),
  );
}

/**
 * Envoie un message, puis met à jour l'aperçu et le compteur de non-lus.
 * Les deux écritures sont autorisées par les règles : l'auteur est membre et
 * le nombre de participants ne change pas.
 */
export async function sendChatMessage(params: {
  chatId: string;
  senderId: string;
  otherUid: string;
  text: string;
  replyTo?: ChatReply | null;
}): Promise<void> {
  const text = params.text.trim();
  if (!text) return;

  await addDoc(
    collection(db, CHATS_COLLECTION, params.chatId, "messages"),
    {
      senderId: params.senderId,
      text,
      attachment: null,
      replyTo: params.replyTo || null,
      createdAt: serverTimestamp(),
    },
  );

  await updateDoc(doc(db, CHATS_COLLECTION, params.chatId), {
    lastMessage: {
      text,
      senderId: params.senderId,
      at: serverTimestamp(),
      attachmentKind: null,
    },
    updatedAt: serverTimestamp(),
    [`unread.${params.otherUid}`]: increment(1),
  });
}

/** Remet à zéro mon compteur de non-lus et note l'heure de lecture (accusé « Lu »). */
export async function markChatAsRead(
  chatId: string,
  myUid: string,
): Promise<void> {
  await updateDoc(doc(db, CHATS_COLLECTION, chatId), {
    [`unread.${myUid}`]: 0,
    [`readAt.${myUid}`]: serverTimestamp(),
  });
}

/** Le profil de l'autre personne (non lisible via `users/{uid}` : on passe par
 * l'annuaire public, seule source autorisée). */
export async function loadDirectoryName(uid: string): Promise<string | null> {
  try {
    const snapshot = await getDoc(doc(db, "directory", uid));
    if (!snapshot.exists()) return null;
    const name = snapshot.data().name as string;
    return name?.trim() || null;
  } catch {
    return null;
  }
}

export type { ChatSummary };
