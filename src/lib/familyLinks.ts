/**
 * Codes de rattachement familial (`familyLinks/{code}`).
 *
 * Le parent d'origine d'un enfant émet un code ; un SECOND parent déjà inscrit
 * le saisit et l'enfant lui est rattaché. Côté règles Firestore :
 *  · seul un parent qui détient déjà l'enfant peut créer le code ;
 *  · la création du lien exige un code valide désignant CE enfant.
 * Sans code, aucun adulte ne peut se déclarer parent d'un enfant.
 */
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { FAMILIES_COLLECTION } from "./family";

export const FAMILY_LINKS_COLLECTION = "familyLinks";

/** Durée de validité d'un code. */
const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Alphabet sans caractères ambigus (pour un code dicté sans erreur). */
const TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TOKEN_LENGTH = 8;

function generateToken(): string {
  const bytes = new Uint32Array(TOKEN_LENGTH);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let index = 0; index < TOKEN_LENGTH; index += 1) {
    out += TOKEN_ALPHABET[bytes[index] % TOKEN_ALPHABET.length];
  }
  return out;
}

export interface FamilyLink {
  token: string;
  childUid: string;
  childName: string;
  fromParentUid: string;
}

/** Émet un code pour un enfant que l'on détient déjà. */
export async function createFamilyLink(params: {
  childUid: string;
  childName: string;
  fromParentUid: string;
}): Promise<string> {
  const token = generateToken();
  await setDoc(doc(db, FAMILY_LINKS_COLLECTION, token), {
    token,
    childUid: params.childUid,
    childName: params.childName || "Enfant",
    fromParentUid: params.fromParentUid,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + LINK_TTL_MS),
  });
  return token;
}

/** Révoque un code : il cesse immédiatement de fonctionner. */
export async function revokeFamilyLink(token: string): Promise<void> {
  await deleteDoc(doc(db, FAMILY_LINKS_COLLECTION, token));
}

/** Résout un code, ou `null` s'il est inconnu ou expiré. */
export async function getFamilyLink(
  token: string,
): Promise<FamilyLink | null> {
  const clean = token.trim().toUpperCase();
  if (!clean) return null;

  const snapshot = await getDoc(doc(db, FAMILY_LINKS_COLLECTION, clean));
  if (!snapshot.exists()) return null;

  const data = snapshot.data() as Record<string, unknown> & {
    expiresAt?: { toDate?: () => Date };
  };
  const expiresAt = data.expiresAt?.toDate?.() ?? null;
  if (expiresAt && expiresAt.getTime() < Date.now()) return null;

  return {
    token: snapshot.id,
    childUid: (data.childUid as string) || "",
    childName: (data.childName as string) || "Enfant",
    fromParentUid: (data.fromParentUid as string) || "",
  };
}

/**
 * Rattache l'enfant visé par le code au parent courant.
 * Le lien est écrit en son propre nom, avec le jeton — comme l'exigent les règles.
 */
export async function attachChildWithCode(params: {
  token: string;
  parentUid: string;
}): Promise<{ childName: string }> {
  const link = await getFamilyLink(params.token);
  if (!link || !link.childUid) {
    throw Object.assign(
      new Error("Code de rattachement introuvable ou expiré."),
      { code: "familyLink/not-found" },
    );
  }

  await setDoc(
    doc(db, FAMILIES_COLLECTION, params.parentUid, "children", link.childUid),
    {
      parentUid: params.parentUid,
      memberUid: link.childUid,
      childUid: link.childUid,
      childName: link.childName,
      childPhotoUrl: null,
      memberIsMinor: true,
      memberRole: "child",
      linkToken: link.token,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  );

  return { childName: link.childName };
}
