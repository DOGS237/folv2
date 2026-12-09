/**
 * Invitations d'adultes dans un salon familial (`sponsors/{code}`).
 *
 * Le propriétaire du salon génère un code (et un lien). L'adulte invité l'ouvre
 * ou le saisit : il s'ajoute lui-même au salon, en tant qu'adulte authentifié.
 *
 * Deux corrections par rapport à la version précédente :
 *  · le nom enregistré est lu dans le PROFIL Firestore de l'invité, jamais dans
 *    un état local (qui pouvait encore contenir le nom de l'utilisateur
 *    précédent de l'appareil — d'où des adultes affichés sous un nom d'enfant) ;
 *  · l'invitation en attente est stockée en `sessionStorage`, pas en stockage
 *    local : elle ne survit pas à l'onglet et ne contamine aucune session.
 */
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { FAMILY_ROOMS_COLLECTION } from "./familyChat";

export const SPONSORS_COLLECTION = "sponsors";

const PENDING_KEY = "folv2_pending_sponsor";
const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TOKEN_LENGTH = 8;

/** Adresse publique utilisée pour construire les liens d'invitation. */
const PUBLIC_APP_URL =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_PUBLIC_APP_URL || "https://univers.fountainoflifefol.com";

function generateToken(): string {
  const bytes = new Uint32Array(TOKEN_LENGTH);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let index = 0; index < TOKEN_LENGTH; index += 1) {
    out += TOKEN_ALPHABET[bytes[index] % TOKEN_ALPHABET.length];
  }
  return out;
}

/** Nom d'affichage RÉEL de l'invité, lu dans son profil. */
async function resolveDisplayName(uid: string): Promise<string | null> {
  try {
    const snapshot = await getDoc(doc(db, "users", uid));
    if (!snapshot.exists()) return null;
    const data = snapshot.data() as Record<string, unknown>;
    const stored =
      typeof data.user_name === "string" ? data.user_name.trim() : "";
    if (stored) return stored;
    const composed = [data.first_name, data.last_name]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .join(" ")
      .trim();
    if (composed) return composed;
    const email = typeof data.email === "string" ? data.email : "";
    return email ? email.split("@")[0] : null;
  } catch (error) {
    console.warn("Lecture du nom de profil impossible:", error);
    return null;
  }
}

/** Crée un code d'invitation pour un salon dont on est propriétaire. */
export async function createSponsorLink(params: {
  ownerUid: string;
  roomId: string;
}): Promise<string> {
  const token = generateToken();
  await setDoc(doc(db, SPONSORS_COLLECTION, token), {
    token,
    ownerUid: params.ownerUid,
    roomId: params.roomId,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + LINK_TTL_MS),
  });
  return token;
}

/** Révoque un code d'invitation. */
export async function revokeSponsorLink(token: string): Promise<void> {
  const { deleteDoc } = await import("firebase/firestore");
  await deleteDoc(doc(db, SPONSORS_COLLECTION, token));
}

/** Résout un code d'invitation. */
export async function getSponsor(
  token: string,
): Promise<{ token: string; roomId: string; ownerUid: string } | null> {
  const clean = token.trim().toUpperCase();
  if (!clean) return null;
  const snapshot = await getDoc(doc(db, SPONSORS_COLLECTION, clean));
  if (!snapshot.exists()) return null;

  const data = snapshot.data() as Record<string, unknown> & {
    expiresAt?: { toDate?: () => Date };
  };
  const expiresAt = data.expiresAt?.toDate?.() ?? null;
  if (expiresAt && expiresAt.getTime() < Date.now()) return null;

  return {
    token: snapshot.id,
    roomId: (data.roomId as string) || "",
    ownerUid: (data.ownerUid as string) || "",
  };
}

/**
 * Fait entrer l'utilisateur courant dans le salon visé par le code.
 * `arrayUnion` : deux invitations acceptées en même temps ne s'écrasent pas.
 */
export async function joinRoomWithToken(params: {
  token: string;
  uid: string;
}): Promise<{ ownerName: string }> {
  const sponsor = await getSponsor(params.token);
  if (!sponsor) {
    throw Object.assign(new Error("Invitation introuvable ou expirée."), {
      code: "sponsor/not-found",
    });
  }

  const name = (await resolveDisplayName(params.uid)) || "Membre";

  await updateDoc(doc(db, FAMILY_ROOMS_COLLECTION, sponsor.roomId), {
    members: arrayUnion(params.uid),
    [`memberNames.${params.uid}`]: name,
    joinToken: sponsor.token,
  });

  let ownerName = "";
  try {
    const roomSnapshot = await getDoc(
      doc(db, FAMILY_ROOMS_COLLECTION, sponsor.roomId),
    );
    if (roomSnapshot.exists()) {
      ownerName = (roomSnapshot.data().ownerName as string) || "";
    }
  } catch {
    // sans conséquence
  }
  return { ownerName };
}

// ── Invitation en attente (avant connexion) ────────────────────────────────

export function rememberPendingSponsor(token: string): void {
  const clean = token.trim().toUpperCase();
  if (!clean) return;
  try {
    sessionStorage.setItem(PENDING_KEY, clean);
  } catch {
    // sans conséquence
  }
}

export function hasPendingSponsor(): boolean {
  try {
    return !!sessionStorage.getItem(PENDING_KEY);
  } catch {
    return false;
  }
}

/** Consomme l'invitation en attente, une seule fois. */
export async function consumePendingSponsor(
  uid: string,
): Promise<boolean> {
  let token: string | null = null;
  try {
    token = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    return false;
  }
  if (!token) return false;

  try {
    const { ownerName } = await joinRoomWithToken({ token, uid });
    try {
      sessionStorage.setItem(
        "folv2_join_notice",
        JSON.stringify({ ownerName: ownerName || "" }),
      );
    } catch {
      // sans conséquence
    }
    return true;
  } catch (error) {
    console.error("Adhésion par invitation impossible:", error);
    return false;
  }
}

// ── Lien et URL ────────────────────────────────────────────────────────────

/**
 * Lien d'invitation. Construit sur l'adresse publique quand l'application est
 * native (l'origine `capacitor://localhost` n'est ouvrable par personne).
 */
export function buildSponsorLink(token: string): string | null {
  if (!token) return null;
  try {
    if (/^https?:$/.test(window.location.protocol)) {
      return `${window.location.origin}/?join=${encodeURIComponent(token)}`;
    }
  } catch {
    // sans conséquence
  }
  return `${PUBLIC_APP_URL.replace(/\/+$/, "")}/?join=${encodeURIComponent(token)}`;
}

/** Code présent dans l'URL (`?join=CODE`). */
export function readJoinTokenFromUrl(): string | null {
  try {
    const token = new URLSearchParams(window.location.search).get("join");
    return token ? token.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}
