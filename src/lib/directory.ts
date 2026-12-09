/**
 * Annuaire public (`directory/{uid}`) — recherche de personnes.
 *
 * Les comptes enfants n'y figurent jamais : ils restent invisibles dans la
 * recherche. On filtre donc aussi côté client par sécurité.
 */
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { db } from "./firebase";
import type { DirectoryProfile } from "./types";

export interface DirectoryUser {
  uid: string;
  name: string;
  photoUrl: string | null;
  mode: string | null;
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
