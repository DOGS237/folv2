/**
 * Modèle de données de FOLV2.
 *
 * ⚠️ Ces types décrivent la MÊME base Firestore que l'application précédente :
 *    mêmes collections, mêmes noms de champs. Une reconstruction ne doit pas
 *    casser les comptes, familles et conversations existants — c'est vérifiable
 *    en comparant ces types aux règles publiées (`firestore.rules`).
 *
 * Convention : ce qui peut être absent du document est marqué `?`. Les règles
 * Firestore limitent un accès à un champ optionnel à `.get(clé, défaut)` ; le
 * code applicatif, lui, doit tolérer `undefined` partout.
 */

/* ───────────────────────────── Profil ───────────────────────────────────── */

export type Pathway = "bio" | "zoe";
/** `minor` correspond au menu enfant (compte rattaché à un parent). */
export type UserMode = Pathway | "minor";

export interface UserProfile {
  /** Identité choisie dans l'application. */
  first_name?: string;
  last_name?: string;
  user_name?: string;
  email?: string;

  /** Photo (URL), téléphone, date de naissance : facultatifs. */
  user_photo_url?: string | null;
  user_phone?: string | null;
  user_dob?: string | null;

  /** Parcours choisi. */
  user_mode?: UserMode;
  selected_pathway?: UserMode;

  /**
   * Compte enfant : `role === "child"` ET `family_of` (UID du parent) sont
   * écrits à la création par l'espace Familles. Les deux ensemble constituent
   * la marque fiable — voir `src/lib/roles.ts`.
   */
  isMinor?: boolean;
  role?: "child";
  family_of?: string | null;
  parent_email?: string | null;
  minor_age_range?: string | null;

  created_at?: string;
  updatedAt?: unknown;

  /**
   * Marques de lecture des salons familiaux : `{ [roomId]: ISO }`. Sert au
   * badge de non-lus (messages du groupe arrivés après la dernière lecture).
   * Écrit sur le profil de chacun (les règles autorisent l'écriture de son
   * propre document).
   */
  family_read_marks?: Record<string, string>;
}

/** Un mineur : les deux marques sont présentes. */
export function isMinorProfile(
  profile: UserProfile | null | undefined,
): boolean {
  return (
    !!profile &&
    profile.role === "child" &&
    profile.family_of != null &&
    profile.family_of !== ""
  );
}

/** Le parcours à ouvrir pour ce profil (bio par défaut). */
export function pathwayOf(profile: UserProfile | null | undefined): UserMode {
  const mode = profile?.user_mode ?? profile?.selected_pathway;
  if (mode === "zoe" || mode === "minor") return mode;
  return "bio";
}

/* ───────────────────────────── Annuaire ─────────────────────────────────── */

export interface DirectoryProfile {
  uid: string;
  name: string;
  nameLower?: string;
  nameTokens?: string[];
  photoUrl?: string | null;
  mode?: string | null;
  isMinor?: boolean;
  updatedAt?: unknown;
}

/* ───────────────────────────── Famille ──────────────────────────────────── */

/** `families/{parentUid}/children/{childUid}` */
export interface FamilyChildLink {
  parentUid: string;
  memberUid: string;
  childUid: string;
  childName: string;
  childPhotoUrl?: string | null;
  memberIsMinor?: boolean;
  memberRole?: "child";
  /** Renseigné quand le lien vient d'un code de rattachement. */
  linkToken?: string;
  createdAt?: unknown;
}

/** `familyLinks/{code}` — rattachement d'un enfant à un second parent. */
export interface FamilyLinkToken {
  token: string;
  childUid: string;
  childName: string;
  fromParentUid: string;
  createdAt?: unknown;
  expiresAt?: unknown;
}

/** `familyChats/{roomId}` */
export interface FamilyRoom {
  ownerUid: string;
  ownerName?: string;
  members: string[];
  memberNames?: Record<string, string>;
  joinToken?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/** `familyChats/{roomId}/messages/{messageId}` */
export interface FamilyMessage {
  senderId: string;
  text: string;
  attachment?: ChatAttachment | null;
  /** Message auquel celui-ci répond (même forme que la messagerie privée). */
  replyTo?: ChatReply | null;
  createdAt?: unknown;
}

/* ──────────────────────────── Messagerie privée ─────────────────────────── */

export interface ChatAttachment {
  kind: "image" | "file" | "audio";
  name: string;
  url: string;
  size?: number;
  mimeType?: string;
}

export interface ChatReply {
  messageId: string;
  senderId: string;
  text: string;
}

/** `chats/{chatId}` — chatId = deux UID triés, joints par « __ ». */
export interface ChatSummary {
  id: string;
  participants: [string, string];
  participantNames?: Record<string, string>;
  participantPhotos?: Record<string, string | null>;
  unread?: Record<string, number>;
  lastMessage?: {
    text: string;
    senderId: string;
    at?: unknown;
    attachmentKind?: string | null;
  } | null;
  updatedAt?: unknown;
  createdAt?: unknown;
}

/** `chats/{chatId}/messages/{messageId}` */
export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  attachment?: ChatAttachment | null;
  replyTo?: ChatReply | null;
  createdAt?: unknown;
}

/* ────────────────────── Invitations et modération ───────────────────────── */

/** `sponsors/{code}` — invitation d'un adulte dans un salon familial. */
export interface SponsorToken {
  token: string;
  ownerUid: string;
  roomId: string;
  createdAt?: unknown;
  expiresAt?: unknown;
}

/** `blocks/{blockerUid}_{blockedUid}` */
export interface BlockDoc {
  blocker: string;
  blocked: string;
  createdAt?: unknown;
}

/** `reports/{reportId}` */
export interface ReportDoc {
  reporterUid: string;
  targetUid?: string;
  reason?: string;
  createdAt?: unknown;
  status?: string;
}

/* ───────────────────────────── Présence ─────────────────────────────────── */

/** `presence/{uid}` */
export interface PresenceDoc {
  online?: boolean;
  lastSeen?: unknown;
  updatedAt?: unknown;
}

/* ──────────────────────────── Identifiants de salons ────────────────────── */

/** Identifiant déterministe d'une conversation privée. */
export function chatIdOf(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join("__");
}
