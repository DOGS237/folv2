/**
 * Annuaire public (`directory/{uid}`) — recherche de personnes.
 *
 * Les comptes enfants n'y figurent jamais : ils restent invisibles dans la
 * recherche. On filtre donc aussi côté client par sécurité.
 */
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { isMinorProfile, type DirectoryProfile, type UserProfile } from "./types";

export interface DirectoryUser {
  uid: string;
  name: string;
  photoUrl: string | null;
  mode: string | null;
}

/**
 * Publie (ou retire) la fiche publique de l'utilisateur connecté.
 *
 * C'est cette fiche qui rend une personne trouvable dans la recherche et qui
 * fournit son nom aux listes de membres — les profils `users/{uid}` étant
 * privés. Un compte enfant n'y figure JAMAIS : sa fiche est supprimée si une
 * version antérieure l'y avait publiée.
 */
export async function publishMyDirectoryProfile(
  uid: string,
  profile: UserProfile | null,
): Promise<void> {
  if (!profile) return;
  const reference = doc(db, "directory", uid);

  if (isMinorProfile(profile)) {
    try {
      await deleteDoc(reference);
    } catch {
      // Rien à supprimer, ou règles : sans conséquence.
    }
    return;
  }

  const name =
    profile.user_name ||
    [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
    "Utilisateur";
  const normalized = normalizeName(name);

  await setDoc(
    reference,
    {
      uid,
      name,
      nameLower: normalized,
      nameTokens: normalized.split(/\s+/).filter(Boolean),
      photoUrl: profile.user_photo_url || null,
      mode: profile.user_mode || null,
      // La règle impose `isMinor != true` : un enfant ne peut pas se publier.
      isMinor: false,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/** Normalise un nom pour la recherche (minuscules, accents retirés). */
export function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Recherche des adultes par préfixe de nom.
 * Renvoie au maximum 15 résultats, sans l'utilisateur courant.
 */
export async function searchDirectory(
  term: string,
  excludeUid: string,
): Promise<DirectoryUser[]> {
  const normalized = normalizeName(term);
  if (normalized.length < 2) return [];

  const snapshot = await getDocs(
    query(
      collection(db, "directory"),
      orderBy("nameLower"),
      where("nameLower", ">=", normalized),
      where("nameLower", "<=", normalized + "\uf8ff"),
      limit(15),
    ),
  );

  return snapshot.docs
    .map((entry) => {
      const data = entry.data() as DirectoryProfile;
      return {
        uid: entry.id,
        name: data.name || "Utilisateur",
        photoUrl: data.photoUrl || null,
        mode: data.mode ?? null,
      };
    })
    .filter((user) => user.uid !== excludeUid && user.mode !== "minor");
}
