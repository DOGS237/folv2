/**
 * Annuaire public (`directory/{uid}`) — recherche de personnes.
 *
 * Les comptes enfants n'y figurent jamais : ils restent invisibles dans la
 * recherche. On filtre donc aussi côté client par sécurité.
 *
 * ⚠️ Plusieurs comptes peuvent porter le même nom (inscriptions successives,
 *    comptes de test, comptes sans nom publiés comme « Utilisateur »). La
 *    recherche renvoie donc, en plus du nom : le parcours (bio/zoe) et la
 *    DERNIÈRE ACTIVITÉ lue dans `presence/{uid}`. Les résultats sont triés du
 *    plus récemment actif au plus ancien : le compte réellement utilisé arrive
 *    en premier. Sans cela, on choisissait au hasard et le message partait vers
 *    un compte que personne n'ouvrait.
 */
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  /** Dernière activité (date) lue dans presence/{uid}, ou null. */
  lastSeen: Date | null;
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

/** Noms par défaut des comptes sans nom : on ne les propose pas à la recherche. */
const PLACEHOLDER_NAMES = new Set(["utilisateur", "voyageur", "user"]);

/**
 * Recherche des adultes par nom.
 *
 * Deux requêtes, comme dans l'application d'origine :
 *  1. préfixe du nom complet → « ami » trouve « Amina Dupont » ;
 *  2. mot entier (sans accents) → « dupont » trouve « Amina Dupont ».
 * Les résultats sont fusionnés par UID (aucun doublon possible), enrichis de
 * la dernière activité, puis triés du plus récent au plus ancien.
 */
export async function searchDirectory(
  term: string,
  excludeUid: string,
): Promise<DirectoryUser[]> {
  const normalized = normalizeName(term);
  if (normalized.length < 2) return [];

  const found = new Map<string, DirectoryUser>();

  const collect = (docs: { id: string; data: () => unknown }[]) => {
    docs.forEach((entry) => {
      const data = entry.data() as DirectoryProfile & { isMinor?: boolean };
      if (entry.id === excludeUid) return;
      // Un compte enfant ne doit jamais apparaître, même si une ancienne
      // version l'avait publié dans l'annuaire.
      if (data.mode === "minor" || data.isMinor === true) return;
      const name = (data.name || "Utilisateur").trim();
      // Les comptes sans nom réel sont tous identiques (« Utilisateur ») et
      // introuvables par leur vrai nom : on ne les propose pas.
      if (PLACEHOLDER_NAMES.has(normalizeName(name))) return;
      found.set(entry.id, {
        uid: entry.id,
        name,
        photoUrl: data.photoUrl || null,
        mode: data.mode ?? null,
        lastSeen: null,
      });
    });
  };

  // 1) Préfixe du nom complet.
  try {
    collect(
      (
        await getDocs(
          query(
            collection(db, "directory"),
            orderBy("nameLower"),
            where("nameLower", ">=", normalized),
            where("nameLower", "<=", normalized + "\uf8ff"),
            limit(15),
          ),
        )
      ).docs,
    );
  } catch (error) {
    console.warn("Recherche par préfixe impossible:", error);
  }

  // 2) Mot entier (permet de chercher par nom de famille).
  try {
    collect(
      (
        await getDocs(
          query(
            collection(db, "directory"),
            where("nameTokens", "array-contains", normalized),
            limit(15),
          ),
        )
      ).docs,
    );
  } catch (error) {
    console.warn("Recherche par mot impossible:", error);
  }

  const results = Array.from(found.values()).slice(0, 20);

  // 3) Dernière activité : sert à distinguer les comptes homonymes.
  await Promise.all(
    results.map(async (user) => {
      try {
        const snapshot = await getDoc(doc(db, "presence", user.uid));
        if (snapshot.exists()) {
          const raw = snapshot.data().lastSeen as
            | { toDate?: () => Date }
            | null
            | undefined;
          user.lastSeen = raw?.toDate?.() ?? null;
        }
      } catch {
        // présence illisible : le résultat reste utilisable, sans date.
      }
    }),
  );

  // 4) Le compte le plus récemment actif en premier.
  results.sort((a, b) => {
    const at = a.lastSeen?.getTime() ?? 0;
    const bt = b.lastSeen?.getTime() ?? 0;
    return bt - at;
  });

  return results;
}
